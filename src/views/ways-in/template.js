import { Button } from "@inglorious/ui/button"
import { Switch } from "@inglorious/ui/switch"
import { html, nothing } from "@inglorious/web"

import { ErrorAlert } from "../../common/error-alert/index.js"
import { Page } from "../../common/page/index.js"
import { PROVIDER_NAMES, withLogo } from "../../common/providers.js"
import { currentLocale, t } from "../../i18n/index.js"
import styles from "./style.module.css"

export const template = {
  renderWaysIn(waysIn) {
    return Page.render({
      variant: "document",
      read: true,
      children: [
        waysIn.providers.length ? this.renderProviders(waysIn) : nothing,
        waysIn.hasPasskey ? this.renderPasskeys(waysIn) : nothing,
        ErrorAlert.render({ error: waysIn.error }),
      ],
    })
  },

  renderProviders(waysIn) {
    return html`<section class=${styles.section}>
      <h2 class=${styles.sectionTitle}>${t("waysIn.accounts")}</h2>
      ${waysIn.providers.map(({ provider, identity }) =>
        this.renderProvider(waysIn, provider, identity),
      )}
    </section>`
  },

  // On while the account logs in with the provider; the last way in stays on.
  renderProvider(waysIn, provider, identity) {
    const isLastWayIn =
      Boolean(identity) && waysIn.identities.every((way) => way === identity)
    return Switch.render({
      label: withLogo(provider, PROVIDER_NAMES[provider]),
      description: identity?.email,
      labelPlacement: "start",
      isFullWidth: true,
      isChecked: Boolean(identity),
      isDisabled: waysIn.isBusy || isLastWayIn,
      onChange: () =>
        identity ? waysIn.onUnlink(identity.id) : waysIn.onLink(provider),
    })
  },

  renderPasskeys(waysIn) {
    return html`<section class=${styles.section}>
      <h2 class=${styles.sectionTitle}>${t("waysIn.passkeys")}</h2>
      <p class=${styles.sectionHint}>${t("waysIn.passkeysHint")}</p>
      ${
        waysIn.passkeys.length
          ? waysIn.passkeys.map((passkey) =>
              this.renderPasskey(waysIn, passkey),
            )
          : html`<p class=${styles.empty}>${t("waysIn.noPasskeys")}</p>`
      }
      ${this.renderPasskeyAdd(waysIn)}
    </section>`
  },

  renderPasskey(waysIn, passkey) {
    return html`<div class=${styles.passkey}>
      <div class=${styles.passkeyText}>
        <span>${passkey.name ?? t("waysIn.passkeyName")}</span>
        <span class=${styles.passkeyDate}>
          ${t("waysIn.passkeyCreated", { date: formatDate(passkey.createdAt) })}
        </span>
      </div>
      ${Button.render({
        children: t("waysIn.passkeyRemove"),
        variant: "ghost",
        color: "error",
        shape: "pill",
        size: "sm",
        isDisabled: waysIn.isBusy,
        onClick: () => waysIn.onPasskeyRemove(passkey.id),
      })}
    </div>`
  },

  // Once added, the button gives way to the news: one passkey per device.
  renderPasskeyAdd(waysIn) {
    if (waysIn.isPasskeyAdded) {
      return html`<p class=${styles.empty}>${t("waysIn.passkeyAdded")}</p>`
    }
    return Button.render({
      children: t("waysIn.passkeyAdd"),
      variant: "outline",
      shape: "pill",
      size: "md",
      isFullWidth: true,
      isDisabled: waysIn.isBusy,
      onClick: waysIn.onPasskeyAdd,
    })
  },
}

function formatDate(iso) {
  return new Intl.DateTimeFormat(currentLocale(), {
    dateStyle: "medium",
  }).format(new Date(iso))
}
