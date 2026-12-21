import { describe, expect, it, vi } from "vitest"

import { t } from "../../i18n/index.js"
import { Share } from "./index.js"

function started() {
  const entity = { id: "share", type: "Share" }
  Share.create(entity)
  Share.shareStart(entity, { payload: {}, callId: 1 }, { notify: vi.fn() })
  return entity
}

describe("Share", () => {
  it("says so when the link was copied, since nothing else shows it", () => {
    const entity = started()
    const api = { notify: vi.fn() }
    Share.shareSuccess(entity, { result: "copied", callId: 1 }, api)
    expect(entity.result).toBe("copied")
    expect(api.notify).toHaveBeenCalledWith("#toasts:show", {
      message: t("share.copied"),
      color: "success",
    })
  })

  it("stays quiet when a share sheet did the sharing", () => {
    const entity = started()
    const api = { notify: vi.fn() }
    Share.shareSuccess(entity, { result: "shared", callId: 1 }, api)
    expect(api.notify).not.toHaveBeenCalled()
  })

  it("says so when the link couldn't be shared", () => {
    const entity = started()
    const api = { notify: vi.fn() }
    Share.shareError(entity, { error: new Error("nope"), callId: 1 }, api)
    expect(api.notify).toHaveBeenCalledWith("#toasts:show", {
      message: t("share.failed"),
      color: "error",
    })
  })
})
