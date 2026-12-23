import { getFieldValue } from "@inglorious/web/form"

import { t } from "../../i18n/index.js"
import { forEmail, passwordField, VaituSignInForm } from "./sign-in-form.js"
import styles from "./style.module.css"
import { UsernameHint } from "./username-hint.js"

export const LoginStep = {
  render({
    entity,
    isBusy,
    error,
    onField,
    onLogin,
    onForgotPassword,
    onCodeRequest,
    onBackToEmail,
    onPasswordVisibility,
  }) {
    return VaituSignInForm.render({
      className: styles.step,
      title: t("auth.welcomeBack"),
      message: forEmail("auth.loggingInAs", entity),
      backLabel: t("auth.change"),
      onBack: onBackToEmail,
      children: [
        UsernameHint.render({
          id: "login-username",
          email: getFieldValue(entity, "email", ""),
        }),
        passwordField({
          id: "login_password",
          label: t("auth.password"),
          name: "password",
          field: "password",
          autocomplete: "current-password",
          entity,
          onField,
          onPasswordVisibility,
        }),
      ],
      error,
      isBusy,
      submitLabel: t("auth.logIn"),
      actions: [
        { label: t("auth.codeOffer"), onClick: onCodeRequest },
        { label: t("auth.forgotPassword"), onClick: onForgotPassword },
      ],
      onSubmit: onLogin,
    })
  },
}
