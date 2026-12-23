import { CapacitorPasskey } from "@capgo/capacitor-passkey"
import { SocialLogin } from "@capgo/capacitor-social-login"
import { supabaseAuth } from "@inglorious/supabase"

import { REQUEST_TIMEOUT_MS } from "../constants/index.js"
import { captcha, supabase } from "./client.js"

const STATUS_TOO_MANY_REQUESTS = 429
const APP_ID = "it.ingloriouscoderz.vaitu"

const auth = supabaseAuth(supabase, {
  captcha,
  accountExistsFunction: "check-email",
  codeCreatesAccount: false,
  appleTokenFunction: "apple-token",
})

/**
 * Supabase Auth as the sign-in screen needs it: the email check gives up
 * after a while and says when it is rate-limited, signing in tells whether
 * the account still owes its onboarding, which decides where the app goes
 * next, and a sign-in code never creates an account, which only sign-up does,
 * with a name and the terms accepted. A provider or a passkey signs in the
 * same way, a provider creating the account on first use.
 */
export const authAdapter = {
  ...auth,

  accountExists(email) {
    return Promise.race([auth.accountExists(email), timeout()])
  },

  async signIn(email, password) {
    return withOnboarding(await auth.signIn(email, password))
  },

  async verifyCode(email, code, purpose) {
    const user = await auth.verifyCode(email, code, purpose)
    return purpose === "signIn" ? withOnboarding(user) : user
  },

  async updatePassword(password) {
    return withOnboarding(await auth.updatePassword(password))
  },

  async signInWithIdToken(provider, credentials) {
    const { user, isNew } = await auth.signInWithIdToken(provider, credentials)
    return { user: await withOnboarding(user), isNew }
  },

  async finishRedirect(callbackUrl) {
    const signIn = await auth.finishRedirect(callbackUrl)
    if (!signIn) return null
    return { user: await withOnboarding(signIn.user), isNew: signIn.isNew }
  },

  async signInWithPasskey() {
    return withOnboarding(await auth.signInWithPasskey())
  },

  errorCode(error) {
    if (error?.context?.status === STATUS_TOO_MANY_REQUESTS) {
      return "rateLimited"
    }
    return auth.errorCode(error)
  },
}

// In the browser, the providers' popups come back to this address, which
// their consoles list.
export const socialLogin = {
  plugin: SocialLogin,
  google: {
    webClientId: import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID,
    iOSClientId: import.meta.env.VITE_GOOGLE_IOS_CLIENT_ID,
    // Only the ID token is needed, not access to Google's APIs.
    skipAuthOnlyAuthorizationAfterSignIn: true,
    redirectUrl: globalThis.location?.origin,
  },
  apple: {
    clientId: import.meta.env.VITE_APPLE_SERVICES_ID,
    redirectUrl: globalThis.location?.origin,
  },
  // native.urlSchemes registers it: the system browser comes back to it.
  callbackScheme: APP_ID,
}

// The browser's WebAuthn, for passkeys in the native app.
export const passkey = { plugin: CapacitorPasskey }

async function withOnboarding(user) {
  const { data, error } = await supabase
    .from("profiles")
    .select("onboarded_at")
    .eq("id", user.id)
    .single()
  if (error) throw error
  return { ...user, isOnboarded: Boolean(data.onboarded_at) }
}

function timeout() {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error("Request timed out")), REQUEST_TIMEOUT_MS)
  })
}
