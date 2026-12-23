# Edge functions

Server-side code that needs the service role or a third-party key lives in
`supabase/functions/`, one folder per function. They run on Deno, not Node.

| Function             | Called from            | Caller                | Does                                                              |
| -------------------- | ---------------------- | --------------------- | ----------------------------------------------------------------- |
| `check-email`        | Login/signup routing   | Anyone (rate-limited) | Says whether an account exists for an email                       |
| `deactivate-account` | Profile → deactivate   | Logged-in user        | Deactivates the caller, drops their applications/open jobs        |
| `erase-account`      | Profile, erasure email | User or link holder   | Erases the account and what it holds                              |
| `apple-token`        | Sign in with Apple     | Logged-in user        | Keeps Apple's token for erasure to revoke ([Sign-in](sign-in.md)) |
| `report-content`     | Report buttons         | Logged-in user        | Files a report and emails the owner                               |
| `transcribe-audio`   | Job form, voice input  | Logged-in user        | Speech-to-text of the caller's upload ([Voice AI](voice-ai.md))   |
| `parse-job`          | Job form, voice input  | Logged-in user        | Transcript → job fields ([Voice AI](voice-ai.md))                 |
| `push-notify`        | A database trigger     | The database only     | Sends a new notification ([Notifications](notifications.md))      |
| `send-emails`        | `pg_cron`              | The database only     | Emails what's waiting ([Notifications](notifications.md))         |
| `email-unsubscribe`  | Email links, mail apps | Anyone with a token   | Turns off a type of email ([Notifications](notifications.md))     |

```
supabase/functions/
├── .env                 # third-party keys, gitignored
├── deno.json            # keeps Deno off the app's node_modules; lint config;
│                        # @inglorious/supabase usable the day it is published
├── _shared/
│   ├── email.ts         # Resend with Vaitu's sender, skipped on the local stack
│   └── supabase.ts      # admin(): the service-role client
└── <name>/index.ts      # one per function
```

Folders starting with `_` are never deployed as functions. The helpers every
function needs, such as `serve()`, `json()`, `env()` and `currentUser()`, come
from [`@inglorious/supabase/edge`](https://www.npmjs.com/package/@inglorious/supabase).

## Editor setup

1. `brew install deno`
2. Install the recommended VS Code extension `denoland.vscode-deno`
   (VS Code offers it on opening the repo) and reload the window.

`.vscode/settings.json` turns Deno on for `supabase/functions` only; the
rest of the repo keeps the normal TypeScript/ESLint setup. Without the
extension VS Code reports false errors such as `Cannot find name 'Deno'`.

## Secrets

Third-party keys go in `supabase/functions/.env` (see
[Voice AI](voice-ai.md), [Notifications](notifications.md) and
[Sign-in](sign-in.md#apple) for the values). The functions hot-reload it.

Don't put `SUPABASE_*` variables there: the CLI injects `SUPABASE_URL`,
`SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` of the local stack
itself and skips those lines with an `Env name cannot start with
SUPABASE_` warning. Local functions therefore always talk to the local
database. In production the platform injects them the same way.

## Run, check, test

```bash
pnpm edge                     # serve with hot reload and logs in the terminal
pnpm edge:check               # pin @inglorious/supabase, deno check + deno lint
pnpm test:integration         # includes the *.integration.test.js that call them
```

`pnpm edge:check` needs Deno installed. It first runs
`inglorious-supabase edge-imports`, which points every import of
`@inglorious/supabase/edge` at the installed version: Deno reads the imports,
not `package.json`, and `^0.18.0` never reaches 0.19. Run it after updating
`@inglorious/supabase`, then deploy the functions it changed.

`supabase start` already serves the functions, so `pnpm edge` is only needed
while editing one or to read its logs. The integration tests need the local
stack running.

`pnpm edge` takes the functions over from the stack, and stopping it takes
them away: from then on every call to `/functions/v1/` answers 503, and the
integration tests that call a function fail, until you start `pnpm edge`
again or restart the stack (`supabase stop && supabase start`).

## Adding a function

1. Create `supabase/functions/<name>/index.ts` from this skeleton. Don't use
   `supabase functions new`: it adds a per-function `deno.json` that replaces
   the shared one.

   ```ts
   import "jsr:@supabase/functions-js@2/edge-runtime.d.ts"

   import { STATUS_CODE } from "jsr:@std/http@1/status"
   import {
     currentUser,
     json,
     serve,
   } from "npm:@inglorious/supabase@^0.19.0/edge"

   import { admin } from "../_shared/supabase.ts"

   serve(
     async (req) => {
       const user = await currentUser(admin(), req)
       if (!user)
         return json({ error: "Not logged in" }, STATUS_CODE.Unauthorized)

       return json({ ok: true })
     },
     { fallbackError: "<name> failed" },
   )

   // support functions below the handler
   ```

   Lay it out like the others: imports, constants, the `serve()` handler,
   then the `function` declarations it uses. Status codes come from
   `STATUS_CODE`, other numbers get a named constant.

2. Call it from the app with `supabase.functions.invoke("<name>", { body })`.
3. Cover it with a `*.integration.test.js` next to its caller.
4. Add it to the table above and deploy it (see [Deploying](deploying.md)).

Changing what an existing function accepts or returns is a breaking change
for native builds already installed: see
[Releasing updates](releasing-updates.md#backend-changes).

## From a physical device

The app calls edge functions through Kong (`VITE_SUPABASE_URL` +
`/functions/v1/...`), so no extra setup is needed beyond a reachable
`VITE_SUPABASE_URL` — `supabase start` already serves `supabase/functions`.
If the app can't reach them, check in order:

1. Same Wi-Fi on computer and phone.
2. `.env.local` has **your** computer LAN IP, not `127.0.0.1` (unreachable
   from the phone) and not another dev's IP — then **rebuild**.
3. Quick check (proves LAN reachability) — same auto-derivation the
   app uses, so this rarely fails when 1–2 hold:

   ```bash
   # macOS / Linux (Windows: set $LAN_IP first, see Mobile)
   LAN_IP=$(ipconfig getifaddr en0)  # macOS
   # LAN_IP=$(hostname -I | awk '{print $1}')  # Linux

   curl -X POST http://$LAN_IP:54321/functions/v1/check-email \
     -H "apikey: $VITE_SUPABASE_ANON_KEY" -H "Content-Type: application/json" \
     -d '{"email":"giada@vaitu.local"}'
   # expect: {"exists":true}
   ```

Next: [Voice AI](voice-ai.md).
