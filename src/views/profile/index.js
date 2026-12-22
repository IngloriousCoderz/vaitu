import { Form } from "@inglorious/web/form"
import { pageRouteChange } from "@inglorious/web/router"

import { t } from "../../i18n/index.js"
import { paths } from "../../routes.js"
import { PROVIDERS } from "../authentication/other-ways.js"
import * as handlers from "./handlers.js"
import { closeAvatarCrop } from "./handlers.js"
import { template } from "./template.js"

const AUTHENTICATION = "authentication"
const AUTH_ERRORS = {
  passkeyExists: "errors.passkeyExists",
  identityExists: "errors.identityExists",
  lastIdentity: "errors.lastIdentity",
  network: "errors.offline",
  unknown: "errors.save",
}

const {
  load,
  save,
  accountDeactivate,
  accountDelete,
  logout,
  avatarSave,
  ...syncHandlers
} = handlers

export const Profile = {
  ...Form,
  ...syncHandlers,
  ...load,
  ...save,
  ...accountDeactivate,
  ...accountDelete,
  ...logout,
  ...avatarSave,
  ...template,

  sessionStart(entity, _, api) {
    api.notify(`#${entity.id}:load`)
  },

  create(entity) {
    entity.profile ??= null
    entity.stats ??= null
    entity.isEditing ??= false
    entity.initialValues = {
      full_name: "",
      website: "",
      phone: "",
      country: "",
    }
    Form.create(entity)
    entity.isConfirmingDeactivate ??= false
    entity.deactivateStatus ??= "idle"
    entity.deactivateError ??= null
    entity.isConfirmingDelete ??= false
    entity.deleteStatus ??= "idle"
    entity.deleteError ??= null
    entity.avatarStatus ??= "idle"
    entity.avatarError ??= null
    entity.avatarPreviewUrl ??= null
    entity.isAvatarCropOpen ??= false
    entity.status ??= "idle"
    entity.saveStatus ??= "idle"
    entity.logoutStatus ??= "idle"
    entity.error ??= null
  },

  routeChange: pageRouteChange({ open, close }),

  renderHeader() {
    return { title: t("profile.title") }
  },

  render(entity, api) {
    const id = entity.id
    return this.renderProfile(
      {
        entity,
        onCancel: () => api.notify(`#${id}:editCancel`),
        onField: ({ field, value }) =>
          api.notify(`#${id}:fieldSet`, { field, value }),
        onSave: () => api.notify(`#${id}:save`, { ...entity.values }),
        onEdit: () => api.notify(`#${id}:editStart`),
        onPhoto: (file) => api.notify(`#${id}:avatarCropOpen`, file),
        onPhotoCropCancel: () => api.notify(`#${id}:avatarCropCancel`),
        onPhotoCropApply: (rect) => api.notify(`#${id}:avatarSave`, { rect }),
        onLogout: () => api.notify(`#${id}:logout`),
        onDeactivateAsk: () => api.notify(`#${id}:accountDeactivateAsk`),
        onDeactivateCancel: () => api.notify(`#${id}:accountDeactivateCancel`),
        onDeactivate: () => api.notify(`#${id}:accountDeactivate`),
        onDeleteAsk: () => api.notify(`#${id}:accountDeleteAsk`),
        onDeleteCancel: () => api.notify(`#${id}:accountDeleteCancel`),
        onDelete: () => api.notify(`#${id}:accountDelete`),
        onOpenRanks: () => api.notify("#router:navigate", paths.ranks),
        onOpenApplications: (status) =>
          api.notify("#router:navigate", paths.applicationsByStatus(status)),
        onOpenPreferences: () =>
          api.notify("#router:navigate", paths.preferences),
        onOpenAbout: () => api.notify("#router:navigate", paths.about),
        waysIn: waysInProps(api),
      },
      api,
    )
  },
}

// Passkeys and providers are added through the sign-in, which holds what
// this device can use and the ways in the account already has.
function waysInProps(api) {
  const auth = api.getEntity(AUTHENTICATION)
  if (!auth?.methods) return null
  const hasPasskey = auth.methods.includes("passkey")
  const providers = PROVIDERS.filter((provider) =>
    auth.methods.includes(provider),
  ).map((provider) => ({
    provider,
    identity: auth.identities.find((way) => way.provider === provider),
  }))
  if (!hasPasskey && !providers.length) return null
  return {
    hasPasskey,
    isPasskeyAdded: auth.isPasskeyAdded,
    providers,
    identities: auth.identities,
    isBusy: auth.status === "loading",
    error: auth.error && AUTH_ERRORS[auth.error],
    onPasskeyAdd: () => api.notify(`#${AUTHENTICATION}:passkeyAdd`),
    onLink: (provider) =>
      api.notify(`#${AUTHENTICATION}:identityLink`, provider),
    onUnlink: (id) => api.notify(`#${AUTHENTICATION}:identityUnlink`, id),
  }
}

function open(entity, _, api) {
  api.notify(`#${entity.id}:load`)
}

function close(entity) {
  entity.status = "idle"
  entity.saveStatus = "idle"
  entity.error = null
  entity.isEditing = false
  closeAvatarCrop(entity)
}
