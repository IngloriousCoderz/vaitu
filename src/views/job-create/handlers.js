import { handleAsync, handleRequest } from "@inglorious/store/async"
import { cropImage } from "@inglorious/ui/image-cropper"
import { Form, getFieldValue } from "@inglorious/web/form"
import fixWebmDuration from "fix-webm-duration"

import { errorKey } from "../../api/errors.js"
import {
  deleteJobImage,
  imageExtension,
  imageRefFromUrl,
  JOB_IMAGES_BUCKET,
  uploadJobImage,
} from "../../api/images.js"
import {
  createJob,
  fetchJobForEdit,
  parseJob,
  transcribeAudio,
  updateJob,
} from "../../api/jobs.js"
import { startTick, stopTick } from "../../api/ticker.js"
import { createImageFile } from "../../common/image.js"
import {
  APPLICATION_DEADLINE_LEAD_DAYS,
  AUDIO_BITS_PER_SECOND,
  AUDIO_MAX_SECONDS,
  COVER_IMAGES,
  COVER_INDEX,
  COVER_OUTPUT_HEIGHT,
  COVER_OUTPUT_WIDTH,
  DATE_ISO_LENGTH,
  DATETIME_LOCAL_LENGTH,
  DEADLINE_END_OF_DAY,
  DEFAULT_MAX_APPLICANTS,
  DEFAULT_SEEKING,
  FIRST_INDEX,
  GALLERY_OUTPUT_SIZE,
  IMAGE_JPEG_TYPE,
  MAX_JOB_IMAGES,
  MIN_AUDIO_BYTES,
  MONTH_INDEX_OFFSET,
  NO_TIME_RECORDED,
  ONE_SECOND,
  PAD_LENGTH,
} from "../../constants/index.js"
import {
  currencyAfterCountryChange,
  DEFAULT_CURRENCY,
} from "../../data/currencies.js"
import {
  DEFAULT_SETTING,
  jobTypeById,
  jobTypeId,
  jobTypesFor,
  offeredSettings,
  professionOption,
  settingOption,
} from "../../data/job-taxonomy.js"
import {
  regionAfterCountryChange,
  regionForCountry,
} from "../../data/regions/resolve.js"
import { paths } from "../../routes.js"
import { randomId } from "../../text/index.js"
import { detailsFor, settingById } from "../job-list/job-settings.js"
import { localToday } from "../job-list/query.js"
import { COVER_CROPPER } from "./cover-cropper.js"
import { droppedImageUrls, mergeParsedDetails, payToForm } from "./helpers.js"
import { placeFields, publicLocation } from "./place.js"

const NO_ROOM = 0
const PAY_FIELDS = ["pay_kind", "pay_min", "pay_max", "pay_currency"]
const FEE_FIELDS = ["fee_kind", "fee_amount"]
// WebKit records WebM but cannot play it back from a blob, so Apple devices
// record MP4. Elsewhere WebM keeps the duration fix below.
const RECORDING_TYPES = ["audio/webm", "audio/mp4"]
const WEBKIT_RECORDING_TYPES = ["audio/mp4", "audio/webm"]
const TEXT_START = 0
const SHOWN_VOICE_ERRORS = [
  "errors.voiceLimit",
  "errors.voicePaused",
  "errors.noAudio",
]

// Module scope, not the entity: the recorder is not serializable.
let mediaRecorder = null
let mediaStream = null
let audioChunks = []
let pendingBlob = null
let previewUrl = null
let recordStartedAt = null

/** @type {Map<string, { file: File | null, sourceFile: File | null }>} */
const pendingImageFiles = new Map()
/** @type {File | null} */
let cropSessionFile = null

export function releaseRecorder() {
  stopTick("audio")
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    mediaRecorder.onstop = null
    mediaRecorder.stop()
  }
  mediaRecorder = null
  if (mediaStream) {
    for (const track of mediaStream.getTracks()) track.stop()
    mediaStream = null
  }
  audioChunks = []
}

export function clearPendingAudio() {
  pendingBlob = null
  if (previewUrl) {
    URL.revokeObjectURL(previewUrl)
    previewUrl = null
  }
}

