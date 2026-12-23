import { Input } from "@inglorious/ui/input"
import { html } from "@inglorious/web"
import { when } from "@inglorious/web/directives/when"
import { getFieldError, getFieldValue } from "@inglorious/web/form"

import { t } from "../../i18n/index.js"
import { forEmail, passwordField, VaituSignInForm } from "./sign-in-form.js"
import styles from "./style.module.css"

export const ResetStep = {
  render({
    entity,
    isBusy,
    error,
    onField,
    onReset,
    onResend,
    onBackToEmail,
    onPasswordVisibility,
  }) {
    const password = { entity, onField, onPasswordVisibility }
    return VaituSignInForm.render({
      className: styles.step,
      title: t("auth.resetTitle"),
      message: forEmail("auth.resetSent", entity),
      backLabel: t("auth.changeEmail"),
      onBack: onBackToEmail,
      children: [
        Input.render({
          id: "reset-code",
          label: t("auth.code"),
          name: "code",
          value: getFieldValue(entity, "code", ""),
          isFullWidth: true,
          isRequired: true,
          error: t(getFieldError(entity, "code")),
          onChange: (value) => onField({ field: "code", value }),
          inputmode: "numeric",
          autocomplete: "one-time-code",
        }),
        passwordField({
          ...password,
          id: "reset_password",
          label: t("auth.newPassword"),
          name: "new-password",
          field: "password",
          autocomplete: "new-password",
        }),
        passwordField({
          ...password,
          id: "reset_confirm",
          label: t("auth.confirmPassword"),
          name: "confirm-password",
          field: "confirmPassword",
          autocomplete: "new-password",
        }),
        when(
          entity.isCodeResent,
          () =>
            html`<p class=${styles.subtitle}>
              ${t("auth.confirmationResent")}
            </p>`,
        ),
      ],
      error,
      isBusy,
      submitLabel: t("auth.resetSubmit"),
      actions: [{ label: t("auth.resendConfirmation"), onClick: onResend }],
      onSubmit: onReset,
    })
  },
}
