import {
  DATE_ISO_LENGTH,
  FIRST_INDEX,
  NO_RATING,
} from "../../../constants/index.js"

// Where the poster's notifications scroll to: the panel's title where it
// sits right above the list, on a phone; the list itself beside the job's
// details, where the panel is at the top.
export const APPLICATIONS_ID = "applications"
export const APPLICATIONS_TITLE_ID = "applications-title"
// When the job's page puts the panel beside its details (job-detail's .stage).
export const SIDE_PANEL_QUERY = "(min-width: 48rem)"

export function emptyReview() {
  return {
    outcome: "completed",
    rating: NO_RATING,
    comment: "",
  }
}

export function isReviewDue(item, jobDate) {
  if (item.status !== "selected" || item.job_reviews) return false
  const today = new Date().toISOString().slice(FIRST_INDEX, DATE_ISO_LENGTH)
  return jobDate <= today
}

export function isPast(iso) {
  return Boolean(iso) && new Date(iso).getTime() <= Date.now()
}
