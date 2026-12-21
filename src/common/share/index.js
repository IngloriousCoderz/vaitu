import { Share as SharePlugin } from "@capacitor/share"
import shareIcon from "@iconify-icons/material-symbols/share"
import { Icon } from "@inglorious/ui/icon"
import { IconButton } from "@inglorious/ui/icon-button"
import { appUrl } from "@inglorious/web/app"
import { createShare } from "@inglorious/web/device/share"

import { t } from "../../i18n/index.js"
import { paths } from "../../routes.js"

/**
 * The share sheet in the app and on phones, a copied link on a desktop
 * browser, a download for files. A copied link says so, since nothing else
 * shows that it happened.
 */
export const Share = createShare({
  plugin: SharePlugin,
  onResult(result, api) {
    if (result !== "copied") return
    api.notify("#toasts:show", { message: t("share.copied"), color: "success" })
  },
  onError(_, api) {
    api.notify("#toasts:show", { message: t("share.failed"), color: "error" })
  },
})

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
      url: appUrl(paths.job(job.id), import.meta.env.VITE_APP_URL),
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
