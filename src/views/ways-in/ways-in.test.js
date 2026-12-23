import { createMockApi } from "@inglorious/store/test"
import { afterEach, describe, expect, it, vi } from "vitest"

import { hasWaysIn, WaysIn } from "./index.js"

const PASSKEY = { id: "p1", createdAt: "2026-12-22T10:00:00Z" }
const EMAIL = { id: "i1", provider: "email" }

function props(identities = [EMAIL]) {
  const api = createMockApi({
    authentication: {
      type: "Authentication",
      methods: ["password", "google", "passkey"],
      identities,
      passkeys: [PASSKEY],
      isPasskeyAdded: false,
      status: "idle",
      error: "passkeyExists",
    },
  })
  const renderWaysIn = vi.spyOn(WaysIn, "renderWaysIn").mockReturnValue(null)
  WaysIn.render({ id: "waysIn" }, api)
  return { api, waysIn: renderWaysIn.mock.calls[0][0] }
}

describe("the ways in", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("show the providers this device offers and the account's passkeys", () => {
    const { waysIn } = props()

    expect(waysIn).toMatchObject({
      accounts: [{ id: "google", label: "Google", isConnected: false }],
      hasPasskey: true,
      passkeys: [PASSKEY],
      error: "errors.passkeyExists",
    })
  })

  it("link a provider and remove a passkey through the sign-in", () => {
    const { api, waysIn } = props()

    waysIn.onConnect("google")
    waysIn.onPasskeyRemove("p1")

    expect(api.getEvents()).toEqual([
      { type: "#authentication:identityLink", payload: "google" },
      { type: "#authentication:passkeyRemove", payload: "p1" },
    ])
  })

  it("disconnect a provider by its identity, but never the last way in", () => {
    const google = { id: "i2", provider: "google", email: "a@example.com" }
    const { api, waysIn } = props([google])

    waysIn.onDisconnect("google")

    expect(waysIn.accounts[0]).toMatchObject({
      detail: "a@example.com",
      isConnected: true,
      isDisabled: true,
    })
    expect(api.getEvents()).toEqual([
      { type: "#authentication:identityUnlink", payload: "i2" },
    ])
  })

  it("show in the profile only where there is one to add", () => {
    expect(hasWaysIn({ methods: ["password", "passkey"] })).toBe(true)
    expect(hasWaysIn({ methods: ["password", "code"] })).toBe(false)
    expect(hasWaysIn(undefined)).toBe(false)
  })
})
