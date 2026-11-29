import { countries } from "../../data/countries.js"
import { settingSpecs } from "../../data/job-taxonomy.js"
import { canonicalRegion } from "../../data/regions/resolve.js"

// "Valle d'Aosta / Vallée d'Aoste": the first of a region's official names.
const NAME_SEPARATOR = "/"
const countryNames = new Intl.DisplayNames(["en"], { type: "region" })

/**
 * What anyone may read of where a job is. A home shows only its town: it is
 * someone's home. A venue shows its name with the town.
 * @param {{ name?: string | null, city?: string | null }} place
 * @param {string} setting
 */
export function publicLocation({ name, city }, setting) {
  if (settingSpecs[setting]?.isHome) return city || name || ""
  if (!name || name === city) return city || ""
  return city ? `${name}, ${city}` : name
}

/**
 * The form fields a place picked from the search fills, with the exact
 * address apart: only the poster and the selected colleague read it. Country
 * and region come back empty when the app does not know them, for the poster
 * to pick.
 * @param {import("@inglorious/web/places").Place} place
 * @param {string} setting
 */
export function placeFields(place, setting) {
  return {
    location: publicLocation(place, setting),
    city: place.city ?? "",
    country: countryName(place.countryCode),
    region: regionName(place.region),
    address: {
      label: place.label,
      street: place.street ?? null,
      house_number: place.houseNumber ?? null,
      postcode: place.postcode ?? null,
      lat: place.lat ?? null,
      lng: place.lng ?? null,
      place_ref: place.value ?? null,
    },
  }
}

/** The app's English name for an ISO country code, when it lists it. */
export function countryName(code) {
  if (!code) return ""
  const name = countryNames.of(code.toUpperCase())
  return countries.includes(name) ? name : ""
}

function regionName(region) {
  const [first = ""] = (region ?? "").split(NAME_SEPARATOR)
  return canonicalRegion(first)
}
