import eventOutline from "@iconify-icons/material-symbols/event-outline"
import fiberNewOutline from "@iconify-icons/material-symbols/fiber-new-outline"
import markEmailReadOutline from "@iconify-icons/material-symbols/mark-email-read-outline"
import notificationsActiveOutline from "@iconify-icons/material-symbols/notifications-active-outline"
import paymentsOutline from "@iconify-icons/material-symbols/payments-outline"
import personCancelOutline from "@iconify-icons/material-symbols/person-cancel-outline"
import personCheckOutline from "@iconify-icons/material-symbols/person-check-outline"
import personRemoveOutline from "@iconify-icons/material-symbols/person-remove-outline"
import reviewsOutline from "@iconify-icons/material-symbols/reviews-outline"
import { Drawer } from "@inglorious/ui/drawer"
import { Flex } from "@inglorious/ui/flex"
import { Icon } from "@inglorious/ui/icon"
import { NotificationList } from "@inglorious/ui/notification-list"
import { html } from "@inglorious/web"
import { when } from "@inglorious/web/directives/when"

import { NO_UNREAD } from "../../constants/index.js"
import { actorName, notificationTypes } from "../../data/notification-types.js"
import { currentLocale, t } from "../../i18n/index.js"
import { LoadStatus } from "../load-status/index.js"
import { Page } from "../page/index.js"
import styles from "./style.module.css"

const INBOX_ICONS = {
  application_received: notificationsActiveOutline,
  application_selected: personCheckOutline,
  application_rejected: personRemoveOutline,
  application_withdrawn: personCancelOutline,
  job_updated: eventOutline,
  job_closed: eventOutline,
  new_job: fiberNewOutline,
  job_outcome_due: reviewsOutline,
  job_reviewed: reviewsOutline,
  job_cancelled: eventOutline,
  agreement_proposed: paymentsOutline,
  agreement_confirmed: paymentsOutline,
  agreement_rejected: paymentsOutline,
  settlement_due: paymentsOutline,
  settlement_contested: paymentsOutline,
}

export const template = {
  render(props, api) {
    return this.renderInbox(props, api)
  },

  renderNotificationsHeader({ unread = NO_UNREAD, onMarkAll }) {
    return {
      title: t("notifications.title"),
      actions: when(
        unread > NO_UNREAD,
        () =>
          html`<button
            type="button"
            class=${styles.markAll}
            @click=${onMarkAll}
          >
            ${Icon.render({
              icon: markEmailReadOutline,
              size: "md",
            })}<span>${t("notifications.markAll")}</span>
          </button>`,
      ),
    }
  },

  renderInbox({ entity, onOpenRow }) {
    const { items = [], status = "idle", error = null } = entity
    return Page.render({
      variant: "sticky",
      wide: true,
      children: [
        html`
          <main class="${styles.list} vaitu-list">
            ${LoadStatus.render({
              isError: status === "error",
              error,
              isLoading:
                (status === "loading" || status === "idle") && !items.length,
              isEmpty: !items.length,
              emptyText: t("notifications.empty"),
              content: () => renderFeed({ items, onOpenRow }),
            })}
          </main>
        `,
      ],
    })
  },
}

export const NotificationsPanel = {
  render({ isOpen, entity, onClose, onOpenRow, onMarkAll }) {
    const {
      items = [],
      status = "idle",
      unread = NO_UNREAD,
      error = null,
    } = entity
    return Drawer.render({
      isOpen,
      variant: "temporary",
      anchor: "right",
      className: styles.panel,
      onClose,
      title: Flex.render({
        direction: "row",
        align: "center",
        gap: "sm",
        children: [
          html`<span class=${styles.panelTitle}
            >${t("notifications.title")}</span
          >`,
          when(
            unread > NO_UNREAD,
            () =>
              html`<button
                type="button"
                class=${styles.markAll}
                @click=${onMarkAll}
              >
                ${Icon.render({
                  icon: markEmailReadOutline,
                  size: "md",
                })}<span>${t("notifications.markAll")}</span>
              </button>`,
          ),
        ],
      }),
      children: html`
        <div class="${styles.panelBody} vaitu-list">
          ${LoadStatus.render({
            isError: status === "error",
            error,
            isLoading:
              (status === "loading" || status === "idle") && !items.length,
            isEmpty: !items.length,
            emptyText: t("notifications.empty"),
            content: () => renderFeed({ items, onOpenRow }),
          })}
        </div>
      `,
    })
  },
}

function renderFeed({ items, onOpenRow }) {
  return NotificationList.render({
    className: styles.feed,
    items: items.map((item) => ({
      id: item.id,
      title: feedLine(item),
      icon: INBOX_ICONS[item.type] ?? eventOutline,
      time: item.created_at,
      isRead: item.is_read,
    })),
    unreadLabel: t("notifications.unread"),
    formatTime: formatStamp,
    onOpen: (id) => onOpenRow(items.find((item) => item.id === id)),
  })
}

export function feedLine(item) {
  const type = notificationTypes.includes(item.type) ? item.type : "job_updated"
  const key = type.replace(/_(\w)/g, (_, letter) => letter.toUpperCase())
  return t(`notifications.types.${key}`, {
    name: actorName(item) ?? t("notifications.types.someone"),
    title: item.job_title ?? "",
  })
}

function formatStamp(stamp) {
  const locale = currentLocale()
  const day = stamp.toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
  })
  const time = stamp.toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
  })
  return `${day} · ${time}`
}
