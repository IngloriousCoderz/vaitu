import { Input } from "@inglorious/ui/input"
import { html } from "@inglorious/web"
import { getFieldError, getFieldValue } from "@inglorious/web/form"

import { t } from "../../i18n/index.js"
import { OtherWays } from "./other-ways.js"
import { VaituSignInForm } from "./sign-in-form.js"
import styles from "./style.module.css"

export const EmailStep = {
  render(
    { entity, isBusy, error, onField, onCheckEmail, onProvider, onPasskey },
    api,
  ) {
    return html`
      <div class=${styles.step} key="email">
        ${VaituSignInForm.render({
          title: t("auth.welcome"),
          message: t("auth.enterEmail"),
          children: Input.render({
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
          }),
          error,
          isBusy,
          submitLabel: t("auth.continue"),
          busyLabel: t("auth.checking"),
          onSubmit: onCheckEmail,
        })}
        ${OtherWays.render({ entity, isBusy, onProvider, onPasskey })}
        <div class=${styles.language}>${api.render("language")}</div>
      </div>
    `
  },
}
