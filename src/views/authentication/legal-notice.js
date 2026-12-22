import { html } from "@inglorious/web"

import { legalUrl } from "../../common/legal-links.js"
import { trans } from "../../i18n/index.js"
import styles from "./style.module.css"

export const LegalNotice = {
  render() {
    return html`<p class=${styles.subtitle}>
      ${trans("auth.acceptLegal", {
        components: {
          terms: (children) =>
            html`<a href=${legalUrl("terms")} target="_blank" rel="noopener"
              >${children}</a
            >`,
          privacy: (children) =>
            html`<a href=${legalUrl("privacy")} target="_blank" rel="noopener"
              >${children}</a
            >`,
        },
      })}
    </p>`
  },
}