export function fieldSet(entity, { field, value }, api) {
  if (field === "country") {
    const previous = getFieldValue(entity, "country", "")
    const region = regionAfterCountryChange(
      previous,
      value,
      getFieldValue(entity, "region", ""),
    )
    Form.fieldChange(entity, { path: "country", value })
    Form.fieldChange(entity, { path: "region", value: region })
    Form.fieldChange(entity, {
      path: "pay_currency",
      value: currencyAfterCountryChange(
        previous,
        value,
        getFieldValue(entity, "pay_currency", DEFAULT_CURRENCY),
      ),
    })
    api?.notify("#regionCreate:valueSet", region)
    api?.notify("#countryCreate:errorSet", null)
    api?.notify("#regionCreate:errorSet", null)
  } else {
    Form.fieldChange(entity, { path: field, value })
    if (field === "region") api?.notify("#regionCreate:errorSet", null)
  }
  entity.error = null
}

/**
 * A place from the search fills where the job is, its exact address apart.
 * One typed in is only a location, with country and region left to pick.
 * Clearing the search clears it all but country and region.
 */
export function placeSelect(entity, { options: [place] = [] } = {}, api) {
  entity.picked_place = null
  entity.error = null
  api.notify("#placeCreate:errorSet", null)
  if (!place) {
    setPlace(entity, { location: "", city: "", address: null })
    return
  }
  if (place.isCreated) {
    setPlace(entity, {
      location: String(place.value).trim(),
      city: "",
      address: null,
    })
    return
  }
  const setting = getFieldValue(entity, "setting", DEFAULT_SETTING)
  const { country, region, ...fields } = placeFields(place, setting)
  entity.picked_place = { name: place.name ?? null, city: place.city ?? null }
  setPlace(entity, fields)
  if (country) {
    fieldSet(entity, { field: "country", value: country }, api)
    api.notify("#countryCreate:valueSet", country)
  }
  const kept = regionForCountry(getFieldValue(entity, "country", ""), region)
  if (kept) {
    Form.fieldChange(entity, { path: "region", value: kept })
    api.notify("#regionCreate:valueSet", kept)
    api.notify("#regionCreate:errorSet", null)
  }
}

export function jobDateSet(entity, { value }) {
  Form.fieldChange(entity, { path: "job_date", value })
  entity.error = null
  autofillDeadline(entity)
}

export function detailFieldSet(entity, { field, value }) {
  Form.fieldChange(entity, { path: `details.${field}`, value })
  entity.error = null
}

export function detailToggle(entity, { field, value }) {
  const picked = getFieldValue(entity, `details.${field}`, [])
  const next = picked.includes(value)
    ? picked.filter((item) => item !== value)
    : [...picked, value]
  Form.fieldChange(entity, {
    path: `details.${field}`,
    value: next.length ? next : undefined,
  })
  entity.error = null
}

export function jobTypeSelect(entity, { value }, api) {
  const { setting, profession } = jobTypeById(value)
  const isSameSetting = getFieldValue(entity, "setting", "") === setting
  Form.fieldChange(entity, { path: "setting", value: setting })
  Form.fieldChange(entity, { path: "profession", value: profession })
  // A home shows only its town: what the place shows follows the setting.
  if (entity.picked_place) {
    Form.fieldChange(entity, {
      path: "location",
      value: publicLocation(entity.picked_place, setting),
    })
  }
  entity.error = null
  if (isSameSetting) {
    const kept = detailsFor({ setting, profession }).map((detail) => detail.id)
    for (const { detail } of settingById(setting).details) {
      if (kept.includes(detail.id)) continue
      Form.fieldChange(entity, {
        path: `details.${detail.id}`,
        value: undefined,
      })
    }
    return
  }
  Form.fieldChange(entity, { path: "details", value: {} })
  entity.errors = {}
  entity.isValid = true
  api.notify("#placeCreate:errorSet", null)
  api.notify("#countryCreate:errorSet", null)
  api.notify("#regionCreate:errorSet", null)
}

