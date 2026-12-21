import { Share as SharePlugin } from "@capacitor/share"
import shareIcon from "@iconify-icons/material-symbols/share"
import { Icon } from "@inglorious/ui/icon"
import { IconButton } from "@inglorious/ui/icon-button"
import { isNative } from "@inglorious/web/app"
import { createShare } from "@inglorious/web/device/share"

import pkg from "../../../package.json" with { type: "json" }
import { t } from "../../i18n/index.js"
import { paths } from "../../routes.js"

// The app's own address, where its links open it: the native app runs on a
// local origin nobody else can open.
const APP_ORIGIN = `https://${pkg.native.appLinks.domain}`

const share = createShare({ plugin: SharePlugin })

/**
 * The share sheet in the app and on phones, a copied link on a desktop
 * browser, a download for files. A copied link says so, since nothing else
 * shows that it happened.
 */
export const Share = {
  ...share,

  shareSuccess(entity, payload, api) {
    share.shareSuccess(entity, payload, api)
    if (entity.result !== "copied") return
    api.notify("#toasts:show", { message: t("share.copied"), color: "success" })
  },

  shareError(entity, payload, api) {
    share.shareError(entity, payload, api)
    // An answer to a share that a newer one replaced changes nothing.
    if (entity.status !== "error") return
    api.notify("#toasts:show", { message: t("share.failed"), color: "error" })
  },
}

/**
 * A page's address as others can open it.
 * @param {string} path - An app path, such as paths.job(id).
 * @returns {string} An absolute URL.
 */
export function publicUrl(path) {
  const origin = isNative() ? APP_ORIGIN : globalThis.location?.origin
  return `${origin ?? APP_ORIGIN}${path}`
}

/**
 * What sharing a job does, or nothing when it can't be shared: the job isn't
 * loaded yet, or the device can neither share nor copy a link.
 * @param {{id: string, title: string} | null | undefined} job
 * @param {object} api - The application API.
 * @returns {(() => void) | undefined}
 */
export function jobShareHandler(job, api) {
  if (!job?.id || !api.getEntity("share")?.canShare) return undefined
  return () =>
    api.notify("#share:share", {
      title: job.title,
      url: publicUrl(paths.job(job.id)),
    })
}

/** The share icon for a page's header. */
export const ShareButton = {
  /** @param {{ onClick: () => void }} props */
  render({ onClick }) {
    return IconButton.render({
      icon: Icon.render({ icon: shareIcon, size: "lg" }),
      variant: "ghost",
      color: "secondary",
      shape: "round",
      ariaLabel: t("share.label"),
      title: t("share.label"),
      onClick,
    })
  },
}
