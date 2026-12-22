import { Input } from "@inglorious/ui/input"
import { html } from "@inglorious/web"
import { getFieldError, getFieldValue } from "@inglorious/web/form"

import { ErrorAlert } from "../../common/error-alert/index.js"
import { FormActions } from "../../common/form-actions/index.js"
import { t } from "../../i18n/index.js"
import { OtherWays } from "./other-ways.js"
import styles from "./style.module.css"
import { SubmitButton } from "./submit-button"

export const EmailStep = {
  render(
    { entity, isBusy, error, onField, onCheckEmail, onProvider, onPasskey },
    api,
  ) {
    return html`
      <div class=${styles.step} key="email">
        <form
          class=${styles.form}
          action=""
          novalidate
          @submit=${(e) => {
            e.preventDefault()
            onCheckEmail()
          }}
        >
          <h2 class=${styles.title}>${t("auth.welcome")}</h2>
          <p class=${styles.subtitle}>${t("auth.enterEmail")}</p>
          <div class=${styles.field}>
            ${Input.render({
              id: "email-step-email",
              label: t("auth.email"),
              inputType: "email",
              name: "email",
              value: getFieldValue(entity, "email", ""),
              placeholder: t("auth.emailExample"),
              isFullWidth: true,
              isRequired: true,
              error: t(getFieldError(entity, "email")),
              onChange: (value) => onField({ field: "email", value }),
              autocomplete: "username",
              autocapitalize: "none",
              autocorrect: "off",
              spellcheck: "false",
            })}
          </div>
          ${ErrorAlert.render({ error, className: styles.error })}
          ${FormActions.render({
            children: SubmitButton.render({
              isBusy,
              label: t("auth.continue"),
              busyLabel: t("auth.checking"),
            }),
          })}
        </form>
        ${OtherWays.render({ entity, isBusy, onProvider, onPasskey })}
        <div class=${styles.language}>${api.render("language")}</div>
      </div>
    `
  },
}
