import { Form, getFieldError } from "@inglorious/web/form"
import { pageRouteChange } from "@inglorious/web/router"

import {
  DEFAULT_MAX_APPLICANTS,
  DEFAULT_SEEKING,
  NO_TIME_RECORDED,
} from "../../constants/index.js"
import { t } from "../../i18n/index.js"
import { paths } from "../../routes.js"
import { validateJob } from "../../validation/jobs.js"
import { settingById } from "../job-list/job-settings.js"
import * as handlers from "./handlers.js"
import {
  clearJobImages,
  clearPendingAudio,
  releaseRecorder,
} from "./handlers.js"
import { payFromForm, payToForm } from "./helpers.js"
import { template } from "./template.js"

const {
  save,
  editLoad,
  audioRecord,
  audioProcess,
  audioParse,
  coverCropConfirm,
  coverCropEdit,
  ...syncHandlers
} = handlers

export const JobCreate = {
  ...Form,
  ...syncHandlers,
  ...save,
  ...editLoad,
  ...audioRecord,
  ...audioProcess,
  ...audioParse,
  ...coverCropConfirm,
  ...coverCropEdit,
  ...template,

  create(entity) {
    entity.editing_job_id ??= null
    entity.initialValues = {
      setting: "wedding",
      profession: "photographer",
      seeking: DEFAULT_SEEKING,
      title: "",
      location: "",
      city: "",
      address: null,
      country: "",
      region: "",
      job_date: "",
      application_deadline: "",
      max_applicants: DEFAULT_MAX_APPLICANTS,
      details: {},
      description: "",
      ...payToForm(null),
    }
    Form.create(entity)
    entity.picked_place ??= null
    entity.cover_url ??= null
    entity.gallery_urls ??= []
    entity.loaded_image_urls ??= []
    entity.pending_cover ??= null
    entity.pending_gallery ??= []
    entity.image_error ??= null
    entity.isCropOpen ??= false
    entity.cropPreviewUrl ??= null
    entity.cropStatus ??= "idle"
    entity.coverEditStatus ??= "idle"
    entity.cropError ??= null
    entity.audio_preview_url ??= null
    entity.is_recording ??= false
    entity.is_audio_open ??= false
    entity.transcribeStatus ??= "idle"
    entity.parseStatus ??= "idle"
    entity.is_voice_wait_dismissed ??= false
    entity.audio_elapsed ??= NO_TIME_RECORDED
    entity.audio_transcript ??= null
    entity.voice_description ??= null
    entity.audio_error ??= null
    entity.status ??= "idle"
    entity.saveStatus ??= "idle"
    entity.error ??= null
  },

  saveSubmit(entity, _, api) {
    Form.validate(entity, {
      validate: (values) =>
        validateJob({
          ...values,
          max_applicants: Number(values.max_applicants),
          title: jobTitle(values),
          pay: payFromForm(values),
        }),
    })
    syncComboboxErrors(entity, api)
    if (!entity.isValid) return
    const values = entity.values
    // Copied while `values` is still a live draft: the save reads it after the
    // batch, when the draft is revoked.
    const details = JSON.parse(JSON.stringify(values.details ?? {}))
    const address = values.address
      ? JSON.parse(JSON.stringify(values.address))
      : null
    const title = jobTitle(values)
    entity.error = null
    api.notify(`#${entity.id}:save`, {
      editing_job_id: entity.editing_job_id,
      setting: values.setting,
      profession: values.profession,
      seeking: values.seeking,
      title,
      location: values.location,
      city: values.city,
      address,
      country: values.country,
      region: values.region,
      job_date: values.job_date,
      application_deadline: values.application_deadline,
      max_applicants: Number(values.max_applicants),
      description: values.description,
      pay: payFromForm(values),
      cover_url: entity.cover_url,
      gallery_urls: [...(entity.gallery_urls ?? [])],
      loaded_image_urls: [...(entity.loaded_image_urls ?? [])],
      pending_cover: entity.pending_cover
        ? { id: entity.pending_cover.id }
        : null,
      pending_gallery: (entity.pending_gallery ?? []).map((item) => ({
        id: item.id,
      })),
      details,
    })
  },

  routeChange: pageRouteChange({
    select: (payload) => ({
      job_id: payload.params.jobId,
    }),
    open,
    close,
  }),

  renderHeader(entity, api) {
    const id = entity.id
    return {
      title: entity.editing_job_id
        ? t("create.editTitle")
        : t("create.newTitle"),
      back: entity.editing_job_id ? paths.myJobs : paths.jobs,
      actions: this.renderHeaderActions({
        entity,
        onRecordStop: () => api.notify(`#${id}:audioRecordStop`),
        onOpenAudio: () => api.notify(`#${id}:audioOpen`),
      }),
    }
  },

  render(entity, api) {
    const id = entity.id
    return this.renderJobCreate(
      {
        entity,
        onField: ({ field, value }) =>
          api.notify(
            `#${id}:${field === "job_date" ? "jobDateSet" : "fieldSet"}`,
            {
              field,
              value,
            },
          ),
        onDetailField: ({ field, value }) =>
          api.notify(`#${id}:detailFieldSet`, { field, value }),
        onDetailToggle: ({ field, value }) =>
          api.notify(`#${id}:detailToggle`, { field, value }),
        onRecordStart: () => api.notify(`#${id}:audioRecord`),
        onRecordStop: () => api.notify(`#${id}:audioRecordStop`),
        onCancelAudio: () => api.notify(`#${id}:audioCancel`),
        onVoiceWaitDismiss: () => api.notify(`#${id}:voiceWaitDismiss`),
        onRemoveAudio: () => api.notify(`#${id}:audioRemove`),
        onImagesAdd: (payload) => api.notify(`#${id}:imagesAdd`, payload),
        onImageRemove: (photo) => api.notify(`#${id}:imagesRemove`, photo),
        onCoverSelect: (file) => api.notify(`#${id}:coverCropOpen`, { file }),
        onCoverEdit: () =>
          api.notify(`#${id}:coverCropEdit`, {
            id: entity.pending_cover?.id ?? null,
            url: entity.cover_url ?? null,
            rect: entity.pending_cover?.rect ?? null,
          }),
        onCropCancel: () => api.notify(`#${id}:coverCropCancel`),
        onCropConfirm: (rect) =>
          api.notify(`#${id}:coverCropConfirm`, { rect }),
        onSave: () => api.notify(`#${id}:saveSubmit`),
      },
      api,
    )
  },
}

