import { Input } from "@inglorious/ui/input"
import { getFieldError, getFieldValue } from "@inglorious/web/form"

import { t } from "../../i18n/index.js"
import { LegalNotice } from "./legal-notice.js"
import { forEmail, passwordField, VaituSignInForm } from "./sign-in-form.js"
import styles from "./style.module.css"
import { UsernameHint } from "./username-hint.js"

export const SignupStep = {
  render({
    entity,
    isBusy,
    error,
    onField,
    onContinue,
    onBackToEmail,
    onPasswordVisibility,
  }) {
    const password = { entity, onField, onPasswordVisibility }
    return VaituSignInForm.render({
      className: styles.step,
      title: t("auth.createAccount"),
      message: forEmail("auth.signingUpAs", entity),
      backLabel: t("auth.changeEmail"),
      onBack: onBackToEmail,
      children: [
        UsernameHint.render({
          id: "signup-username",
          email: getFieldValue(entity, "email", ""),
        }),
        Input.render({
          id: "signup-name",
          label: t("auth.fullName"),
          inputType: "text",
          name: "name",
          value: getFieldValue(entity, "full_name", ""),
          placeholder: t("auth.yourName"),
          isFullWidth: true,
          isRequired: true,
          error: t(getFieldError(entity, "full_name")),
          onChange: (value) => onField({ field: "full_name", value }),
          autocomplete: "name",
        }),
        passwordField({
          ...password,
          id: "signup_password",
          label: t("auth.password"),
          name: "new-password",
          field: "password",
          autocomplete: "new-password",
        }),
        passwordField({
          ...password,
          id: "signup_confirm",
          label: t("auth.confirmPassword"),
          name: "confirm-password",
          field: "confirmPassword",
          autocomplete: "new-password",
        }),
        LegalNotice.render(),
      ],
      error,
      isBusy,
      submitLabel: t("auth.continue"),
      onSubmit: onContinue,
    })
  },
}
