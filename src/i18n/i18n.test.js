import { catalogueProblems } from "@inglorious/i18n/test"
import { expect, it } from "vitest"

const catalogues = import.meta.glob("./locales/*.json", { eager: true })

it("has every key, placeholder and plural in each language", () => {
  expect(catalogueProblems(catalogues, { defaultLocale: "en" })).toEqual([])
})
