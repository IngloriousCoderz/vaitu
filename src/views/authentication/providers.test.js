import { createStore } from "@inglorious/store"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("../../api/auth.js", () => ({
  authAdapter: {
    onSessionChange: () => () => {},
    startRedirect: async () => "",
    enabledProviders: async () => ["google", "microsoft"],
  },
  socialLogin: {
    plugin: { initialize: async () => {} },
    google: { webClientId: "web" },
    apple: { clientId: "services" },
    callbackScheme: "it.ingloriouscoderz.vaitu",
  },
  passkey: undefined,
}))

async function methods() {
  vi.resetModules()
  const { Authentication } = await import("./index.js")
  const store = createStore({
    types: { Authentication },
    entities: { authentication: { type: "Authentication" } },
    updateMode: "manual",
  })
  store.update()
  await new Promise((resolve) => setTimeout(resolve))
  store.update()
  return store.getEntity("authentication").methods
}

describe("the providers", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("show on the web once they are on in Supabase", async () => {
    expect(await methods()).toEqual(["password", "code", "google", "microsoft"])
  })

  it("show in the apps built with the social login plugin", async () => {
    vi.stubGlobal("Capacitor", {
      isNativePlatform: () => true,
      getPlatform: () => "android",
      isPluginAvailable: (name) => name === "SocialLogin",
    })

    expect(await methods()).toEqual(["password", "code", "google", "microsoft"])
  })

  it("stay out of the apps built without it", async () => {
    vi.stubGlobal("Capacitor", {
      isNativePlatform: () => true,
      getPlatform: () => "android",
      isPluginAvailable: () => false,
    })

    expect(await methods()).toEqual(["password", "code"])
  })
})
