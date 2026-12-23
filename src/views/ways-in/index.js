import {
  PROVIDER_LOGOS,
  PROVIDER_NAMES,
  PROVIDERS,
} from "../../common/providers.js"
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
  const identityOf = (provider) =>
    auth.identities.find((way) => way.provider === provider)
  const accounts = PROVIDERS.filter((provider) =>
    auth.methods.includes(provider),
  ).map((provider) => {
    const identity = identityOf(provider)
    return {
      id: provider,
      label: PROVIDER_NAMES[provider],
      icon: PROVIDER_LOGOS[provider],
      detail: identity?.email,
      isConnected: Boolean(identity),
      // The last way in stays on.
      isDisabled:
        Boolean(identity) && auth.identities.every((way) => way === identity),
    }
  })
  return {
    accounts,
    hasPasskey: auth.methods.includes("passkey"),
    passkeys: auth.passkeys,
    isPasskeyAdded: auth.isPasskeyAdded,
    isBusy: auth.status === "loading",
    error: auth.error && AUTH_ERRORS[auth.error],
    onPasskeyAdd: () => api.notify(`#${AUTHENTICATION}:passkeyAdd`),
    onPasskeyRemove: (id) => api.notify(`#${AUTHENTICATION}:passkeyRemove`, id),
    onConnect: (provider) =>
      api.notify(`#${AUTHENTICATION}:identityLink`, provider),
    onDisconnect: (provider) => {
      const identity = identityOf(provider)
      if (identity) api.notify(`#${AUTHENTICATION}:identityUnlink`, identity.id)
    },
  }
}
