import { realtimeSource } from "@inglorious/supabase"
import { withLiveReload } from "@inglorious/web/decorators/with-live-reload"

import { signedInId } from "../common/session/index.js"
import { supabase } from "./client.js"

const source = realtimeSource(supabase)

/**
 * A page: live while its route is open, which is when its `load` would run
 * anyway. Opening it again loads it fresh.
 * @param {string[]} tables
 * @param {(entity: object) => unknown} [payload] What its `load` takes: no
 *   reload while it is null, as for a section with nothing open.
 * @param {string} [route] The page's route, for a section of another page.
 */
export function livePage(tables, payload, route) {
  return withLiveReload({
    source,
    tables,
    payload,
    isLive: (entity, api) =>
      signedInId(api) != null &&
      api.getEntity("router")?.route === (route ?? entity.id) &&
      (!payload || payload(entity) != null),
  })
}

/**
 * Live for as long as someone is signed in, open or not, like the bell.
 * @param {string[]} tables
 */
export function liveSession(tables) {
  return withLiveReload({
    source,
    tables,
    isLive: (entity, api) => signedInId(api) != null,
  })
}

/**
 * Live always, signed in or not, like the public feed.
 * @param {string[]} tables
 */
export function liveAlways(tables) {
  return withLiveReload({ source, tables })
}
