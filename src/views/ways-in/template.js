import { ConnectedAccounts } from "@inglorious/ui/connected-accounts"
import { PasskeyList } from "@inglorious/ui/passkey-list"
import { nothing } from "@inglorious/web"

import { ErrorAlert } from "../../common/error-alert/index.js"
import { Page } from "../../common/page/index.js"
import { currentLocale, t } from "../../i18n/index.js"
import styles from "./style.module.css"

export const template = {
  renderWaysIn(waysIn) {
    return Page.render({
      variant: "document",
      read: true,
      children: [
        waysIn.accounts.length ? this.renderAccounts(waysIn) : nothing,
        waysIn.hasPasskey ? this.renderPasskeys(waysIn) : nothing,
        ErrorAlert.render({ error: waysIn.error }),
      ],
    })
  },

  renderAccounts(waysIn) {
    return ConnectedAccounts.render({
      className: styles.section,
      title: t("waysIn.accounts"),
      accounts: waysIn.accounts,
      isDisabled: waysIn.isBusy,
      onConnect: waysIn.onConnect,
      onDisconnect: waysIn.onDisconnect,
    })
  },

  renderPasskeys(waysIn) {
    return PasskeyList.render({
      className: styles.section,
      title: t("waysIn.passkeys"),
      hint: t("waysIn.passkeysHint"),
      emptyText: t("waysIn.noPasskeys"),
      defaultName: t("waysIn.passkeyName"),
      formatCreated: (date) =>
        t("waysIn.passkeyCreated", { date: formatDate(date) }),
      removeLabel: t("waysIn.passkeyRemove"),
      addLabel: t("waysIn.passkeyAdd"),
      addedText: t("waysIn.passkeyAdded"),
      passkeys: waysIn.passkeys,
      isAdded: waysIn.isPasskeyAdded,
      isDisabled: waysIn.isBusy,
      onAdd: waysIn.onPasskeyAdd,
      onRemove: waysIn.onPasskeyRemove,
    })
  },
}

function formatDate(date) {
  return new Intl.DateTimeFormat(currentLocale(), {
    dateStyle: "medium",
  }).format(date)
}
