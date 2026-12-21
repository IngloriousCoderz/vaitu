import { describe, expect, it } from "vitest"

import {
  isPreviewAgent,
  jobIdFromPath,
  jobPreview,
  previewLocale,
  previewPage,
} from "./job-preview.js"

const ID = "18009ab8-fe19-4440-b255-0256153b5e3d"
const URL = `https://app.example.net/jobs/${ID}`

const JOB = {
  title: "Matrimonio in Toscana",
  location: "Villa Medicea, Firenze",
  country: "Italy",
  job_date: "2027-06-12",
  image_urls: ["https://cdn.example.net/cover.jpg"],
  description: "Servizio completo,\n\ndalla preparazione alla festa.",
}

describe("jobIdFromPath", () => {
  it("takes the id of a job's own page and nothing else", () => {
    expect(jobIdFromPath(`/jobs/${ID}`)).toBe(ID)
    expect(jobIdFromPath(`/jobs/${ID}/`)).toBe(ID)
    expect(jobIdFromPath(`/jobs/${ID}/applications`)).toBeNull()
    expect(jobIdFromPath("/jobs/mine")).toBeNull()
    expect(jobIdFromPath("/jobs/new")).toBeNull()
    expect(jobIdFromPath("/jobs")).toBeNull()
  })
})

describe("isPreviewAgent", () => {
  it("tells preview fetchers from browsers", () => {
    expect(isPreviewAgent("WhatsApp/2.23.20.0 A")).toBe(true)
    expect(
      isPreviewAgent(
        "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      ),
    ).toBe(true)
    expect(isPreviewAgent("TelegramBot (like TwitterBot)")).toBe(true)
    expect(
      isPreviewAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      ),
    ).toBe(false)
    expect(isPreviewAgent(null)).toBe(false)
  })
})

describe("previewLocale", () => {
  it("prefers the fetcher's language, then the job's country", () => {
    expect(previewLocale("fr-FR,fr;q=0.9", "Italy")).toBe("fr")
    expect(previewLocale("de-DE,it;q=0.5", "France")).toBe("it")
    expect(previewLocale(null, "Italy")).toBe("it")
    expect(previewLocale("", "Germany")).toBe("en")
  })
})

describe("jobPreview", () => {
  it("shows the date, the place and the start of the description", () => {
    const preview = jobPreview(JOB, { url: URL, locale: "it" })
    expect(preview).toEqual({
      title: JOB.title,
      description:
        "sabato 12 giugno 2027 · Villa Medicea, Firenze · Servizio completo, dalla preparazione alla festa.",
      image: JOB.image_urls[0],
      url: URL,
      locale: "it",
    })
  })

  it("falls back to the site's image and cuts a long description", () => {
    const preview = jobPreview(
      { ...JOB, image_urls: [], description: "a".repeat(500) },
      { url: URL, locale: "en", fallbackImage: "https://example.net/og.png" },
    )
    expect(preview.image).toBe("https://example.net/og.png")
    expect(preview.description.endsWith("…")).toBe(true)
    expect(preview.description.length).toBeLessThan(250)
  })
})

describe("previewPage", () => {
  it("escapes what the poster wrote and asks not to be indexed", () => {
    const page = previewPage(
      jobPreview(
        { ...JOB, title: '"><script>alert(1)</script>' },
        { url: URL, locale: "it" },
      ),
    )
    expect(page).not.toContain("<script>")
    expect(page).toContain("&quot;&gt;&lt;script&gt;")
    expect(page).toContain('<meta name="robots" content="noindex" />')
    expect(page).toContain(
      '<meta property="og:image" content="https://cdn.example.net/cover.jpg" />',
    )
  })
})
