import { createStore } from "@inglorious/store"
import { createMockApi } from "@inglorious/store/test"
import { describe, expect, it, vi } from "vitest"

import { Session } from "../common/session/index.js"
import { paths } from "../routes.js"
import {
  isPreLoginPath,
  isPreLoginRoute,
  landingForSession,
  onboardingTarget,
  routeGuard,
  signInTarget,
} from "./guards.js"

describe("signInTarget", () => {
  it("carries a same-origin path and drops a value that would leave the site", () => {
    expect(signInTarget("/jobs/abc")).toEqual({
      to: `${paths.login}?from=${encodeURIComponent("/jobs/abc")}`,
      replace: true,
    })
    expect(signInTarget("//example.com")).toEqual({
      to: paths.login,
      replace: true,
    })
    expect(signInTarget("https://example.com")).toEqual({
      to: paths.login,
      replace: true,
    })
    expect(signInTarget(null)).toEqual({ to: paths.login, replace: true })
  })
})

describe("landingForSession", () => {
  it("returns where the visitor was headed, or the job list", () => {
    expect(landingForSession({ query: { from: "/profile" } })).toBe(
      paths.profile,
    )
    expect(landingForSession({ query: { from: "//example.com" } })).toBe(
      paths.jobs,
    )
    expect(landingForSession({})).toBe(paths.jobs)
  })
})

describe("onboardingTarget", () => {
  it("carries where the visitor was headed through onboarding", () => {
    expect(onboardingTarget({ query: { from: "/jobs/abc" } })).toBe(
      `${paths.onboarding}?from=${encodeURIComponent("/jobs/abc")}`,
    )
    expect(onboardingTarget({ query: { from: "//example.com" } })).toBe(
      paths.onboarding,
    )
    expect(onboardingTarget({})).toBe(paths.onboarding)
  })
})

describe("pre-login routes", () => {
  it("allows only login and onboarding before a session", () => {
    expect(isPreLoginRoute({ route: "authentication" })).toBe(true)
    expect(isPreLoginRoute({ route: "onboarding" })).toBe(true)
    expect(isPreLoginRoute({ route: "jobList" })).toBe(false)
    expect(isPreLoginPath(paths.login)).toBe(true)
    expect(isPreLoginPath(paths.onboarding)).toBe(true)
    expect(isPreLoginPath(paths.jobs)).toBe(false)
  })
})

describe("routeGuard, signed out", () => {
  function guard(route, path, { isOnboardingDue }) {
    const api = createMockApi({
      session: { type: "Session", user: null, isOnboardingDue },
    })
    const notify = vi.spyOn(api, "notify")
    routeGuard({ id: "router" }, { route, path }, api)
    return notify
  }

  it("lets a visitor wait on onboarding for a session that is on its way", () => {
    const notify = guard("onboarding", paths.onboarding, {
      isOnboardingDue: true,
    })
    expect(notify).not.toHaveBeenCalled()
  })

  it("sends a visitor with no session coming from onboarding to sign in", () => {
    const notify = guard("onboarding", paths.onboarding, {
      isOnboardingDue: false,
    })
    expect(notify).toHaveBeenCalledWith(
      "#router:navigate",
      signInTarget(paths.onboarding),
    )
  })

  it("leaves the sign-in page open", () => {
    const notify = guard("authentication", paths.login, {
      isOnboardingDue: false,
    })
    expect(notify).not.toHaveBeenCalled()
  })
})

describe("routeGuard, signed in", () => {
  it("sends a visitor who opens the sign-in page back where they were headed", () => {
    const api = createMockApi({
      session: {
        type: "Session",
        user: { id: "user-1" },
        isOnboardingDue: false,
      },
    })
    const notify = vi.spyOn(api, "notify")
    routeGuard(
      { id: "router" },
      {
        route: "authentication",
        path: paths.login,
        query: { from: "/profile" },
      },
      api,
    )
    expect(notify).toHaveBeenCalledWith("#router:navigate", "/profile")
  })
})

describe("the guard in a store", () => {
  it("lets a new account onto onboarding in the update that signs it in", () => {
    const store = createStore({
      types: { Session, Guard: { routeChange: routeGuard } },
      entities: {
        session: { type: "Session" },
        router: { type: "Guard", query: {} },
      },
      updateMode: "manual",
    })
    store.update()
    const notify = vi.spyOn(store._api, "notify")

    store.notify("sessionUpdate", {
      user: { id: "user-1", email: "a@b.c" },
      isOnboardingDue: true,
    })
    store.notify("routeChange", {
      route: "onboarding",
      path: paths.onboarding,
    })
    store.update()

    expect(store.getEntity("session")).toMatchObject({
      user: { id: "user-1", email: "a@b.c" },
      isOnboardingDue: true,
    })
    expect(notify).not.toHaveBeenCalledWith(
      "#router:navigate",
      expect.anything(),
    )
  })
})

describe("the public page", () => {
  it("leaves a signed-out visitor on the account erasure link", () => {
    const api = { notify: vi.fn(), getEntity: vi.fn() }
    routeGuard({}, { route: "eraseAccount", path: "/erase-account" }, api)
    expect(api.notify).not.toHaveBeenCalled()
    expect(isPreLoginPath(paths.eraseAccount)).toBe(true)
  })

  it("leaves a signed-out visitor on the unsubscribe link", () => {
    const api = { notify: vi.fn(), getEntity: vi.fn() }
    routeGuard({}, { route: "unsubscribe", path: "/unsubscribe" }, api)
    expect(api.notify).not.toHaveBeenCalled()
    expect(isPreLoginPath(paths.unsubscribe)).toBe(true)
  })

  it("leaves a signed-out visitor on a shared job", () => {
    const api = createMockApi({
      session: { type: "Session", user: null, isOnboardingDue: false },
    })
    const notify = vi.spyOn(api, "notify")
    routeGuard({}, { route: "jobDetail", path: paths.job("abc") }, api)
    expect(notify).not.toHaveBeenCalled()
  })
})
