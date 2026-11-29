import { createStore } from "@inglorious/store"
import { describe, expect, it } from "vitest"

import { JobCreate } from "./index.js"
import { countryName, placeFields, publicLocation } from "./place.js"

const VILLA = {
  value: "W42",
  label: "Villa Medicea La Ferdinanda, Carmignano, Toscana",
  kind: "attraction",
  name: "Villa Medicea La Ferdinanda",
  street: "Viale Papa Giovanni XXIII",
  houseNumber: null,
  postcode: "59015",
  city: "Carmignano",
  region: "Toscana",
  country: "Italia",
  countryCode: "IT",
  lat: 43.78,
  lng: 11.08,
}

const FLAT = {
  ...VILLA,
  value: "N7",
  label: "Via Roma 10, Firenze, Toscana",
  kind: "house",
  name: null,
  street: "Via Roma",
  houseNumber: "10",
  city: "Firenze",
}

describe("publicLocation", () => {
  it("shows a venue with its town", () => {
    expect(publicLocation(VILLA, "wedding")).toBe(
      "Villa Medicea La Ferdinanda, Carmignano",
    )
  })

  it("shows only the town of a home", () => {
    expect(publicLocation(VILLA, "house")).toBe("Carmignano")
  })

  it("never shows a street", () => {
    expect(publicLocation(FLAT, "wedding")).toBe("Firenze")
    expect(publicLocation(FLAT, "apartment")).toBe("Firenze")
  })

  it("makes do with a name alone", () => {
    expect(publicLocation({ name: "Artimino", city: null }, "wedding")).toBe(
      "Artimino",
    )
  })
})

describe("placeFields", () => {
  it("keeps the exact address apart", () => {
    expect(placeFields(FLAT, "apartment")).toEqual({
      location: "Firenze",
      city: "Firenze",
      country: "Italy",
      region: "Tuscany",
      address: {
        label: "Via Roma 10, Firenze, Toscana",
        street: "Via Roma",
        house_number: "10",
        postcode: "59015",
        lat: 43.78,
        lng: 11.08,
        place_ref: "N7",
      },
    })
  })

  it("takes the first of a region's official names", () => {
    const aosta = { ...VILLA, region: "Valle d'Aosta / Vallée d'Aoste" }

    expect(placeFields(aosta, "wedding").region).toBe("Aosta Valley")
  })
})

describe("countryName", () => {
  it("names a country as the app lists it, or not at all", () => {
    expect(countryName("it")).toBe("Italy")
    expect(countryName("GB")).toBe("United Kingdom")
    expect(countryName("XX")).toBe("")
    expect(countryName(null)).toBe("")
  })
})

describe("placeSelect", () => {
  function setup() {
    const notified = []
    const store = createStore({
      types: {
        JobCreate,
        Spy: {
          valueSet: (entity, value) =>
            notified.push([entity.id, "valueSet", value]),
          errorSet: () => {},
        },
      },
      entities: {
        jobCreate: { type: "JobCreate" },
        placeCreate: { type: "Spy" },
        countryCreate: { type: "Spy" },
        regionCreate: { type: "Spy" },
      },
    })
    const pick = (place) => {
      store.notify("#jobCreate:placeSelect", {
        value: place?.value ?? null,
        options: place ? [place] : [],
      })
      store.update()
    }
    const values = () => store.getState().jobCreate.values
    return { store, pick, values, notified }
  }

  it("fills where the job is from a place found", () => {
    const { pick, values, notified } = setup()

    pick(VILLA)

    expect(values()).toMatchObject({
      location: "Villa Medicea La Ferdinanda, Carmignano",
      city: "Carmignano",
      country: "Italy",
      region: "Tuscany",
      address: { label: VILLA.label, place_ref: "W42" },
    })
    expect(notified).toContainEqual(["countryCreate", "valueSet", "Italy"])
    expect(notified).toContainEqual(["regionCreate", "valueSet", "Tuscany"])
  })

  it("shows only the town once the job turns out to be a home", () => {
    const { store, pick, values } = setup()

    pick(VILLA)
    store.notify("#jobCreate:jobTypeSelect", { value: "house_cleaner" })
    store.update()

    expect(values().location).toBe("Carmignano")
  })

  it("keeps a place typed in, with no exact address", () => {
    const { pick, values } = setup()

    pick(VILLA)
    pick({
      value: "Villa Artimino ",
      label: 'Add "Villa Artimino "',
      isCreated: true,
    })

    expect(values()).toMatchObject({
      location: "Villa Artimino",
      city: "",
      address: null,
      country: "Italy",
      region: "Tuscany",
    })
  })

  it("clears the place but not country and region", () => {
    const { pick, values } = setup()

    pick(VILLA)
    pick(null)

    expect(values()).toMatchObject({
      location: "",
      city: "",
      address: null,
      country: "Italy",
      region: "Tuscany",
    })
  })
})
