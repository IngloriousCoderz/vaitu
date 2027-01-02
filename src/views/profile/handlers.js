import { handleRequest } from "@inglorious/store/async"
import { sessionUser } from "@inglorious/supabase"
import { cropImage } from "@inglorious/ui/image-cropper"
import { Form } from "@inglorious/web/form"

import { supabase } from "../../api/client.js"
import { errorKey } from "../../api/errors.js"
import {
  deleteAvatar,
  deleteImage,
  imageExtension,
  imageRefFromUrl,
  uploadAvatar,
} from "../../api/images.js"
import { fetchProfileStats } from "../../api/reputation.js"
import { endSession, isSessionRejected } from "../../api/session.js"
import { createImageFile } from "../../common/image.js"
import { tiersFromConfig } from "../../common/tiers.js"
import { AVATAR_SIZE } from "../../constants/index.js"
import { paths } from "../../routes.js"
import { AVATAR_CROPPER } from "./avatar-cropper.js"

/** @type {File | null} */
let avatarFile = null

export function editStart(entity, _, api) {
  entity.isEditing = true
  entity.initialValues = {
    full_name: entity.profile?.full_name ?? "",
    website: entity.profile?.website ?? "",
    phone: entity.profile?.phone ?? "",
    country: entity.profile?.country ?? "",
  }
  Form.reset(entity)
  entity.error = null
  api.notify("#countryProfile:valueSet", entity.values.country ?? "")
}

export function editCancel(entity) {
  entity.isEditing = false
  entity.error = null
}

export function fieldSet(entity, { field, value }) {
  if (!entity.isEditing) return
  Form.fieldChange(entity, { path: field, value })
}

export const load = handleRequest(
  "load",
  {
    async run() {
      try {
        return await fetchProfile()
      } catch (error) {
        if (isSessionDead(error)) void endSession()
        throw error
      }
    },
    success(entity, { profile, stats, tiers }, api) {
      entity.profile = profile
      entity.stats = stats
      entity.tierConfig = tiers
      api.notify("#jobDetail:prefill", profile)
      api.notify("#i18n:userLocaleLoad", {
        userId: profile.id,
        locale: profile.locale,
      })

      if (!profile.onboarded_at) {
        api.notify("sessionUpdate", { isOnboardingDue: true })
        if (api.getEntity("router").route !== "onboarding") {
          api.notify("#router:navigate", {
            to: paths.onboarding,
            replace: true,
          })
        }
      }
    },
  },
  { toError: (error) => errorKey(error, "errors.loadProfile") },
)

async function fetchProfile() {
  const user = await sessionUser(supabase)
  if (!user) throw new Error("errors.notLoggedIn")
  const [{ data: profile, error }, stats, { data: config }] = await Promise.all(
    [
      supabase
        .from("profiles")
        .select(
          "id, full_name, country, website, phone, locale, avatar_url, onboarded_at",
        )
        .eq("id", user.id)
        .single(),
      fetchProfileStats([user.id]).then((byId) => byId[user.id]),
      supabase.from("app_config").select("key, value"),
    ],
  )
  if (error) throw error
  return {
    profile: { ...profile, email: user.email },
    stats: stats ?? {
      applications_count: 0,
      shortlists_count: 0,
      selections_count: 0,
      points: 0,
      tier: null,
      badges: [],
    },
    tiers: tiersFromConfig(config),
  }
}

export const save = handleRequest(
  "save",
  {
    async run(profile) {
      const user = await sessionUser(supabase)
      if (!user) throw new Error("errors.notLoggedIn")
      const website = (profile.website ?? "").trim().toLowerCase()
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: profile.full_name.trim(),
          website:
            website === ""
              ? ""
              : /^https?:\/\//i.test(website)
                ? website
                : `https://${website}`,
          phone: (profile.phone ?? "").trim(),
          country: (profile.country ?? "").trim(),
        })
        .eq("id", user.id)
      if (error) throw error
      return profile
    },
    success(entity, profile) {
      entity.profile = { ...entity.profile, ...profile }
      entity.isEditing = false
    },
  },
  {
    status: "saveStatus",
    toError: (error) => errorKey(error, "errors.saveProfile"),
  },
)

export function avatarCropOpen(entity, file, api) {
  entity.avatarError = null
  if (!imageExtension(file?.type)) {
    entity.avatarError = "errors.imageType"
    return
  }
  revokeAvatarPreview(entity)
  avatarFile = file
  entity.avatarPreviewUrl = URL.createObjectURL(file)
  entity.isAvatarCropOpen = true
  api.notify(`#${AVATAR_CROPPER}:srcChange`, entity.avatarPreviewUrl)
}