// A new job in a setting keeps its profession when the setting has it.
export function settingSelect(entity, { value }, api) {
  const profession = getFieldValue(entity, "profession", "")
  const options = settingJobTypes(api, value)
  const kept = options.find((option) => option.profession === profession)
  const [first] = options
  jobTypeSelect(entity, { value: (kept ?? first).id }, api)
  jobTypeOptionsSync(entity, null, api)
}

// New jobs start on the poster's first profession in the setting. An edit
// keeps its own, even if the poster has since changed profession.
export function jobTypeOptionsSync(entity, _, api) {
  const setting = getFieldValue(entity, "setting", "") || DEFAULT_SETTING
  const options = settingJobTypes(api, setting)
  const current = jobTypeId(setting, getFieldValue(entity, "profession", ""))
  const isSettingOffered = offeredSettings.some(({ id }) => id === setting)
  api.notify("#settingCreate:optionsSet", [
    ...(isSettingOffered ? [] : [settingOption(setting)]),
    ...offeredSettings.map(({ id }) => settingOption(id)),
  ])
  api.notify("#settingCreate:valueSet", setting)
  const isOffered = options.some((option) => option.id === current)
  if (entity.editing_job_id) {
    const own = jobTypeById(current)
    api.notify(
      "#jobTypeCreate:optionsSet",
      isOffered || !own ? options : [professionOption(own), ...options],
    )
    api.notify("#jobTypeCreate:valueSet", current)
    return
  }
  api.notify("#jobTypeCreate:optionsSet", options)
  if (isOffered) {
    api.notify("#jobTypeCreate:valueSet", current)
    return
  }
  const [first] = options
  jobTypeSelect(entity, { value: first.id }, api)
  api.notify("#jobTypeCreate:valueSet", first.id)
}

export const audioRecord = handleAsync("audioRecord", {
  start(entity) {
    entity.audio_error = null
  },
  async run() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        "Microphone needs localhost or HTTPS — unavailable over LAN IP",
      )
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const preferred = navigator.vendor?.startsWith("Apple")
      ? WEBKIT_RECORDING_TYPES
      : RECORDING_TYPES
    const mimeType =
      preferred.find((type) => MediaRecorder.isTypeSupported(type)) ?? ""
    mediaStream = stream
    audioChunks = []
    mediaRecorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      audioBitsPerSecond: AUDIO_BITS_PER_SECOND,
    })
    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size) audioChunks.push(e.data)
    }
    mediaRecorder.start()
    recordStartedAt = Date.now()
    return true
  },
  success(entity, _, api) {
    entity.is_recording = true
    entity.audio_elapsed = NO_TIME_RECORDED
    const id = entity.id
    startTick("audio", () => api.notify(`#${id}:audioTick`))
  },
  error(entity, err) {
    releaseRecorder()
    entity.is_recording = false
    entity.audio_error = err?.message ?? "errors.micUnavailable"
  },
})

export function audioTick(entity, _, api) {
  if (!entity.is_recording) return
  entity.audio_elapsed = (entity.audio_elapsed ?? NO_TIME_RECORDED) + ONE_SECOND
  if (entity.audio_elapsed >= AUDIO_MAX_SECONDS) {
    api.notify(`#${entity.id}:audioRecordStop`)
  }
}

