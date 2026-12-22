import { createStore } from "@inglorious/store"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("../../api/auth.js", () => ({
  authAdapter: {
    onSessionChange: () => () => {},
    startRedirect: async () => "",
  },
  socialLogin: { plugin: {} },
  passkey: undefined,
}))

const { Authentication } = await import("./index.js")

function methodsAt(search) {
  vi.stubGlobal("location", { search, pathname: "/" })
  const store = createStore({
    types: { Authentication },
    entities: { authentication: { type: "Authentication" } },
    updateMode: "manual",
  })
  store.update()
  return store.getEntity("authentication").methods
}

describe("the providers before they go live", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("stay hidden without the flag", () => {
    vi.stubGlobal("localStorage", storage())

    expect(methodsAt("")).toEqual(["password", "code"])
  })

  it("show with the flag, and keep showing in that browser", () => {
    vi.stubGlobal("localStorage", storage())

    expect(methodsAt("?social-login=true")).toContain("microsoft")
    expect(methodsAt("")).toContain("microsoft")
  })

  it("hide again when the flag is turned off", () => {
    vi.stubGlobal("localStorage", storage())

    methodsAt("?social-login=true")

    expect(methodsAt("?social-login=false")).toEqual(["password", "code"])
  })
})

function storage() {
  const items = new Map()
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
  }
}
