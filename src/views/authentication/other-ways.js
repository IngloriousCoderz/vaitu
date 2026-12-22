import { Button } from "@inglorious/ui/button"
import { html, nothing } from "@inglorious/web"

import { t } from "../../i18n/index.js"
import { LegalNotice } from "./legal-notice.js"
import styles from "./style.module.css"

export const PROVIDERS = [
  "google",
  "apple",
  "microsoft",
  "facebook",
  "linkedin",
]

// The ways in besides the email, as far as this device can use them: no Apple
// in the Android app, no passkeys without WebAuthn. A provider creates the
// account on first use, so the terms are accepted here too.
export const OtherWays = {
  render({ entity, isBusy, onProvider, onPasskey }) {
    const providers = PROVIDERS.filter((provider) =>
      entity.methods.includes(provider),
    )
    const hasPasskey = entity.methods.includes("passkey")
    if (!providers.length && !hasPasskey) return nothing

    return html`<div class=${styles.otherWays}>
      <p class=${styles.divider}><span>${t("auth.or")}</span></p>
      ${providers.map((provider) =>
        Button.render({
          children: t(`auth.continueWith.${provider}`),
          variant: "outline",
          shape: "pill",
          size: "md",
          isFullWidth: true,
          isDisabled: isBusy,
          onClick: () => onProvider(provider),
        }),
      )}
      ${
        hasPasskey
          ? Button.render({
              children: t("auth.passkeySignIn"),
              variant: "ghost",
              color: "primary",
              shape: "pill",
              size: "md",
              isFullWidth: true,
              isDisabled: isBusy,
              onClick: onPasskey,
            })
          : nothing
      }
      ${providers.length ? LegalNotice.render() : nothing}
    </div>`
  },
}
