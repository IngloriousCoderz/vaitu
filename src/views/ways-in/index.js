import { PROVIDERS } from "../../common/providers.js"
import { t } from "../../i18n/index.js"
import { paths } from "../../routes.js"
import { template } from "./template.js"

const AUTHENTICATION = "authentication"
const AUTH_ERRORS = {
  passkeyExists: "errors.passkeyExists",
  identityExists: "errors.identityExists",
  lastIdentity: "errors.lastIdentity",
  network: "errors.offline",
  unknown: "errors.save",
}

// The providers and passkeys of the account, linked and added through the
// sign-in, which knows what this device can use.
export const WaysIn = {
  ...template,

  renderHeader() {
    return { title: t("profile.waysIn"), back: paths.profile }
  },

  render(_, api) {
    return this.renderWaysIn(waysInProps(api))
  },
}

/** Whether this device offers a way in to add, so the profile links here. */
export function hasWaysIn(auth) {
  return [...PROVIDERS, "passkey"].some((method) =>
    auth?.methods?.includes(method),
  )
}

function waysInProps(api) {
  const auth = api.getEntity(AUTHENTICATION)
  const providers = PROVIDERS.filter((provider) =>
    auth.methods.includes(provider),
  ).map((provider) => ({
    provider,
    identity: auth.identities.find((way) => way.provider === provider),
  }))
  return {
    providers,
    hasPasskey: auth.methods.includes("passkey"),
    passkeys: auth.passkeys,
    isPasskeyAdded: auth.isPasskeyAdded,
    identities: auth.identities,
    isBusy: auth.status === "loading",
    error: auth.error && AUTH_ERRORS[auth.error],
    onPasskeyAdd: () => api.notify(`#${AUTHENTICATION}:passkeyAdd`),
    onPasskeyRemove: (id) => api.notify(`#${AUTHENTICATION}:passkeyRemove`, id),
    onLink: (provider) =>
      api.notify(`#${AUTHENTICATION}:identityLink`, provider),
    onUnlink: (id) => api.notify(`#${AUTHENTICATION}:identityUnlink`, id),
  }
}
