import callOutline from "@iconify-icons/material-symbols/call-outline"
import globeOutline from "@iconify-icons/material-symbols/globe-outline"
import keyboardArrowDownOutline from "@iconify-icons/material-symbols/keyboard-arrow-down-outline"
import locationOnOutline from "@iconify-icons/material-symbols/location-on-outline"
import { Button } from "@inglorious/ui/button"
import { Icon } from "@inglorious/ui/icon"
import { Input } from "@inglorious/ui/input"
import { RadioGroup } from "@inglorious/ui/radio-group"
import { Rating } from "@inglorious/ui/rating"
import { Textarea } from "@inglorious/ui/textarea"
import { html, nothing } from "@inglorious/web"
import { when } from "@inglorious/web/directives/when"
import { getFieldError } from "@inglorious/web/form"

import { Badges } from "../../../common/badges/index.js"
import { ConfirmDialog } from "../../../common/confirm-dialog/index.js"
import { ErrorAlert } from "../../../common/error-alert/index.js"
import { isSettlementOpen, JobDeal } from "../../../common/job-deal/index.js"
import { LoadStatus } from "../../../common/load-status/index.js"
import { hasDeal } from "../../../common/pay.js"
import { telUrl, websiteLabel } from "../../../common/profile.js"
import { ProfileAvatar } from "../../../common/profile-avatar/index.js"
import { SafetyButton } from "../../../common/safety/index.js"
import { StatusChip } from "../../../common/status-chip/index.js"
import { DATETIME_LOCAL_LENGTH } from "../../../constants/index.js"
import { t } from "../../../i18n/index.js"
import {
  APPLICATIONS_ID,
  APPLICATIONS_TITLE_ID,
  isPast,
  isReviewDue,
} from "./helpers.js"
import styles from "./style.module.css"

const OUTCOMES = ["completed", "no_show", "cancelled"]

