// Vercel Routing Middleware: a link preview fetcher asking for a job's page
// gets a page of meta tags with the job's title, date, place and cover
// (src/common/share/job-preview.js). Everyone else, and any request it can't
// answer, goes on to the app untouched.

import { isPreviewAgent, previewPage } from "@inglorious/web/link-preview"

import {
  JOB_COLUMNS,
  jobIdFromPath,
  jobPreview,
  previewLocale,
} from "./src/common/share/job-preview.js"

export const config = { matcher: "/jobs/:path*" }

const SUPABASE_TIMEOUT_MS = 3000
const PREVIEW_MAX_AGE_S = 300

export default async function middleware(request) {
  if (!isPreviewAgent(request.headers.get("user-agent"))) return

  const url = new URL(request.url)
  const id = jobIdFromPath(url.pathname)
  if (!id) return

  const job = await fetchJob(id)
  if (!job) return

  const site = process.env.VITE_SITE_URL
  const preview = jobPreview(job, {
    url: `${url.origin}${url.pathname}`,
    locale: previewLocale(request.headers.get("accept-language"), job.country),
    fallbackImage: site ? `${site}/og.png` : undefined,
  })

  return new Response(previewPage(preview), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": `public, max-age=${PREVIEW_MAX_AGE_S}`,
      "X-Robots-Tag": "noindex",
      Vary: "User-Agent",
    },
  })
}

// Read with the publishable key, as a signed-out visitor: the same policies
// decide what a preview may show as what the page shows them.
async function fetchJob(id) {
  const base = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY
  if (!base || !key) return null
  try {
    const query = new URLSearchParams({ id: `eq.${id}`, select: JOB_COLUMNS })
    const response = await fetch(`${base}/rest/v1/jobs?${query}`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(SUPABASE_TIMEOUT_MS),
    })
    if (!response.ok) return null
    const [job] = await response.json()
    return job ?? null
  } catch {
    return null
  }
}
