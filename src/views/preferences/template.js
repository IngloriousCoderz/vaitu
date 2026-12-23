import { Button } from "@inglorious/ui/button"
import { Flex } from "@inglorious/ui/flex"
import { NotificationPreferences } from "@inglorious/ui/notification-preferences"
import { Switch } from "@inglorious/ui/switch"
import { html } from "@inglorious/web"
import { when } from "@inglorious/web/directives/when"

import { ErrorAlert } from "../../common/error-alert/index.js"
import { FeedInterests } from "../../common/feed-interests/index.js"
import { LoadStatus } from "../../common/load-status/index.js"
import { Page } from "../../common/page/index.js"
import { notificationGroups } from "../../data/notification-types.js"
import { t } from "../../i18n/index.js"
import styles from "./style.module.css"

const CHANNELS = [
  { id: "muted_email_types", key: "email" },
  { id: "muted_push_types", key: "push" },
]

export const template = {
  render(props, api) {
    return this.renderPreferences(props, api)
  },

  renderPreferences(
    {
      entity,
      isAnalyticsOn,
      onToggleProfession,
      onToggleSetting,
      onNotificationToggle,
      onAnalyticsToggle,
      onUnblock,
    },
    api,
  ) {
    return Page.render({
      variant: "document",
      read: true,
      children: [
        LoadStatus.render({
          isError: entity.status === "error",
          error: entity.error,
          isLoading: entity.status !== "success",
          content: () => html`
            <h2 class=${styles.sectionTitle}>${t("preferences.feed")}</h2>
            <p class=${styles.sectionHint}>${t("preferences.feedHint")}</p>
            ${Flex.render({
              direction: "column",
              gap: "lg",
              children: [
                FeedInterests.render({
                  professions: entity.professions,
                  settings: entity.interested_settings,
                  hasSettings: true,
                  onToggleProfession,
                  onToggleSetting,
                }),
                html`<div>
                  ${api.render("favoriteRegionPreferences")}
                  <p class=${styles.sectionHint}>
                    ${t("fields.favoriteRegionsHint")}
                  </p>
                </div>`,
              ],
            })}
            ${this.renderNotifications({ entity, onNotificationToggle })}

            <h2 class=${styles.sectionTitle}>${t("preferences.app")}</h2>
            ${Flex.render({
              direction: "column",
              gap: "lg",
              children: [
                html`<div class=${styles.language}>
                  <span class=${styles.legend}
                    >${t("preferences.language")}</span
                  >
                  ${api.render("language")}
                </div>`,
                Switch.render({
                  label: t("preferences.analytics"),
                  description: t("preferences.analyticsDescription"),
                  isChecked: isAnalyticsOn,
                  onChange: onAnalyticsToggle,
                }),
              ],
            })}
            <h2 class=${styles.sectionTitle}>${t("safety.blockedTitle")}</h2>
            ${when(
              entity.blocks.length,
              () =>
                Flex.render({
                  direction: "column",
                  gap: "sm",
                  children: entity.blocks.map((block) =>
                    Flex.render({
                      align: "center",
                      justify: "between",
                      gap: "sm",
                      children: [
                        html`<span
                          >${block.blocked_name ?? t("common.deletedUser")}</span
                        >`,
                        Button.render({
                          children: t("safety.unblock"),
                          variant: "outline",
                          size: "sm",
                          onClick: () => onUnblock(block.blocked_id),
                        }),
                      ],
                    }),
                  ),
                }),
              () =>
                html`<p class=${styles.sectionHint}>
                  ${t("safety.blockedNone")}
                </p>`,
            )}
            ${ErrorAlert.render({
              error: entity.saveError,
              className: styles.error,
            })}
          `,
        }),
      ],
    })
  },

  renderNotifications({ entity, onNotificationToggle }) {
    return html`
      <h2 class=${styles.sectionTitle}>
        ${t("preferences.notifications.title")}
      </h2>
      <p class=${styles.sectionHint}>${t("preferences.notifications.hint")}</p>
      ${NotificationPreferences.render({
        className: styles.notifications,
        channels: CHANNELS.map(({ id, key }) => ({
          id,
          label: t(`preferences.notifications.${key}`),
        })),
        groups: notificationGroups.map(({ id, types }) => ({
          id,
          label: t(`preferences.notifications.groups.${id}`),
          kinds: types.map((type) => ({
            id: type,
            label: t(`preferences.notifications.types.${type}`),
          })),
        })),
        muted: Object.fromEntries(CHANNELS.map(({ id }) => [id, entity[id]])),
        allLabel: t("preferences.notifications.all"),
        kindsLabel: t("preferences.notifications.kind"),
        onChange: ({ channel, kind, isOn }) =>
          onNotificationToggle({
            column: channel,
            type: kind,
            isReceiving: isOn,
          }),
      })}
      <p class=${styles.sectionHint}>
        ${t("preferences.notifications.newJobsHint")}
      </p>
    `
  },
}