export function avatarCropCancel(entity) {
  if (entity.avatarStatus === "loading") return
  closeAvatarCrop(entity)
  entity.avatarError = null
}

export function closeAvatarCrop(entity) {
  revokeAvatarPreview(entity)
  avatarFile = null
  entity.avatarPreviewUrl = null
  entity.isAvatarCropOpen = false
}

export const avatarSave = handleRequest(
  "avatarSave",
  {
    async run({ rect }) {
      const file = avatarFile
      if (!file || !rect) throw new Error("errors.imageCrop")
      const user = await sessionUser(supabase)
      if (!user) throw new Error("errors.notLoggedIn")

      let blob
      try {
        blob = await cropImage(file, rect, {
          aspectRatio: 1,
          maxWidth: AVATAR_SIZE,
          maxHeight: AVATAR_SIZE,
        })
      } catch {
        throw new Error("errors.imageCrop")
      }

      const uploaded = await uploadAvatar(createImageFile(blob, "avatar.jpg"))
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: uploaded.url })
        .eq("id", user.id)
      if (error) {
        await deleteAvatar(uploaded.path).catch(() => {})
        throw error
      }
      return uploaded
    },
    success(entity, uploaded) {
      closeAvatarCrop(entity)
      const previous = imageRefFromUrl(entity.profile?.avatar_url)
      entity.profile = { ...entity.profile, avatar_url: uploaded.url }
      if (
        previous &&
        !(
          previous.bucket === uploaded.bucket && previous.path === uploaded.path
        )
      ) {
        void deleteImage(previous.path, previous.bucket).catch(() => {})
      }
    },
  },
  {
    status: "avatarStatus",
    error: "avatarError",
    toError: (error) => errorKey(error, "errors.saveProfile"),
  },
)

export const avatarRemove = handleRequest(
  "avatarRemove",
  {
    async run() {
      const user = await sessionUser(supabase)
      if (!user) throw new Error("errors.notLoggedIn")
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: null })
        .eq("id", user.id)
      if (error) throw error
    },
    success(entity) {
      const previous = imageRefFromUrl(entity.profile?.avatar_url)
      entity.profile = { ...entity.profile, avatar_url: null }
      if (previous) {
        void deleteImage(previous.path, previous.bucket).catch(() => {})
      }
    },
  },
  {
    status: "avatarStatus",
    error: "avatarError",
    toError: (error) => errorKey(error, "errors.saveProfile"),
  },
)

export function accountDeactivateAsk(entity) {
  entity.isConfirmingDeactivate = true
  entity.deactivateError = null
}

export function accountDeactivateCancel(entity) {
  entity.isConfirmingDeactivate = false
  entity.deactivateError = null
}

export const accountDeactivate = handleRequest(
  "accountDeactivate",
  {
    async run() {
      const { error } = await supabase.functions.invoke("deactivate-account")
      if (error) throw error
      await endSession()
      return true
    },
    success(entity) {
      entity.isConfirmingDeactivate = false
      entity.profile = null
    },
  },
  {
    status: "deactivateStatus",
    error: "deactivateError",
    toError: () => "errors.deactivateAccount",
  },
)

export function accountDeleteAsk(entity) {
  entity.isConfirmingDelete = true
  entity.deleteError = null
}

export function accountDeleteCancel(entity) {
  entity.isConfirmingDelete = false
  entity.deleteError = null
}

export const accountDelete = handleRequest(
  "accountDelete",
  {
    async run() {
      const { error } = await supabase.functions.invoke("erase-account", {
        body: {},
      })
      if (error) throw error
      await endSession()
      return true
    },
    success(entity) {
      entity.isConfirmingDelete = false
      entity.profile = null
    },
  },
  {
    status: "deleteStatus",
    error: "deleteError",
    toError: () => "errors.eraseAccount",
  },
)

export const logout = handleRequest(
  "logout",
  {
    async run() {
      await endSession()
      return true
    },
    success(entity) {
      entity.profile = null
      entity.status = "idle"
    },
  },
  {
    status: "logoutStatus",
    toError: (error) => errorKey(error, "errors.logout"),
  },
)

// Only a rejected token or a missing row logs out, never a network blip.
// Only the server's word: Auth refusing the token, or PostgREST finding no
// profile for a user Auth just vouched for (an erased account). A missing
// local session or an unreachable server proves nothing.
function isSessionDead(err) {
  if (!err) return false
  if (isSessionRejected(err)) return true
  if (err.code === "PGRST116" || err.code === "PGRST301") return true
  return false
}

function revokeAvatarPreview(entity) {
  if (entity.avatarPreviewUrl) URL.revokeObjectURL(entity.avatarPreviewUrl)
}
