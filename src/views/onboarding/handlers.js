import { handleRequest } from "@inglorious/store/async"
import { Form, getFieldValue } from "@inglorious/web/form"

import { supabase } from "../../api/client.js"
import { errorKey } from "../../api/errors.js"

export function fieldSet(entity, { field, value }) {
  Form.fieldChange(entity, { path: field, value })
  entity.error = null
}

export function professionToggle(entity, professionId) {
  fieldToggle(entity, "professions", professionId)
}

const saveError = { toError: (error) => errorKey(error, "errors.save") }

export const skip = handleRequest(
  "skip",
  {
    async run() {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("errors.notLoggedIn")
      const { error } = await supabase
        .from("profiles")
        .update({ onboarded_at: new Date().toISOString() })
        .eq("id", user.id)
      if (error) throw error
      return true
    },
    success(entity, _, api) {
      api.notify("#authentication:onboardingFinish")
    },
  },
  saveError,
)

export function saveSubmit(entity, _, api) {
  Form.validate(entity, { validate: validateOnboarding })
  if (!entity.isValid) return
  entity.error = null
  // Copied: the save runs after this draft is revoked.
  api.notify(`#${entity.id}:save`, {
    ...entity.values,
    professions: [...entity.values.professions],
  })
}

export const save = handleRequest(
  "save",
  {
    async run({ country, website, phone, professions }) {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("errors.notLoggedIn")
      const site = (website ?? "").trim().toLowerCase()
      const { error } = await supabase
        .from("profiles")
        .update({
          country: country.trim(),
          website:
            site === ""
              ? ""
              : /^https?:\/\//i.test(site)
                ? site
                : `https://${site}`,
          phone: (phone ?? "").trim(),
          professions,
          onboarded_at: new Date().toISOString(),
        })
        .eq("id", user.id)
      if (error) throw error
      return true
    },
    success(entity, _, api) {
      api.notify("#authentication:onboardingFinish")
      api.notify("#profile:load")
      api.notify("#jobList:load")
    },
  },
  saveError,
)

function validateOnboarding(values) {
  const errors = {}
  if (!(values.country ?? "").trim()) errors.country = "Pick a country"
  return errors
}

function fieldToggle(entity, field, value) {
  const current = getFieldValue(entity, field, [])
  Form.fieldChange(entity, {
    path: field,
    value: current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value],
  })
}