export const template = {
  // Where anyone else applies: how the shortlist stands, and reopening the job
  // once it has closed.
  renderApplicationsPanel({
    entity,
    job,
    onAskReopen,
    onReopenDeadline,
    onReopen,
    onCancelReopen,
  }) {
    const isAssigned = job.status === "assigned"
    const needsDeadline = isPast(job.application_deadline)
    return html`
      <h3 id=${APPLICATIONS_TITLE_ID} class=${styles.title}>
        ${t("received.title")}
      </h3>
      <p class=${styles.summary}>
        ${t("received.summary", {
          shortlisted: shortlistedCount(entity.items),
          received: entity.items.length,
        })}
      </p>
      ${when(
        isAssigned || job.status === "closed",
        () => html`
          ${Button.render({
            children: t("received.reopen"),
            color: "primary",
            shape: "pill",
            size: "md",
            isFullWidth: true,
            onClick: onAskReopen,
          })}
          ${ConfirmDialog.render({
            id: "reopen-confirm",
            isOpen: entity.confirming_reopen,
            message: isAssigned
              ? t("received.reopenAssigned")
              : t("received.reopenClosed"),
            children: when(
              needsDeadline,
              () => html`
                <div class=${styles.field}>
                  <span>${t("received.newDeadline")}</span>
                  ${Input.render({
                    id: "received-reopen-deadline",
                    inputType: "datetime-local",
                    value: entity.reopen_deadline,
                    isFullWidth: true,
                    error: t(getFieldError(entity, "reopen_deadline")),
                    onChange: onReopenDeadline,
                  })}
                </div>
              `,
            ),
            error: entity.saveStatus === "error" ? entity.error : null,
            confirmLabel: t("received.yesReopen"),
            busyLabel: t("received.reopening"),
            cancelLabel: isAssigned
              ? t("received.keepAssigned")
              : t("received.keepClosed"),
            tone: "primary",
            isBusy: entity.saveStatus === "loading",
            isDisabled:
              needsDeadline &&
              entity.reopen_deadline.length !== DATETIME_LOCAL_LENGTH,
            onConfirm: onReopen,
            onCancel: onCancelReopen,
          })}
        `,
      )}
    `
  },

  renderApplicationsList({ entity, job, ...callbacks }) {
    const { items, status, error } = entity
    const isMaxReached =
      job.max_applicants != null &&
      shortlistedCount(items) >= job.max_applicants

    return html`
      <section id=${APPLICATIONS_ID} class=${styles.list}>
        ${LoadStatus.render({
          isError: status === "error" && !items.length,
          error,
          isLoading: status === "loading" && !items.length,
          isEmpty: !items.length,
          emptyText:
            job.status === "open"
              ? t("received.none")
              : t("received.noneReceived"),
          content: () =>
            items.map((item) =>
              this.renderApplicant({
                ...callbacks,
                item,
                job,
                entity,
                isExpanded: entity.expanded_application_id === item.id,
                isMaxReached,
              }),
            ),
        })}
        ${ErrorAlert.render({
          error:
            (status === "error" || entity.saveStatus === "error") &&
            items.length
              ? error
              : null,
          className: styles.error,
        })}
      </section>
    `
  },

  renderApplicant({
    item,
    job,
    entity,
    isExpanded: expanded,
    isMaxReached: max_reached,
    onAssignAmount,
    onDealDraft,
    onDealPropose,
    onDealSettle,
    onReviewField,
    onReviewSubmit,
    onReport,
    onToggle,
    onSelect,
    onReject,
    onBackToPending,
    onAskAssign,
    onAssign,
    onCancelAssign,
  }) {
    const { seeking, job_date } = job
    const has_deal = hasDeal(seeking, job.pay)
    const job_assigned = job.status === "assigned"
    const status = entity.saveStatus
    const { error } = entity
    const review = {
      ...entity.review,
      status: entity.reviewStatus,
      error: entity.reviewError,
    }
    const applicant = item.applicant ?? {}
    return html`
      <article class=${styles.card}>
        <button
          class=${styles.rowButton}
          type="button"
          @click=${() => onToggle(item.id)}
          aria-expanded=${expanded}
        >
          ${ProfileAvatar.render({
            name: applicant.full_name,
            src: applicant.avatar_url,
            size: "lg",
            alt: "",
          })}
          <span class=${styles.name}
            >${applicant.full_name ?? t("common.deletedUser")}</span
          >
          ${StatusChip.render({ status: item.status })}
          <span
            class=${expanded ? `${styles.chevron} ${styles.chevronOpen}` : styles.chevron}
          >
            ${Icon.render({ icon: keyboardArrowDownOutline, size: "lg" })}
          </span>
        </button>
        ${when(
          expanded,
          () => html`
            <div class=${styles.expanded}>
              <div class=${styles.links}>
                ${when(
                  applicant.website,
                  () => html`
                    <a
                      class=${styles.metaLink}
                      href=${applicant.website}
                      target="_blank"
                      rel="noopener"
                    >
                      ${Icon.render({ icon: globeOutline, size: "lg" })}
                      <span class=${styles.linkText}
                        >${websiteLabel(applicant.website)}</span
                      >
                    </a>
                  `,
                )}
                ${when(
                  applicant.phone,
                  () => html`
                    <a class=${styles.metaLink} href=${telUrl(applicant.phone)}>
                      ${Icon.render({ icon: callOutline, size: "lg" })}
                      <span>${applicant.phone}</span>
                    </a>
                  `,
                )}
                ${when(
                  applicant.country,
                  () => html`
                    <span class=${styles.metaRow}>
                      ${Icon.render({ icon: locationOnOutline, size: "lg" })}
                      <span>${applicant.country}</span>
                    </span>
                  `,
                )}
              </div>
              ${this.renderReputation(item, onReport)}
              ${when(item.applicant_id, () =>
                SafetyButton.render({
                  onClick: () =>
                    onReport({
                      type: "user",
                      id: item.applicant_id,
                      block_user_id: item.applicant_id,
                    }),
                }),
              )}
              <p class=${styles.motivation}>${item.motivation}</p>
              ${when(item.status === "selected" && has_deal, () =>
                JobDeal.render({
                  role: "poster",
                  seeking,
                  agreement: item.job_agreements,
                  settlements: item.job_settlements,
                  isSettlementDue: isSettlementOpen({
                    agreement: item.job_agreements,
                    status: item.status,
                    job_date,
                    review: item.job_reviews,
                  }),
                  draft: entity.deal_draft,
                  isBusy: entity.dealStatus === "loading",
                  error: entity.dealError,
                  onDraft: onDealDraft,
                  onPropose: () => onDealPropose(item.id),
                  onSettle: (isSettled) => onDealSettle(item.id, isSettled),
                }),
              )}
              ${when(item.job_reviews, () =>
                this.renderGivenReview(item.job_reviews),
              )}
              ${when(isReviewDue(item, job_date), () =>
                this.renderReviewForm({
                  item,
                  review,
                  onReviewField,
                  onReviewSubmit,
                }),
              )}
              ${when(
                (item.status === "pending" || item.status === "rejected") &&
                  !job_assigned,
                () => html`
                  <div class=${styles.actions}>
                    ${Button.render({
                      children: t("received.shortlistAction"),
                      variant: "outline",
                      shape: "pill",
                      size: "md",
                      isDisabled: max_reached,
                      className: styles.softInfo,
                      onClick: () => onSelect(item.id),
                    })}
                    ${when(
                      item.status === "pending",
                      () => html`
                        ${Button.render({
                          children: t("received.reject"),
                          color: "error",
                          variant: "outline",
                          shape: "pill",
                          size: "md",
                          onClick: () => onReject(item.id),
                        })}
                      `,
                      () => html`
                        ${Button.render({
                          children: t("received.backToPending"),
                          variant: "outline",
                          shape: "pill",
                          size: "md",
                          onClick: () => onBackToPending(item.id),
                        })}
                      `,
                    )}
                  </div>
                `,
              )}
              ${when(
                item.status === "shortlisted" && !job_assigned,
                () => html`
                  <div class=${styles.actions}>
                    ${Button.render({
                      children: t("received.assign"),
                      color: "primary",
                      shape: "pill",
                      size: "md",
                      onClick: () => onAskAssign(item.id),
                    })}
                    ${Button.render({
                      children: t("received.removeFromShortlist"),
                      variant: "outline",
                      shape: "pill",
                      size: "md",
                      onClick: () => onBackToPending(item.id),
                    })}
                  </div>
                  ${ConfirmDialog.render({
                    id: `assign-confirm-${item.id}`,
                    isOpen: entity.confirming_assign === item.id,
                    message: t("received.assignConfirm"),
                    children: has_deal
                      ? Input.render({
                          id: `assign-amount-${item.id}`,
                          label: t(`deal.amountLabel.${seeking}`),
                          hint: t(`deal.amountHint.${seeking}`),
                          inputType: "number",
                          value: entity.assign_amount,
                          isFullWidth: true,
                          onChange: onAssignAmount,
                        })
                      : nothing,
                    error: status === "error" ? error : null,
                    confirmLabel: t("received.yesAssign"),
                    busyLabel: t("received.assigning"),
                    cancelLabel: t("received.keepShortlist"),
                    tone: "primary",
                    isBusy: status === "loading",
                    onConfirm: () => onAssign(item.id),
                    onCancel: onCancelAssign,
                  })}
                `,
              )}
            </div>
          `,
        )}
      </article>
    `
  },

  renderReputation({ stats, reviews }, onReport) {
    if (!stats) return nothing
    return html`
      <div class=${styles.reputation}>
        <span class=${styles.reputationSummary}>
          ${stats.tier ? t(`ranks.tier.${stats.tier}`) : t("ranks.noRank")} ·
          ${t("reputation.completedJobs", { count: stats.completed_count })}
          ${when(
            stats.review_count,
            () =>
              html`·
              ${t("reputation.rating", {
                rating: stats.average_rating,
                count: stats.review_count,
              })}`,
          )}
        </span>
        ${when(stats.badges.length, () =>
          Badges.render({ badges: stats.badges }),
        )}
        ${reviews.map(
          (written) => html`
            <blockquote class=${styles.quote}>
              ${Rating.render({
                value: written.rating,
                isReadOnly: true,
                size: "sm",
                ariaLabel: t("reputation.ratingLabel"),
              })}
              <p>${written.comment}</p>
              ${SafetyButton.render({
                label: t("safety.reportReview"),
                onClick: () =>
                  onReport({ type: "review", id: written.application_id }),
              })}
            </blockquote>
          `,
        )}
      </div>
    `
  },

  renderGivenReview(given) {
    return html`
      <div class=${styles.reviewForm}>
        <strong>${t(`reputation.outcome.${given.outcome}`)}</strong>
        ${when(given.rating, () =>
          Rating.render({
            value: given.rating,
            isReadOnly: true,
            ariaLabel: t("reputation.ratingLabel"),
          }),
        )}
        ${when(given.comment, () => html`<p>${given.comment}</p>`)}
      </div>
    `
  },

  renderReviewForm({ item, review, onReviewField, onReviewSubmit }) {
    const isCompleted = review.outcome === "completed"
    return html`
      <div class=${styles.reviewForm}>
        ${RadioGroup.render({
          id: `review-outcome-${item.id}`,
          label: t("reputation.howDidItGo"),
          value: review.outcome,
          options: OUTCOMES.map((value) => ({
            value,
            label: t(`reputation.outcome.${value}`),
          })),
          onChange: (value) => onReviewField("outcome", value),
        })}
        ${when(
          isCompleted,
          () => html`
            ${Rating.render({
              id: `review-rating-${item.id}`,
              value: review.rating,
              ariaLabel: t("reputation.ratingLabel"),
              onChange: (value) => onReviewField("rating", value),
            })}
            ${Textarea.render({
              id: `review-comment-${item.id}`,
              label: t("reputation.commentLabel"),
              value: review.comment,
              rows: 3,
              isFullWidth: true,
              onChange: (value) => onReviewField("comment", value),
            })}
          `,
        )}
        ${ErrorAlert.render({ error: review.error })}
        ${Button.render({
          children:
            review.status === "loading"
              ? t("common.saving")
              : t("reputation.submit"),
          color: "primary",
          shape: "pill",
          size: "md",
          isDisabled: review.status === "loading",
          onClick: () => onReviewSubmit(item.id),
        })}
      </div>
    `
  },
}

function shortlistedCount(items) {
  return items.filter((item) => item.status === "shortlisted").length
}
