import { Button } from "@inglorious/ui/button"
import { html, nothing } from "@inglorious/web"

import { PROVIDERS, withLogo } from "../../common/providers.js"
import { t } from "../../i18n/index.js"
import { LegalNotice } from "./legal-notice.js"
import styles from "./style.module.css"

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
          children: withLogo(provider, t(`auth.continueWith.${provider}`)),
          // Apple's "white with outline", which its guidelines allow on a
          // light page such as Vaitu's: a dark theme would need it filled.
          variant: "outline",
          color: provider === "apple" ? "contrast" : "default",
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
