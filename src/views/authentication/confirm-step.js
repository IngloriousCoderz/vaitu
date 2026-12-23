import { Input } from "@inglorious/ui/input"
import { html } from "@inglorious/web"
import { when } from "@inglorious/web/directives/when"
import { getFieldError, getFieldValue } from "@inglorious/web/form"

import { t } from "../../i18n/index.js"
import { forEmail, VaituSignInForm } from "./sign-in-form.js"
import styles from "./style.module.css"

export const ConfirmStep = {
  render({
    entity,
    isBusy,
    error,
    onField,
    onVerifyCode,
    onResend,
    onBackToEmail,
  }) {
    return VaituSignInForm.render({
      className: styles.step,
      title: t("auth.checkInbox"),
      message: forEmail(
        entity.codeFor === "signIn"
          ? "auth.signInCodeSent"
          : "auth.confirmationSent",
        entity,
      ),
      backLabel: t("auth.changeEmail"),
      onBack: onBackToEmail,
      children: [
        Input.render({
          id: "confirm-code",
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
      submitLabel: t("auth.confirm"),
      actions: [{ label: t("auth.resendConfirmation"), onClick: onResend }],
      onSubmit: onVerifyCode,
    })
  },
}

export const LinkStep = {
  render({ isBusy, error, onVerifyLink, onBackToEmail }) {
    return VaituSignInForm.render({
      className: styles.step,
      title: t("auth.confirmTitle"),
      message: t("auth.confirmLink"),
      error,
      isBusy,
      submitLabel: t("auth.confirm"),
      actions: error
        ? [{ label: t("auth.backToLogin"), onClick: onBackToEmail }]
        : [],
      onSubmit: onVerifyLink,
    })
  },
}
