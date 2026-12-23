import { SignInOptions } from "@inglorious/ui/sign-in-options"
import { nothing } from "@inglorious/web"

import { PROVIDER_LOGOS, PROVIDERS } from "../../common/providers.js"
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
    return SignInOptions.render({
      className: styles.otherWays,
      providers: providers.map((provider) => ({
        id: provider,
        label: t(`auth.continueWith.${provider}`),
        icon: PROVIDER_LOGOS[provider],
        // Apple's "white with outline", which its guidelines allow on a
        // light page such as Vaitu's: a dark theme would need it filled.
        ...(provider === "apple" ? { color: "contrast" } : {}),
      })),
      dividerLabel: t("auth.or"),
      passkeyLabel: t("auth.passkeySignIn"),
      isDisabled: isBusy,
      onProvider,
      onPasskey: entity.methods.includes("passkey") ? onPasskey : undefined,
      children: providers.length ? LegalNotice.render() : nothing,
    })
  },
}
