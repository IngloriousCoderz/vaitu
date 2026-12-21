import { describe, expect, it } from "vitest"

import { jobIdFromPath, jobPreview, previewLocale } from "./job-preview.js"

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
        "sabato 12 giugno 2027 · Villa Medicea, Firenze · Servizio completo,\n\ndalla preparazione alla festa.",
      image: JOB.image_urls[0],
      url: URL,
      siteName: "Vaitu",
      locale: "it",
    })
  })

  it("falls back to the site's image, and to the facts alone", () => {
    const preview = jobPreview(
      { ...JOB, image_urls: [], description: null },
      { url: URL, locale: "en", fallbackImage: "https://example.net/og.png" },
    )
    expect(preview.image).toBe("https://example.net/og.png")
    expect(preview.description).toBe(
      "Saturday, June 12, 2027 · Villa Medicea, Firenze",
    )
  })
})
