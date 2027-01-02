import { createDevtools } from "@inglorious/store/client/devtools"
import { towardsTab, withTransitions } from "@inglorious/ui/view-transitions"

import { WIDE_QUERY } from "../constants/index.js"

// The pages of each tab, in the order of the tab bar.
const TABS = [
  "jobList",
  ["applicationList", "applicationDetail"],
  "myJobs",
  "notifications",
  "profile",
]
const TAB_ROUTES = new Set(TABS.flat())

const SLIDING_ROUTES = new Set([
  "jobDetail",
  "jobCreate",
  "applicationDetail",
  "ranks",
  "waysIn",
])

function isTabSwitch({ from, to }) {
  return (
    from.route !== to.route &&
    TAB_ROUTES.has(from.route) &&
    TAB_ROUTES.has(to.route)
  )
}

export const middlewares = [
  withTransitions({
    // Wide screens show the drawer and the page beside it, where a sliding page
    // reads as jank rather than as moving between screens.
    routes: (navigation) =>
      !window.matchMedia(WIDE_QUERY).matches &&
      (isTabSwitch(navigation) ||
        SLIDING_ROUTES.has(navigation.from.route) ||
        SLIDING_ROUTES.has(navigation.to.route)),
    direction: towardsTab(TABS),
  }),
]

if (import.meta.env.DEV) {
  middlewares.push(createDevtools().middleware)
}
