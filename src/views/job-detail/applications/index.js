import { Form } from "@inglorious/web/form"

import { paths } from "../../../routes.js"
import * as handlers from "./handlers.js"
import { clearReopenError } from "./handlers.js"
import { emptyReview } from "./helpers.js"
import { template } from "./template.js"

const {
  load,
  statusSet,
  jobReview,
  dealPropose,
  dealSettle,
  winnerAssign,
  jobReopen,
  ...syncHandlers
} = handlers

/**
 * The applications a poster received, on their own job's page: the job page
 * opens it once it knows the job is theirs, and renders its panel and list.
 */
export const ApplicationsReceived = {
  ...Form,
  ...syncHandlers,
  ...load,
  ...statusSet,
  ...jobReview,
  ...dealPropose,
  ...dealSettle,
  ...winnerAssign,
  ...jobReopen,
  ...template,

  create(entity) {
    entity.initialValues = { reopen_deadline: "" }
    Form.create(entity)
    reset(entity, null)
    entity.status ??= "idle"
    entity.saveStatus ??= "idle"
    entity.dealStatus ??= "idle"
    entity.reviewStatus ??= "idle"
  },

  // Opening the same job again, as when it reloads, keeps what is open. Its
  // applications path, where the poster's notifications lead, scrolls to them.
  open(entity, job_id, api) {
    if (entity.job_id !== job_id) {
      reset(entity, job_id)
      const { path } = api.getEntity("router")
      entity.isScrollDue = path === paths.jobApplications(job_id)
    }
    api.notify(`#${entity.id}:load`, job_id)
  },

  close(entity) {
    reset(entity, null)
    entity.status = "idle"
    entity.saveStatus = "idle"
  },

  renderPanel(entity, api) {
    return this.renderApplicationsPanel(props(entity, api))
  },

  renderList(entity, api) {
    return this.renderApplicationsList(props(entity, api))
  },
}

function reset(entity, job_id) {
  entity.job_id = job_id
  entity.isScrollDue = false
  entity.items = []
  entity.expanded_application_id = null
  entity.confirming_assign = null
  entity.confirming_reopen = false
  entity.reopen_deadline = ""
  entity.review = emptyReview()
  entity.reviewError = null
  entity.assign_amount = ""
  entity.deal_draft = ""
  entity.dealError = null
  entity.error = null
  clearReopenError(entity)
}

function props(entity, api) {
  const id = entity.id
  const setStatus = (application_id, status) =>
    api.notify(`#${id}:statusSet`, { application_id, status })
  return {
    entity,
    job: api.getEntity("jobDetail").job,
    onToggle: (application_id) =>
      api.notify(`#${id}:expandToggle`, application_id),
    onSelect: (application_id) => setStatus(application_id, "shortlisted"),
    onReject: (application_id) => setStatus(application_id, "rejected"),
    onBackToPending: (application_id) => setStatus(application_id, "pending"),
    onAskAssign: (application_id) =>
      api.notify(`#${id}:assignAsk`, application_id),
    onAssign: (application_id) =>
      api.notify(`#${id}:winnerAssign`, {
        job_id: entity.job_id,
        application_id,
        amount: entity.assign_amount,
      }),
    onCancelAssign: () => api.notify(`#${id}:assignCancel`),
    onAssignAmount: (value) => api.notify(`#${id}:assignAmountSet`, value),
    onDealDraft: (value) => api.notify(`#${id}:dealDraftSet`, value),
    onDealPropose: (application_id) =>
      api.notify(`#${id}:dealPropose`, {
        application_id,
        amount: entity.deal_draft,
      }),
    onDealSettle: (application_id, isSettled) =>
      api.notify(`#${id}:dealSettle`, { application_id, isSettled }),
    onReport: (target) => api.notify("#safety:safetyOpen", target),
    onReviewField: (field, value) =>
      api.notify(`#${id}:reviewFieldSet`, { field, value }),
    onReviewSubmit: (application_id) =>
      api.notify(`#${id}:reviewSubmit`, application_id),
    onAskReopen: () => api.notify(`#${id}:reopenAsk`),
    onReopenDeadline: (value) => api.notify(`#${id}:reopenDeadlineSet`, value),
    onReopen: () => api.notify(`#${id}:reopenSubmit`),
    onCancelReopen: () => api.notify(`#${id}:reopenCancel`),
  }
}
