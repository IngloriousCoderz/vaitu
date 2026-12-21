import { Form } from "@inglorious/web/form"
import { pageRouteChange } from "@inglorious/web/router"

import { stopTick } from "../../api/ticker.js"
import { isProfileComplete } from "../../common/profile.js"
import { signedInId } from "../../common/session/index.js"
import { jobShareHandler } from "../../common/share/index.js"
import { paths } from "../../routes.js"
import { signInTarget } from "../../store/guards.js"
import * as handlers from "./handlers.js"
import { template } from "./template.js"

const { apply, load, ...syncHandlers } = handlers

export const JobDetail = {
  ...Form,
  ...syncHandlers,
  ...apply,
  ...load,
  ...template,

  create(entity) {
    entity.initialValues = {
      full_name: "",
      website: "",
      phone: "",
      motivation: "",
    }
    Form.create(entity)
    reset(entity, null)
  },

  applySubmit(entity, _, api) {
    Form.validate(entity, { validate: validateApply })
    if (!entity.isValid) return
    entity.applyError = null
    api.notify(`#${entity.id}:applicationSubmit`)
  },

  routeChange: pageRouteChange({
    select: (payload) => payload.params.jobId,
    open,
    close,
  }),

  // A visitor with no account has nowhere to go back to: every other page
  // asks them to sign in.
  renderHeader(entity, api) {
    const userId = signedInId(api)
    return {
      title: entity.job?.title ?? "",
      back: !userId
        ? undefined
        : entity.job?.posterId === userId
          ? paths.myJobs
          : paths.jobs,
      actions: this.renderHeaderActions({
        onShare: jobShareHandler(entity.job, api),
        onReport: reportHandler(entity, api),
      }),
    }
  },

  render(entity, api) {
    const id = entity.id
    const userId = signedInId(api)
    const isOwn = Boolean(userId) && entity.job?.posterId === userId
    const applications = api.getEntity("applicationsReceived")
    const section = api.getType(applications.type)
    return this.renderJobDetail(
      {
        entity,
        isSignedIn: Boolean(userId),
        onSignIn: () =>
          api.notify(
            "#router:navigate",
            signInTarget(paths.job(entity.job_id)),
          ),
        profileComplete: isProfileComplete(api.getEntity("profile").profile),
        onOpenJobs: () => api.notify("#router:navigate", paths.jobs),
        onField: ({ field, value }) =>
          api.notify(`#${id}:fieldSet`, { field, value }),
        onSubmit: () => api.notify(`#${id}:applySubmit`),
        onCompleteProfile: () => api.notify("#router:navigate", paths.profile),
        onPhotoOpen: (index) => api.notify(`#${id}:photoOpen`, index),
        onPhotoClose: () => api.notify(`#${id}:photoClose`),
        onPhotoStep: (delta) => api.notify(`#${id}:photoStep`, delta),
        applications: isOwn && {
          panel: section.renderPanel(applications, api),
          list: section.renderList(applications, api),
        },
      },
      api,
    )
  },
}

// Someone else's job, for a signed-in user: reporting needs an account.
function reportHandler(entity, api) {
  const { job } = entity
  const userId = signedInId(api)
  if (!userId || !job || job.posterId === userId) return undefined
  return () =>
    api.notify("#safety:safetyOpen", {
      type: "job",
      id: job.id,
      block_user_id: job.posterId,
    })
}

function validateApply(values) {
  const errors = {}
  if (!(values.motivation ?? "").trim()) {
    errors.motivation = "validation.motivationRequired"
  }
  return errors
}

// The applications open again once the job loads, if it is the user's own.
function open(entity, job_id, api) {
  reset(entity, job_id)
  api.notify("#applicationsReceived:close")
  const profile = api.getEntity("profile").profile
  entity.values.full_name = profile?.full_name ?? ""
  entity.values.website = profile?.website ?? ""
  entity.values.phone = profile?.phone ?? ""
  api.notify(`#${entity.id}:load`, job_id)
}

function close(entity, api) {
  reset(entity, null)
  api.notify("#applicationsReceived:close")
}

function reset(entity, job_id) {
  stopTick("clock")
  entity.job_id = job_id
  entity.job = null
  entity.posterName = null
  entity.posterStats = null
  entity.status = "idle"
  entity.error = null
  entity.isSubmitted = false
  entity.applyStatus = "idle"
  entity.applyError = null
  entity.photoIndex = 0
  entity.isPhotoPreviewOpen = false
  Form.reset(entity)
}
