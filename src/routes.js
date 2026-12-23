// First match wins: literal paths before parameterised ones (/jobs/new before
// /jobs/:jobId). Values are entity ids.

export const routes = {
  "/login": "authentication",
  "/confirm": "authentication",
  "/onboarding": "onboarding",

  "/": "jobList",
  "/jobs": "jobList",
  "/applications": "applicationList",
  "/profile": "profile",

  "/jobs/mine": "myJobs",
  "/jobs/new": "jobCreate",
  "/jobs/:jobId/edit": "jobCreate",

  "/jobs/:jobId": "jobDetail",
  // The job's page, scrolled to the applications its poster received.
  "/jobs/:jobId/applications": "jobDetail",
  "/applications/:applicationId": "applicationDetail",
  "/notifications": "notifications",
  "/ranks": "ranks",
  "/preferences": "preferences",
  "/ways-in": "waysIn",
  "/about": "about",
  "/erase-account": "eraseAccount",
  "/unsubscribe": "unsubscribe",

  "*": "notFound",
}

export const paths = {
  jobs: "/jobs",
  myJobs: "/jobs/mine",
  newJob: "/jobs/new",
  job: (jobId) => `/jobs/${jobId}`,
  jobApplications: (jobId) => `/jobs/${jobId}/applications`,
  editJob: (jobId) => `/jobs/${jobId}/edit`,
  applications: "/applications",
  applicationsByStatus: (status) => `/applications?status=${status}`,
  application: (applicationId) => `/applications/${applicationId}`,
  notifications: "/notifications",
  profile: "/profile",
  ranks: "/ranks",
  preferences: "/preferences",
  waysIn: "/ways-in",
  about: "/about",
  eraseAccount: "/erase-account",
  unsubscribe: "/unsubscribe",
  login: "/login",
  confirm: "/confirm",
  onboarding: "/onboarding",
}
