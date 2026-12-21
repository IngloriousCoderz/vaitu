// What a link preview shows of a shared job, for previewPage from
// @inglorious/web/link-preview, which middleware.js answers preview fetchers
// with.
//
// Plain functions with no app imports: the middleware runs on Vercel's edge,
// outside the Vite build.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const JOB_PATH = /^\/jobs\/([^/]+)\/?$/

const LOCALES = ["en", "it", "fr", "ja", "ar"]
const DEFAULT_LOCALE = "en"
// A preview fetcher rarely sends Accept-Language: the job's country picks the
// language of the date instead.
const COUNTRY_LOCALES = {
  Italy: "it",
  "San Marino": "it",
  "Vatican City": "it",
  France: "fr",
  Monaco: "fr",
  Japan: "ja",
}
const ID_GROUP = 1
const LANGUAGE_LENGTH = 2
const START = 0
const COVER_INDEX = 0
const SEPARATOR = " · "
const SITE_NAME = "Vaitu"

export const JOB_COLUMNS =
  "title,location,country,job_date,image_urls,description"

/**
 * The job a path names, when it is a job's own page.
 * @param {string} pathname - A location pathname.
 * @returns {string | null} The job id.
 */
export function jobIdFromPath(pathname) {
  const id = JOB_PATH.exec(pathname)?.[ID_GROUP]
  return id && UUID.test(id) ? id : null
}

/**
 * The language of the preview: the fetcher's if it says, else the job's
 * country's, else English.
 * @param {string | null} acceptLanguage - The Accept-Language header.
 * @param {string | null} country - The job's country, as stored.
 * @returns {string} A locale the app speaks.
 */
export function previewLocale(acceptLanguage, country) {
  const asked = (acceptLanguage ?? "")
    .split(",")
    .map((part) =>
      part.split(";")[START].trim().slice(START, LANGUAGE_LENGTH).toLowerCase(),
    )
    .find((code) => LOCALES.includes(code))
  return asked ?? COUNTRY_LOCALES[country] ?? DEFAULT_LOCALE
}

/**
 * The meta of a job's preview.
 * @param {object} job - The job's public columns, as JOB_COLUMNS lists them.
 * @param {{url: string, locale: string, fallbackImage?: string}} options
 * @returns {import("@inglorious/web/link-preview").LinkPreview}
 */
export function jobPreview(job, { url, locale, fallbackImage }) {
  const facts = [formatDate(job.job_date, locale), job.location]
    .filter(Boolean)
    .join(SEPARATOR)
  return {
    title: job.title,
    description: [facts, job.description].filter(Boolean).join(SEPARATOR),
    image: job.image_urls?.[COVER_INDEX] ?? fallbackImage,
    url,
    siteName: SITE_NAME,
    locale,
  }
}

function formatDate(date, locale) {
  if (!date) return ""
  // A date with no time: read it at noon UTC, so no time zone moves its day.
  const day = new Date(`${date}T12:00:00Z`)
  if (Number.isNaN(day.getTime())) return ""
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(day)
}
