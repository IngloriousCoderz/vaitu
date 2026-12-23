import { UpdateRequired } from "@inglorious/ui/update-required"

import { t } from "../../i18n/index.js"
import { Logo } from "../logo/index.js"
import { Page } from "../page/index.js"
import styles from "./style.module.css"

export const template = {
  render(props) {
    return this.renderUpdateRequired(props)
  },

  renderUpdateRequired({ storeUrl, onStoreOpen }) {
    return Page.render({
      variant: "centered",
      align: "center",
      children: UpdateRequired.render({
        className: styles.gate,
        logo: Logo.render(),
        title: t("appUpdate.title"),
        titleElement: "h2",
        message: t(storeUrl ? "appUpdate.body" : "appUpdate.bodyNoLink"),
        updateLabel: t("appUpdate.update"),
        onUpdate: storeUrl ? onStoreOpen : undefined,
      }),
    })
  },
}
