import { PasswordInput } from "@inglorious/ui/password-input"
import { SignInForm } from "@inglorious/ui/sign-in-form"
import { html } from "@inglorious/web"
import { getFieldError, getFieldValue } from "@inglorious/web/form"

import { ErrorAlert } from "../../common/error-alert/index.js"
import { t, trans } from "../../i18n/index.js"
import styles from "./style.module.css"

/** Vaitu's step of the sign-in: its error worded and drawn as everywhere. */
export const VaituSignInForm = {
  ...SignInForm,

  render({ className = "", onSubmit, ...props }) {
    return SignInForm.render.call(this, {
      titleElement: "h2",
      hasNativeValidation: false,
      busyLabel: t("auth.pleaseWait"),
      ...props,
      className: [styles.form, className].filter(Boolean).join(" "),
      onSubmit: () => onSubmit(),
    })
  },

  renderError({ error }) {
    return ErrorAlert.render({ error })
  },
}

/** The email the step is for, in bold, inside a translated sentence. */
export function forEmail(key, entity) {
  return trans(key, {
    values: { email: getFieldValue(entity, "email", "") },
    components: { strong: (children) => html`<strong>${children}</strong>` },
  })
}

/** A password field of the form, shown as text on request. */
export function passwordField({
  id,
  label,
  name,
  field,
  autocomplete,
  entity,
  onField,
  onPasswordVisibility,
}) {
  return PasswordInput.render({
    id,
    label,
    name,
    value: getFieldValue(entity, field, ""),
    placeholder: "••••••••",
    isFullWidth: true,
    isRequired: true,
    error: t(getFieldError(entity, field)),
    onChange: (value) => onField({ field, value }),
    autocomplete,
    isVisible: entity.isPasswordVisible,
    toggleLabel: t("auth.showPassword"),
    onVisibilityToggle: onPasswordVisibility,
  })
}
