import { describe, expect, it, vi } from "vitest"

const USER = { id: "user-1" }

vi.mock("@inglorious/supabase", () => ({
  supabaseAuth: () => ({
    signInWithIdToken: async () => ({ user: USER, isNew: true }),
    finishRedirect: async (url) => (url ? { user: USER, isNew: false } : null),
    signInWithPasskey: async () => USER,
  }),
}))

vi.mock("./client.js", () => ({
  captcha: null,
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => ({ data: { onboarded_at: null }, error: null }),
        }),
      }),
    }),
  },
}))

const { authAdapter } = await import("./auth.js")

describe("authAdapter", () => {
  it("tells whether a provider's or a passkey's account owes its onboarding", async () => {
    const onboarding = { ...USER, isOnboarded: false }

    expect(
      await authAdapter.signInWithIdToken("google", { token: "t" }),
    ).toEqual({ user: onboarding, isNew: true })
    expect(await authAdapter.finishRedirect("app://auth?code=c")).toEqual({
      user: onboarding,
      isNew: false,
    })
    expect(await authAdapter.signInWithPasskey()).toEqual(onboarding)
  })

  it("finishes a refused redirect with nothing", async () => {
    expect(await authAdapter.finishRedirect()).toBeNull()
  })
})