export function audioRecordStop(entity, _, api) {
  stopTick("audio")
  if (!mediaRecorder || mediaRecorder.state === "inactive") return
  const id = entity.id
  entity.is_recording = false
  mediaRecorder.onstop = async () => {
    const type = mediaRecorder.mimeType || "audio/webm"
    const durationMs =
      recordStartedAt == null ? null : Date.now() - recordStartedAt
    recordStartedAt = null
    let blob = new Blob(audioChunks, { type })
    audioChunks = []
    if (blob.type.includes("webm") && durationMs != null) {
      try {
        blob = await fixWebmDuration(blob, durationMs, { logger: false })
      } catch {
        // Keep the raw blob: transcription still works, only duration suffers.
      }
    }
    pendingBlob = blob
    if (mediaStream) {
      for (const track of mediaStream.getTracks()) track.stop()
      mediaStream = null
    }
    mediaRecorder = null
    if (!pendingBlob || pendingBlob.size < MIN_AUDIO_BYTES) {
      pendingBlob = null
      api.notify(`#${id}:audioEmpty`)
      return
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    previewUrl = URL.createObjectURL(pendingBlob)
    api.notify(`#${id}:audioClipReady`, { url: previewUrl })
  }
  mediaRecorder.stop()
}

export function audioEmpty(entity) {
  entity.audio_preview_url = null
  entity.audio_transcript = null
  entity.audio_error = "errors.emptyRecording"
}

export function audioOpen(entity) {
  entity.is_audio_open = true
  entity.audio_error = null
}

export function audioCancel(entity) {
  releaseRecorder()
  entity.is_recording = false
  entity.is_audio_open = false
  entity.audio_error = null
}

// The results that arrive later are ignored: the user may be typing by then.
export function voiceWaitDismiss(entity) {
  entity.is_voice_wait_dismissed = true
}

export function audioClipReady(entity, { url }, api) {
  entity.audio_preview_url = url
  entity.audio_transcript = null
  entity.audio_error = null
  api.notify(`#${entity.id}:audioProcess`)
}

export const audioProcess = handleRequest(
  "audioProcess",
  {
    start(entity) {
      entity.is_voice_wait_dismissed = false
    },
    run() {
      if (!pendingBlob) throw new Error("errors.noAudio")
      return transcribeAudio(pendingBlob)
    },
    success(entity, transcript, api) {
      entity.audio_transcript = transcript || null
      if (transcript && !entity.is_voice_wait_dismissed) {
        const job_type = jobTypeId(
          getFieldValue(entity, "setting", ""),
          getFieldValue(entity, "profession", ""),
        )
        const mine = api.getEntity("jobList")?.professions ?? []
        api.notify(`#${entity.id}:audioParse`, {
          text: transcript,
          form: {
            job_type,
            // An edit can be on a job type the poster no longer offers.
            job_types: [
              job_type,
              ...jobTypesFor([...mine]).map((jobType) => jobType.id),
            ],
          },
        })
      }
    },
    error(entity) {
      entity.audio_transcript = null
    },
  },
  {
    status: "transcribeStatus",
    error: "audio_error",
    toError: (error) => voiceError(error, "errors.transcriptionFailed"),
  },
)

export const audioParse = handleRequest(
  "audioParse",
  {
    run({ text, form }) {
      return parseJob(text, { ...form, today: localToday() })
    },
    success(entity, fields, api) {
      if (entity.is_voice_wait_dismissed) return
      if (!fields || typeof fields !== "object") return
      if (fields.job_type && jobTypeById(fields.job_type)) {
        jobTypeSelect(entity, { value: fields.job_type }, api)
        jobTypeOptionsSync(entity, null, api)
      }
      const setting = settingById(getFieldValue(entity, "setting", ""))
      const details = mergeParsedDetails(
        {
          createFields: setting.createFields,
          details: detailsFor({
            setting: setting.id,
            profession: getFieldValue(entity, "profession", ""),
          }),
        },
        getFieldValue(entity, "details", {}),
        fields.details,
      )
      if (setting.title_from.input && fields.title) {
        Form.fieldChange(entity, { path: "title", value: fields.title })
      }
      if (typeof fields.description === "string" && fields.description) {
        Form.fieldChange(entity, {
          path: "description",
          value: withVoiceDescription(
            getFieldValue(entity, "description", ""),
            entity.voice_description,
            fields.description,
          ),
        })
        entity.voice_description = fields.description
      }
      Form.fieldChange(entity, { path: "details", value: details })
      const currency = getFieldValue(entity, "pay_currency", DEFAULT_CURRENCY)
      if (fields.seeking) {
        Form.fieldChange(entity, { path: "seeking", value: fields.seeking })
      }
      if (fields.pay) {
        const pay = { ...fields.pay, currency: fields.pay.currency ?? currency }
        const values = payToForm(pay)
        for (const path of PAY_FIELDS) {
          Form.fieldChange(entity, { path, value: values[path] })
        }
      }
      if (fields.fee) {
        const fee = payToForm({
          fee_kind: fields.fee.kind,
          fee_amount: fields.fee.amount,
        })
        for (const path of FEE_FIELDS) {
          Form.fieldChange(entity, { path, value: fee[path] })
        }
      }
      const previousCountry = getFieldValue(entity, "country", "")
      if (typeof fields.location === "string" && fields.location.trim()) {
        entity.picked_place = null
        setPlace(entity, {
          location: fields.location.trim(),
          city: "",
          address: null,
        })
        api.notify("#placeCreate:valueSet", fields.location.trim())
      }
      if (typeof fields.country === "string" && fields.country.trim()) {
        Form.fieldChange(entity, {
          path: "country",
          value: fields.country.trim(),
        })
      }
      if (typeof fields.region === "string" && fields.region.trim()) {
        Form.fieldChange(entity, {
          path: "region",
          value: fields.region.trim(),
        })
      }
      const country = getFieldValue(entity, "country", "")
      const region = regionAfterCountryChange(
        previousCountry,
        country,
        getFieldValue(entity, "region", ""),
      )
      Form.fieldChange(entity, { path: "region", value: region })
      if (!fields.pay?.currency) {
        Form.fieldChange(entity, {
          path: "pay_currency",
          value: currencyAfterCountryChange(previousCountry, country, currency),
        })
      }
      api.notify("#countryCreate:valueSet", country)
      api.notify("#regionCreate:valueSet", region)
      if (
        typeof fields.job_date === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(fields.job_date)
      ) {
        Form.fieldChange(entity, {
          path: "job_date",
          value: fields.job_date,
        })
        autofillDeadline(entity)
      }
      if (Number.isInteger(fields.max_applicants)) {
        Form.fieldChange(entity, {
          path: "max_applicants",
          value: fields.max_applicants,
        })
      }
      if (
        typeof fields.application_deadline === "string" &&
        fields.application_deadline.length === DATETIME_LOCAL_LENGTH
      ) {
        Form.fieldChange(entity, {
          path: "application_deadline",
          value: fields.application_deadline,
        })
      }
    },
    // Nobody is waiting for it any more: no error to show.
    error(entity) {
      if (entity.is_voice_wait_dismissed) entity.audio_error = null
    },
  },
  {
    status: "parseStatus",
    error: "audio_error",
    toError: (error) => voiceError(error, "errors.parseFailed"),
  },
)

export function clearJobImages(entity) {
  closeCrop(entity)
  revokePreview(entity.pending_cover)
  for (const item of entity.pending_gallery ?? []) revokePreview(item)
  entity.cover_url = null
  entity.gallery_urls = []
  entity.pending_cover = null
  entity.pending_gallery = []
  entity.loaded_image_urls = []
  entity.image_error = null
}

export function imagesAdd(entity, { files } = {}) {
  const incoming = [...(files ?? [])]
  entity.image_error = null
  const galleryMax = MAX_JOB_IMAGES - COVER_IMAGES
  const pending = [...(entity.pending_gallery ?? [])]
  const saved = entity.gallery_urls ?? []
  let room = galleryMax - saved.length - pending.length
  if (room <= NO_ROOM) {
    entity.image_error = {
      key: "errors.imageLimit",
      values: { count: galleryMax },
    }
    return
  }
  for (const file of incoming) {
    if (room <= NO_ROOM) {
      entity.image_error = {
        key: "errors.imageLimit",
        values: { count: galleryMax },
      }
      break
    }
    const next = readImageFile(entity, file)
    if (!next) continue
    pending.push(next)
    room--
  }
  entity.pending_gallery = pending
}

export function imagesRemove(entity, { id, url, slot } = {}) {
  entity.image_error = null
  if (slot === "cover" || (id && entity.pending_cover?.id === id)) {
    if (id && entity.pending_cover?.id === id) {
      revokePreview(entity.pending_cover)
      entity.pending_cover = null
      return
    }
    if (url && url === entity.cover_url) entity.cover_url = null
    return
  }
  if (id) {
    const item = (entity.pending_gallery ?? []).find((photo) => photo.id === id)
    revokePreview(item)
    entity.pending_gallery = (entity.pending_gallery ?? []).filter(
      (photo) => photo.id !== id,
    )
    return
  }
  if (!url) return
  entity.gallery_urls = (entity.gallery_urls ?? []).filter(
    (item) => item !== url,
  )
}

export function coverCropOpen(entity, { file, rect = null } = {}, api) {
  entity.image_error = null
  entity.cropError = null
  if (!imageExtension(file?.type)) {
    entity.image_error = "errors.imageType"
    return
  }
  revokeCropPreview(entity)
  cropSessionFile = file
  entity.cropPreviewUrl = URL.createObjectURL(file)
  entity.isCropOpen = true
  entity.cropStatus = "idle"
  api.notify(`#${COVER_CROPPER}:srcChange`, {
    src: entity.cropPreviewUrl,
    rect,
  })
}

export function coverCropCancel(entity) {
  if (entity.cropStatus === "loading") return
  closeCrop(entity)
}

export const coverCropEdit = handleRequest(
  "coverCropEdit",
  {
    async run({ id, url, rect = null }) {
      const sourceFile = pendingSourceFile(id)
      if (sourceFile instanceof File) return { file: sourceFile, rect }
      if (!url) throw new Error("errors.imageCrop")
      let response
      try {
        response = await fetch(url)
      } catch {
        throw new Error("errors.imageCrop")
      }
      if (!response.ok) throw new Error("errors.imageCrop")
      const blob = await response.blob()
      const type = blob.type || IMAGE_JPEG_TYPE
      if (!imageExtension(type)) throw new Error("errors.imageType")
      return { file: createImageFile(blob, "cover.jpg"), rect: null }
    },
    success(entity, crop, api) {
      coverCropOpen(entity, crop, api)
    },
  },
  {
    status: "coverEditStatus",
    error: "image_error",
    toError: (error) => errorKey(error, "errors.imageCrop"),
  },
)

export const coverCropConfirm = handleRequest(
  "coverCropConfirm",
  {
    async run({ rect }) {
      const file = cropSessionFile
      if (!file || !rect) throw new Error("errors.imageCrop")
      try {
        const blob = await cropImage(file, rect, {
          maxWidth: COVER_OUTPUT_WIDTH,
          maxHeight: COVER_OUTPUT_HEIGHT,
        })
        return { blob, sourceFile: file, rect }
      } catch {
        throw new Error("errors.imageCrop")
      }
    },
    success(entity, { blob, sourceFile, rect }) {
      const file = createImageFile(blob, "cover.jpg")
      revokePreview(entity.pending_cover)
      entity.cover_url = null
      const id = randomId()
      rememberPendingFiles(id, { file, sourceFile })
      entity.pending_cover = {
        id,
        previewUrl: URL.createObjectURL(file),
        rect,
      }
      entity.image_error = null
      closeCrop(entity)
    },
  },
  {
    status: "cropStatus",
    error: "cropError",
    toError: (error) => errorKey(error, "errors.imageCrop"),
  },
)

export function audioRemove(entity) {
  releaseRecorder()
  clearPendingAudio()
  entity.is_recording = false
  entity.is_audio_open = false
  entity.transcribeStatus = "idle"
  entity.parseStatus = "idle"
  entity.audio_preview_url = null
  entity.audio_transcript = null
  entity.audio_error = null
}

export const save = handleRequest(
  "save",
  {
    async run(job) {
      const photos = await savedImageUrls(job)
      const deadlineIso =
        job.application_deadline.length === DATETIME_LOCAL_LENGTH
          ? new Date(job.application_deadline).toISOString()
          : job.application_deadline
      const payload = {
        setting: job.setting,
        profession: job.profession,
        seeking: job.seeking,
        title: job.title,
        location: job.location,
        country: job.country,
        region: job.region,
        job_date: job.job_date,
        application_deadline: deadlineIso,
        max_applicants: Number(job.max_applicants) || DEFAULT_MAX_APPLICANTS,
        image_urls: photos.image_urls,
        details: job.details,
        description: job.description,
        pay: job.pay,
      }
      let saved
      try {
        saved = await writeJob(job, payload)
      } catch (err) {
        await forgetImages(photos.uploadedPaths)
        throw err
      }
      await forgetImages(droppedImagePaths(job, photos.image_urls))
      return saved
    },
    success(entity, _, api) {
      clearPendingAudio()
      clearJobImages(entity)
      entity.audio_preview_url = null
      api.notify("#jobList:load")
      api.notify(
        "#router:navigate",
        entity.editing_job_id ? paths.job(entity.editing_job_id) : paths.myJobs,
      )
    },
  },
  {
    status: "saveStatus",
    toError: (error) => errorKey(error, "errors.saveJob"),
  },
)

export const editLoad = handleRequest(
  "editLoad",
  {
    run(job_id) {
      return fetchJobForEdit(job_id)
    },
    success(entity, row, api) {
      const country = row.country ?? ""
      const region = regionForCountry(row.country, row.region)
      entity.values = {
        setting: row.setting ?? "wedding",
        profession: row.profession ?? "",
        seeking: row.seeking ?? DEFAULT_SEEKING,
        title: row.title ?? "",
        location: row.location ?? "",
        city: row.city ?? "",
        address: row.job_addresses ?? null,
        country,
        region,
        job_date: row.job_date ?? "",
        application_deadline: toLocalInput(row.application_deadline),
        max_applicants: row.max_applicants ?? DEFAULT_MAX_APPLICANTS,
        details: row.details ?? {},
        description: row.description ?? "",
        ...payToForm(row.job_pay),
      }
      entity.errors = {}
      entity.isValid = true
      const photos = [...(row.image_urls ?? [])]
      entity.cover_url = photos[COVER_INDEX] ?? null
      entity.gallery_urls = photos.slice(COVER_IMAGES)
      entity.loaded_image_urls = photos
      entity.pending_cover = null
      entity.pending_gallery = []
      entity.image_error = null
      entity.audio_preview_url = null
      entity.is_recording = false
      entity.is_audio_open = false
      entity.audio_transcript = null
      entity.audio_error = null
      entity.voice_description = null
      entity.picked_place = null
      api.notify("#placeCreate:valueSet", row.location ?? "")
      api.notify("#countryCreate:valueSet", country)
      api.notify("#regionCreate:valueSet", region)
      jobTypeOptionsSync(entity, null, api)
    },
  },
  { toError: (error) => errorKey(error, "errors.loadJob") },
)

function setPlace(entity, { location, city, address }) {
  Form.fieldChange(entity, { path: "location", value: location })
  Form.fieldChange(entity, { path: "city", value: city })
  Form.fieldChange(entity, { path: "address", value: address })
}

function voiceError(error, fallback) {
  return SHOWN_VOICE_ERRORS.includes(error?.message) ? error.message : fallback
}

function shiftDate(dateStr, days) {
  const [year, month, day] = dateStr.split("-").map(Number)
  const shifted = new Date(Date.UTC(year, month - MONTH_INDEX_OFFSET, day))
  shifted.setUTCDate(shifted.getUTCDate() - days)
  return shifted.toISOString().slice(FIRST_INDEX, DATE_ISO_LENGTH)
}

// UTC ISO from the DB back to local "YYYY-MM-DDTHH:MM" for datetime-local.
// Without this, 17:30 local saved as 15:30Z shows back as 15:30.
function toLocalInput(iso) {
  if (typeof iso !== "string" || !iso) return ""
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (value) => String(value).padStart(PAD_LENGTH, "0")
  const month = pad(date.getMonth() + MONTH_INDEX_OFFSET)
  const day = pad(date.getDate())
  return `${date.getFullYear()}-${month}-${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function autofillDeadline(entity) {
  const jobDate = getFieldValue(entity, "job_date", "")
  if (
    getFieldValue(entity, "application_deadline", "") ||
    !/^\d{4}-\d{2}-\d{2}$/.test(jobDate)
  ) {
    return
  }
  const candidate = `${shiftDate(jobDate, APPLICATION_DEADLINE_LEAD_DAYS)}T${DEADLINE_END_OF_DAY}`
  if (new Date(candidate).getTime() > Date.now()) {
    Form.fieldChange(entity, {
      path: "application_deadline",
      value: candidate,
    })
  }
}

function revokePreview(item) {
  if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl)
  if (item?.id) forgetPendingFiles(item.id)
}

// Removed photos are deleted only once the row stops pointing at them: an
// orphan in the bucket is harmless, a dead link is not.
function droppedImagePaths(job, image_urls) {
  return droppedImageUrls(job.loaded_image_urls, image_urls)
    .map(imageRefFromUrl)
    .filter((ref) => ref?.bucket === JOB_IMAGES_BUCKET)
    .map((ref) => ref.path)
}

function rememberPendingFiles(id, { file = null, sourceFile = null } = {}) {
  if (!id) return
  pendingImageFiles.set(id, { file, sourceFile })
}

function forgetPendingFiles(id) {
  if (id) pendingImageFiles.delete(id)
}

function pendingFile(id) {
  return pendingImageFiles.get(id)?.file ?? null
}

function pendingSourceFile(id) {
  return pendingImageFiles.get(id)?.sourceFile ?? null
}

function readImageFile(entity, file) {
  if (!imageExtension(file?.type)) {
    entity.image_error = "errors.imageType"
    return null
  }
  const id = randomId()
  rememberPendingFiles(id, { file })
  return {
    id,
    previewUrl: URL.createObjectURL(file),
  }
}

function revokeCropPreview(entity) {
  if (entity.cropPreviewUrl) URL.revokeObjectURL(entity.cropPreviewUrl)
}

function closeCrop(entity) {
  revokeCropPreview(entity)
  cropSessionFile = null
  entity.isCropOpen = false
  entity.cropPreviewUrl = null
  entity.cropError = null
  entity.cropStatus = "idle"
}

async function forgetImages(paths) {
  for (const path of paths) {
    try {
      await deleteJobImage(path)
    } catch {
      // An orphaned file stays in the bucket. The row is what the page shows.
    }
  }
}

async function savedImageUrls(job) {
  const uploaded = []
  try {
    const coverBlob = job.pending_cover?.id
      ? pendingFile(job.pending_cover.id)
      : null
    const coverUpload = coverBlob ? await uploadJobImage(coverBlob) : null
    if (coverUpload) uploaded.push(coverUpload)

    const galleryUploads = []
    for (const item of job.pending_gallery ?? []) {
      const original = pendingFile(item.id)
      if (!original) continue
      const file = await uploadJobImage(await shrinkGalleryImage(original))
      galleryUploads.push(file)
      uploaded.push(file)
    }

    const cover = coverUpload?.url ?? job.cover_url ?? null
    const gallery = [
      ...(job.gallery_urls ?? []),
      ...galleryUploads.map((file) => file.url),
    ]
    return {
      image_urls: cover ? [cover, ...gallery] : gallery,
      uploadedPaths: uploaded.map((file) => file.path),
    }
  } catch (err) {
    await forgetImages(uploaded.map((file) => file.path))
    throw err
  }
}

// Phone cameras take photos far larger than the bucket allows: the whole
// photo goes up, re-encoded at a size a job page can show.
async function shrinkGalleryImage(file) {
  let blob
  try {
    blob = await cropImage(file, null, {
      maxWidth: GALLERY_OUTPUT_SIZE,
      maxHeight: GALLERY_OUTPUT_SIZE,
    })
  } catch {
    throw new Error("errors.imageCrop")
  }
  return createImageFile(blob, "photo.jpg")
}

function writeJob(job, payload) {
  return job.editing_job_id
    ? updateJob(job.editing_job_id, payload)
    : createJob(payload)
}

// A new recording replaces the description the last one wrote, and keeps
// whatever the poster typed before it.
function withVoiceDescription(current, previous, next) {
  const typed =
    previous && current.endsWith(previous)
      ? current.slice(TEXT_START, -previous.length).trimEnd()
      : current.trimEnd()
  return typed ? `${typed}\n${next}` : next
}

function settingJobTypes(api, setting) {
  const mine = api.getEntity("jobList")?.professions ?? []
  return jobTypesFor([...mine], [setting]).map(professionOption)
}
