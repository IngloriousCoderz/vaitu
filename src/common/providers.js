import appleLogo from "@iconify-icons/logos/apple"
import facebookLogo from "@iconify-icons/logos/facebook"
import googleLogo from "@iconify-icons/logos/google-icon"
import linkedinLogo from "@iconify-icons/logos/linkedin-icon"
import microsoftLogo from "@iconify-icons/logos/microsoft-icon"
import { Icon } from "@inglorious/ui/icon"
import { html } from "@inglorious/web"

export const PROVIDERS = [
  "google",
  "apple",
  "microsoft",
  "facebook",
  "linkedin",
]

export const PROVIDER_NAMES = {
  google: "Google",
  apple: "Apple",
  microsoft: "Microsoft",
  facebook: "Facebook",
  linkedin: "LinkedIn",
}

export const PROVIDER_LOGOS = {
  google: googleLogo,
  apple: appleLogo,
  microsoft: microsoftLogo,
  facebook: facebookLogo,
  linkedin: linkedinLogo,
}

/** The words, after the provider's logo in its colors. */
export function withLogo(provider, label) {
  return html`${Icon.render({ icon: PROVIDER_LOGOS[provider] })} ${label}`
}
