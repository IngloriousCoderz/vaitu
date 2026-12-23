# Sign-in

People sign in with Supabase Auth: a password, a code sent by email, Google, Apple, Microsoft, Facebook, LinkedIn, or a passkey. The `authentication` view is `createAuth` from `@inglorious/web/auth`, and `src/api/auth.js` adds to `supabaseAuth` whether the account still owes its onboarding.

Only sign-up creates an account by email, with a name and the terms accepted. A provider creates one on its first sign-in, with the name it gives (Apple tells it to the app alone, on the first sign-in, and the app puts it on the account, which fills the profile), and the buttons sit above the same notice of the terms. A new account goes to the onboarding either way. Once signed in, **Ways to log in**, a page of its own (`/ways-in`, the `waysIn` view) linked from the profile, connects the other providers to the account and disconnects them, all but the last way in, lists the account's passkeys, each removable, and adds one from this device, which signs in from then on. A device holds one passkey per account, so adding a second from it fails with a message saying so. The profile links there only where this device offers a provider or passkeys. Supabase links a provider by itself only when it gives the same address as the account; connecting it by hand covers the rest, such as Apple's Hide My Email or a Gmail address typed with dots that Google gives without. A provider account that already logs in to another Vaitu account can't be connected.

A provider's button shows once the provider is on in Supabase (Authentication → Sign In / Providers, `enabled` in `supabase/config.toml` locally), and for Google and Apple once their client ID is in the environment: `supabaseAuth` reads Supabase Auth's settings when the app starts. Turning a provider off hides its button, with no deploy. In the apps the providers and passkeys show only when the native build has their plugin, so an older build keeps passwords and codes.

## How each one works

- **Google and Apple** sign in natively in the app, and with a popup in the browser, through `@capgo/capacitor-social-login`: the provider's ID token goes to Supabase. The Android app doesn't offer Apple.
- **Microsoft, Facebook and LinkedIn** go to the provider's page through Supabase. In the browser the page itself leaves and comes back to where it was; in the app the system browser opens and comes back to `it.ingloriouscoderz.vaitu://auth`, which `native.urlSchemes` in `package.json` registers.
- **Passkeys** run Supabase's WebAuthn. The app shares the site's passkeys through `@capgo/capacitor-passkey`, with `plugins.CapacitorPasskey.origin` in `capacitor.config.ts` set to `https://app.vaitu.net`.

## Keys

The app needs three public client IDs, in `.env.local` locally and in Vercel's environment variables:

| Variable                    | Where it comes from                                                                       |
| --------------------------- | ----------------------------------------------------------------------------------------- |
| `VITE_GOOGLE_WEB_CLIENT_ID` | Google Cloud → APIs & Services → Credentials, a **Web application** OAuth client          |
| `VITE_GOOGLE_IOS_CLIENT_ID` | The same, an **iOS** client for `it.ingloriouscoderz.vaitu`                               |
| `VITE_APPLE_SERVICES_ID`    | Apple Developer → Identifiers, a Services ID with Sign in with Apple, for `app.vaitu.net` |

The rest, client IDs and secrets, go to Supabase only. The local stack reads them from `supabase/.env`: copy `supabase/.env.example` and fill it in.

### Google

- The web client lists `http://localhost:5173` and `https://app.vaitu.net` as JavaScript origins and redirect URIs.
- The iOS client's URL scheme, `com.googleusercontent.apps.…`, goes in `native.urlSchemes` too, so Google comes back to the app.
- An **Android** client for `it.ingloriouscoderz.vaitu` lists the SHA-1 fingerprint of each key that signs the app: the debug key, the upload key and Play's app signing key.
- In Supabase, the Google provider takes the web and iOS client IDs, separated by a comma. An ID token needs no secret.

### Apple

- The App ID has Sign in with Apple on; `native.ios.entitlements` already asks for it.
- The Services ID is configured for `app.vaitu.net`, with `https://app.vaitu.net` as return URL. Apple accepts no `localhost`: try the web sign-in on the deployed site.
- In Supabase, the Apple provider takes the Services ID and `it.ingloriouscoderz.vaitu`, separated by a comma. An ID token needs no secret.

Apple asks for an account's tokens to be revoked when it is erased. After each Apple sign-in or connection, `supabaseAuth` calls the `apple-token` Edge Function, which trades Apple's authorization code for a refresh token and keeps it in `apple_tokens`, read only by the Edge Functions; `erase-account` revokes those tokens before erasing the account. Disconnecting Apple from the profile revokes them too, through `apple-token`. Both sign their calls to Apple with a Sign in with Apple key, created under Apple Developer → Keys for the App ID, whose `.p8` file Apple gives only once. In `supabase/functions/.env`, then `pnpm secrets:push`:

| Variable            | Value                                                   |
| ------------------- | ------------------------------------------------------- |
| `APPLE_TEAM_ID`     | The team's ID, `native.ios.teamId`                      |
| `APPLE_KEY_ID`      | The key's ID                                            |
| `APPLE_PRIVATE_KEY` | The `.p8` file's contents, on one line with `\n` breaks |

Without the key, Apple sign-in still works, but no token is kept and erasure revokes nothing.

### Microsoft, Facebook and LinkedIn

Each provider's app lists Supabase's callback: `https://utzdcnnjxulwlsuhzjaq.supabase.co/auth/v1/callback`, and `http://127.0.0.1:54321/auth/v1/callback` for the local stack.

- **Microsoft**: in the Azure portal, App registrations, an app for accounts in any organizational directory and personal Microsoft accounts, with the callback as a Web redirect URI and a client secret. In Supabase it is the **Azure** provider.
- **Facebook**: in Meta for Developers, an app with Facebook Login and the callback among its valid OAuth redirect URIs. Until the app is live, only its developers and testers sign in.
- **LinkedIn**: in LinkedIn Developers, an app on the Inglorious Coderz page, with the **Sign In with LinkedIn using OpenID Connect** product and the callback among its redirect URLs. In Supabase it is **LinkedIn (OIDC)**.

Supabase redirects only to the addresses under Authentication → URL Configuration: with `https://app.vaitu.net/**`, add `it.ingloriouscoderz.vaitu://**`. `supabase/config.toml` lists both kinds for the local stack.

### Ways to log in

Connecting providers needs manual linking: `supabase/config.toml` turns it on locally, and in the cloud project it is **Allow manual linking** under Authentication → Sign In / Providers.

### Passkeys

The apps offer passkeys only once they are built with `@capgo/capacitor-passkey`: an older build, running newer code from a live update, leaves them out.

The local stack has passkeys on, with `localhost` as relying party: open the app at `http://localhost:5173`, not at the LAN address, since passkeys need a secure page. In the cloud project, turn passkeys on under Authentication, with `app.vaitu.net` as relying party ID and `https://app.vaitu.net` as origin, plus `android:apk-key-hash:<hash>` for each key that signs the Android app, `<hash>` being its SHA-256 fingerprint in base64url:

```bash
echo C1:0B:…:07 | tr -d : | xxd -r -p | base64 | tr '+/' '-_' | tr -d =
```

`pnpm mobile:sync` adds `webcredentials` to `public/.well-known/apple-app-site-association` and `get_login_creds` to `assetlinks.json`, which the site serves once deployed.

## A new store build

The URL scheme, the Sign in with Apple entitlement and the two plugins are native: they reach the apps with a store build, not a live update.