function syncComboboxErrors(entity, api) {
  api.notify("#placeCreate:errorSet", getFieldError(entity, "location"))
  api.notify("#countryCreate:errorSet", getFieldError(entity, "country"))
  api.notify("#regionCreate:errorSet", getFieldError(entity, "region"))
}

function jobTitle(values) {
  const title_from = settingById(values.setting).title_from
  if (title_from.input) return values.title
  const details = values.details ?? {}
  return title_from.fields
    .map((field) => (details[field] ?? "").trim())
    .join(title_from.join)
}

function open(entity, { job_id } = {}, api) {
  entity.status = "idle"
  entity.error = null
  entity.editing_job_id = job_id ?? null
  Form.reset(entity)
  entity.audio_preview_url = null
  entity.is_recording = false
  entity.is_audio_open = false
  entity.transcribeStatus = "idle"
  entity.parseStatus = "idle"
  entity.is_voice_wait_dismissed = false
  entity.audio_elapsed = NO_TIME_RECORDED
  entity.audio_transcript = null
  entity.audio_error = null
  clearJobImages(entity)
  releaseRecorder()
  clearPendingAudio()
  entity.picked_place = null
  api.notify("#placeCreate:valueSet", "")
  api.notify("#countryCreate:valueSet", "")
  api.notify("#regionCreate:valueSet", "")
  if (!job_id) handlers.jobTypeOptionsSync(entity, null, api)
  if (job_id) api.notify(`#${entity.id}:editLoad`, job_id)
}

function close(entity) {
  entity.status = "idle"
  entity.error = null
  entity.is_audio_open = false
  clearJobImages(entity)
  releaseRecorder()
  clearPendingAudio()
}
