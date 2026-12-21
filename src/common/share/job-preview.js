// What a link preview shows of a shared job. Chat apps and social networks
// read a link's meta tags without running scripts, so the app, which renders
// in the browser, gives them nothing but its title: middleware.js answers them
// with this page instead.
//
// Plain functions with no app imports: the middleware runs on Vercel's edge,
// outside the Vite build.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const JOB_PATH = /^\/jobs\/([^/]+)\/?$/

// Link-preview fetchers, which read the meta tags and run no scripts. Search
// engines are here too: they get the same page, which asks not to be indexed.
const PREVIEW_AGENTS =
  /whatsapp|facebookexternalhit|facebot|meta-externalagent|twitterbot|telegrambot|slackbot|linkedinbot|discordbot|skypeuripreview|pinterest|redditbot|applebot|googlebot|bingbot|duckduckbot|yandex|embedly|iframely|vkshare|viber|line-poker/i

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
const DESCRIPTION_LENGTH = 160
const ELLIPSIS_LENGTH = 1
const ID_GROUP = 1
const LANGUAGE_LENGTH = 2
const START = 0
const COVER_INDEX = 0
const SEPARATOR = " · "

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
 * Whether a request comes from something that previews links, rather than a
 * person's browser.
 * @param {string | null} userAgent - The User-Agent header.
 * @returns {boolean}
 */
export function isPreviewAgent(userAgent) {
  return PREVIEW_AGENTS.test(userAgent ?? "")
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
 * @returns {{title: string, description: string, image?: string, url: string, locale: string}}
 */
export function jobPreview(job, { url, locale, fallbackImage }) {
  const facts = [formatDate(job.job_date, locale), job.location]
    .filter(Boolean)
    .join(SEPARATOR)
  const story = excerpt(job.description)
  return {
    title: job.title,
    description: story ? `${facts}${SEPARATOR}${story}` : facts,
    image: job.image_urls?.[COVER_INDEX] ?? fallbackImage,
    url,
    locale,
  }
}

/**
 * The page a preview fetcher gets: meta tags, and a link to the job for any
 * that shows the body.
 * @param {ReturnType<typeof jobPreview>} preview
 * @returns {string} An HTML document.
 */
export function previewPage(preview) {
  const title = escape(`${preview.title} — Vaitu`)
  const description = escape(preview.description)
  const url = escape(preview.url)
  const image = preview.image ? escape(preview.image) : null
  return `<!doctype html>
<html lang="${preview.locale}">
  <head>
    <meta charset="UTF-8" />
    <title>${title}</title>
    <meta name="robots" content="noindex" />
    <meta name="description" content="${description}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Vaitu" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${url}" />
    ${image ? `<meta property="og:image" content="${image}" />` : ""}
    <meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" />
  </head>
  <body>
    <h1>${escape(preview.title)}</h1>
    <p>${description}</p>
    <p><a href="${url}">${url}</a></p>
  </body>
</html>
`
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

function excerpt(text) {
  const flat = (text ?? "").replace(/\s+/g, " ").trim()
  if (flat.length <= DESCRIPTION_LENGTH) return flat
  return `${flat.slice(START, DESCRIPTION_LENGTH - ELLIPSIS_LENGTH).trimEnd()}…`
}

function escape(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}
