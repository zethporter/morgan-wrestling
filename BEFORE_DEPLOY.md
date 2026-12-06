# Before Deploy

One-time setup required before `.github/workflows/deploy.yml` can deploy an app
to Cloudflare Workers. Until these are done, the workflow will run and fail.

> Do not put real secret values in this file. It is committed to the repo.
> Values live in GitHub Actions secrets and Cloudflare Worker secrets only.

## Local development is separate

The values in `apps/*/.dev.vars` (and the `http://127.0.0.1` Turso URLs, token
`local`, and dummy Google credentials in the `*.example` files) are for local
development only. Never push them to the Worker. See "Local development" in the
root `README.md`.

**Auth schema migrations are not applied by deploys.** When the auth schema
changes (e.g. the `must_change_password` column and `rate_limit` table), run
`db:migrate` against the production auth database **before** merging to
`master`, because the deploy workflow ships the new code immediately and it
expects the new columns.

## Users, admins and lockout recovery

Sign-up is disabled and Google sign-in only works for existing accounts, so
**every account is created by an admin** (Users page -> Add user). There is no
self-service path in.

The auth database needs at least one active `admin`. The app stops an admin from
demoting, disabling or deleting themselves, so you can't lock yourself out from
the UI, but it can still happen (e.g. the only admin is deleted by hand, or
their password is lost). To recover, promote an existing user from the Turso
shell, against the **auth** database:

```sql
UPDATE user
SET role = 'admin', banned = 0, ban_reason = NULL, ban_expires = NULL
WHERE email = 'someone@example.com';
```

Then ask them to use "Force password reset" on themselves from another admin, or
sign in with Google if that account is linked.

**Empty production auth database** (no users at all): nobody can be created
through the app. Temporarily remove `disableImplicitSignUp: true` from the
Google provider in `packages/auth/src/config.ts`, deploy, sign in once with
Google, run the SQL above to make that account an admin, then restore the line
and redeploy. Do this only when the database really is empty.

Admin-created accounts get a generated temporary password and are flagged to
change it at first sign-in. The password is shown once in the dialog and never
stored or logged in plain text; if it is lost, use "Force password reset".

## How env vars are split

The build and the runtime need different things, and getting this backwards is
the usual cause of a green deploy that 500s on first request.

| Kind | Where it lives | Why |
| --- | --- | --- |
| `VITE_*` | GitHub Actions **variable** | Inlined into the client bundle at build time. Not secret — it ships to the browser. |
| Everything else | Cloudflare **Worker secret** | Read from `process.env` at runtime (`apps/*/src/env.ts`, `packages/auth/src/config.ts`). CI never sees these. |

`nodejs_compat` plus a `compatibility_date` of 2025-09-02 is what populates
`process.env` from the Worker's secrets — don't lower that date.

## 1. GitHub repo settings

Settings → Secrets and variables → Actions.

Secrets:

- `CLOUDFLARE_API_TOKEN` — scoped to **Workers Scripts: Edit** and
  **Account Settings: Read**. Add **Workers Routes: Edit** too if you attach a
  custom domain later.
- `CLOUDFLARE_ACCOUNT_ID`

Variables (not secrets):

- `VITE_APP_TITLE` — e.g. `Morgan Wrestling`

## 2. Push runtime secrets to the Worker

Done once per app, from your machine — not through CI.

Create `apps/admin/.env.production` with the production values. It is already
covered by `.gitignore`. It needs every server key in `apps/admin/.env.example`:

```
TURSO_CONNECTION_URL
TURSO_TOKEN
TURSO_BETTER_AUTH_CONNECTION_URL
TURSO_BETTER_AUTH_TOKEN
BETTER_AUTH_SECRET
BETTER_AUTH_URL
GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET
```

Then upload them:

```bash
cd apps/admin
grep -v '^#' .env.production | grep -v '^VITE_' | grep '=' \
  | jq -Rn '[inputs | split("=") | {(.[0]): (.[1:]|join("="))}] | add' \
  | bunx wrangler secret bulk
```

Confirm with `bunx wrangler secret list` (prints names, never values).

Use production Turso credentials here, and generate a `BETTER_AUTH_SECRET`
distinct from the local one — a dev secret in production means dev-signed
session cookies are valid against live data.

## 3. Set `BETTER_AUTH_URL` and the Google callback

The most likely first-deploy failure. `BETTER_AUTH_URL` is unset in local dev,
but better-auth builds its OAuth callback URLs from it, so in production it must
be the exact public origin with no trailing slash:

- `https://morgan-wrestling-admin.<your-subdomain>.workers.dev`, or your custom
  domain once one is attached

Then in the Google Cloud console, add the matching redirect URI to the OAuth
client:

- `<origin>/api/auth/callback/google`

If you later move the app to a custom domain, both of these have to change
together.

## 4. Merge to `master`

The workflow only triggers on pushes to `master`. Pushing a feature branch does
nothing — and neither trigger is reachable from one, because GitHub only shows
the `workflow_dispatch` **Run workflow** button for workflows that exist on the
default branch. Both the automatic and manual paths light up only once
`deploy.yml` is on `master`.

After that, the Actions tab has a **Run workflow** button with an app picker,
for manual redeploys.

## Also worth doing

- If the admin Worker was ever deployed under its old scaffold name
  `tanstack-start-app`, delete that Worker from the Cloudflare dashboard. The
  rename to `morgan-wrestling-admin` creates a new one and leaves the old
  running.

## Adding the next app

Worker secrets are per-Worker, so each new app repeats steps 2 and 3 with its
own values. In code, two edits to `.github/workflows/deploy.yml`:

1. Add a key under `filters` alongside `admin`, referencing the `*shared`
   anchor plus its own `apps/<name>/**`
2. Add the name to the `workflow_dispatch` `app` choice options

The deploy matrix picks it up from there. Give each app a distinct `name` in its
`wrangler.jsonc` — that name is the Worker's identity, and a duplicate would
overwrite a sibling app.
