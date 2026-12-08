# Estehlaky Web

A bilingual (Arabic RTL / English LTR) web client for the **Estehlaky API v1**, built with
Vite, React 19 and TypeScript (strict).

## Quick start

```bash
npm install
npm run dev              # development stage, http://localhost:3000
```

| Script                    | Stage       | What it does                                          |
| ------------------------- | ----------- | ----------------------------------------------------- |
| `npm run dev`             | development | Dev server, `/api` proxied to the backend             |
| `npm run dev:staging`     | staging     | Dev server using the staging settings                 |
| `npm run build`           | production  | Type-check, then build into `dist/`                   |
| `npm run build:staging`   | staging     | Type-check, then build into `dist-staging/`           |
| `npm run build:development` | development | Build into `dist-development/` (for a shared dev site) |
| `npm run preview[:staging]` | production / staging | Serve a built bundle locally            |
| `npm run typecheck` / `lint` | -        | Type-check only / ESLint                              |

## What is covered

Everything in the supplied OpenAPI spec (`v1_3d07b6`, which matches v1.1), except social sign-in (see below).

- **Auth**: sign in with email or phone, two-step sign-in (challenge + code), register,
  forgot / reset password with OTP.
- **Properties**: list, create, join with an invitation code, rename (with the `version`
  concurrency token), delete, leave.
- **Members**: list, change role (owner), remove (owner / manager rules), transfer ownership.
- **Invitations**: create a single-use code (shown once, with copy), list pending, cancel.
- **Account**: profile, email change (code to the new address), email / phone verification,
  password change, two-step sign-in on/off, signed-in devices, sign out everywhere, delete account.

- **Electricity** (new in v1.1), under each property's **Electricity** tab:
  - **Meters**: list and add (owner and managers). Prepaid or postpaid; the billing mode, unit and type are permanent, so
    the form says so and only offers the units that are valid for the chosen mode. Tier reset day (1 to 28) can be edited.
  - **Readings**: summary cards (latest balance or index, EGP balance, used since the previous reading, recharged this
    month), a trend chart, date filters, paging, add / edit / delete. Prepaid kWh-and-EGP meters ask for the EGP balance;
    postpaid meters get a "meter was reset" option.
  - **Recharges** (prepaid meters only): list, filter, add / edit / delete.
  - **Appliances**: name, category, estimated consumption, seasonal use and the "higher in season, by how much" pair.
  - **Permissions** follow the API: owners and managers manage meters and appliances and any entry; tenants add readings and
    recharges and edit or delete only their own; viewers read.
  - **Idempotency**: creating a reading or recharge sends the required `Idempotency-Key`. One key per user action, reused
    only when the same body is retried after a failure, so a double tap or a flaky network can never count money twice.
  - Numbers accept Arabic-Indic digits and a comma as the decimal mark; times are sent in ISO 8601 with an offset.

Role rules (who can invite / remove / rename) live in `src/lib/roles.ts`, so the UI only offers
actions the API will accept.

## Environments (development, staging, production)

Stages are Vite **modes**. Each script above passes `--mode`, and Vite loads these files in order, later ones winning:

| File | Committed | Purpose |
| --- | --- | --- |
| `.env` | yes | Defaults shared by every stage |
| `.env.development`, `.env.staging`, `.env.production` | yes | The settings of that stage |
| `.env.local`, `.env.<stage>.local` | **no** (git-ignored) | Your personal overrides |

Variables set in your CI or hosting pipeline also work, provided their names start with `VITE_`.
**Everything with the `VITE_` prefix is baked into the browser bundle and is public. Never put secrets in these files.**

| Variable | Meaning |
| --- | --- |
| `VITE_APP_ENV` | `development` \| `staging` \| `production`. Must match the mode, or the build fails (this stops a staging build picking up production values). |
| `VITE_API_BASE_URL` | API origin, no path, no trailing slash. Empty or `/` means same origin. **Required for staging and production**, and production must be `https`. |
| `VITE_SHOW_ENV_BADGE` | Show a stage badge in the UI. Default: on except in production. |
| `VITE_DEV_PROXY_TARGET` | Development only: where the dev server forwards `/api`. |

**Guard rails.** The rules live in `src/config/validateEnv.ts` and run in two places:

- **At build and dev-server start** (`vite.config.ts`): an invalid stage stops the build with a clear message. A copy-pasted
  placeholder such as `https://staging-api.example.com` is rejected too, so **`.env.staging` fails to build until you put
  your real staging URL in it**. That is deliberate.
- **In the browser** (`src/config/env.ts`): if a deployment is misconfigured, the app shows a "Configuration problem" screen
  instead of a blank page.

Other per-stage behaviour: non-production builds get `<meta name="robots" content="noindex">`, source maps are produced
outside production, the stage badge appears (hover it for the version), and each stage builds to its own folder
(`dist`, `dist-staging`, `dist-development`) so a deploy can never mix them up.

**Running against the right API**

- *Development*: leave `VITE_API_BASE_URL` empty. The Vite dev server (port 3000, the origin in the API's development CORS
  list) proxies `/api` to `VITE_DEV_PROXY_TARGET`, so no CORS setup is needed.
- *Dev server against staging*: create `.env.staging.local` with `VITE_API_BASE_URL=` and
  `VITE_DEV_PROXY_TARGET=https://<your staging api>`, then `npm run dev:staging`.
- *Deployed stages*: the browser calls the API directly, so the API must allow the app's origin
  (`Cors__AllowedOrigins__0=https://app-staging.example.com` with `Cors__AllowCredentials=true`, which the refresh cookie needs), or serve both
  behind one reverse proxy and use `VITE_API_BASE_URL=/`.
- *Each stage's own Content-Security-Policy* needs that stage's API origin in `connect-src`.

## Refresh-token cookie

The API owns the refresh token: it sets, rotates and deletes an HttpOnly cookie, and never returns the token to the app. The app
only makes sure the browser sends the cookie on the calls that need it. A browser stores, sends or deletes a cross-origin cookie only
when the request opts in with `credentials: 'include'`, so the app does that for these calls (`usesRefreshCookie` in
`src/api/client.ts`) and for nothing else:

| Call | What the API does with the cookie |
| --- | --- |
| `POST /auth/login`, `/auth/login/2fa`, `/auth/register`, `/auth/external/{provider}` | **Sets** it |
| `POST /auth/refresh` | **Reads** it, issues a new access token and **rotates** it (sets a new cookie) |
| `POST /auth/logout` | **Reads** it, revokes the session and **deletes** it |
| `POST /auth/logout-all`, `/auth/change-password`, `/auth/reset-password`, `POST /me/delete`, `POST /me/email/confirm` | End every session and **delete** it |

Those calls also carry `X-Requested-With: XMLHttpRequest`, the CSRF guard the API asks for when the cookie authorises refresh and
logout. Refresh and logout send no token in the body (refresh sends only the device id). Every other call authenticates with the
access token in the `Authorization` header and carries no credentials. After a call that deletes the cookie, the app also drops its
own "session exists" flag.

What must be true on the server and in your hosting:

1. **The API behaves as above** (the patch in `backend-refresh-cookie/` does; your own implementation just needs the same contract).
2. **The API allows the app's origin with credentials:** `Cors__AllowedOrigins__0=https://app.example.com` and
   `Cors__AllowCredentials=true`, with `RefreshCookie__Secure=true` outside local development.
3. **The app and the API are same-site** (`app.example.com` with `api.example.com`) or served from one origin
   (`VITE_API_BASE_URL=/`). On different sites browsers drop the cookie and people are signed out at random. The app warns in the
   console when it detects this. `*.runasp.net` is a public suffix, so two hosts there are *different sites*: attach a custom
   domain to the API before going to production.

Locally the dev server proxies `/api`, so everything is same-origin and the cookie works (use Chrome or Firefox; Safari does not
store `Secure` cookies on `http://localhost`).

**Troubleshooting:** if the console shows *"The API returned the refresh token in the response body"*, the API has not been updated:
sessions would end after 15 minutes because the app never stores that token. Deploy the backend change.

## Content-Security-Policy

The app has no inline scripts (the theme/language boot script is `public/boot.js`), so a strict policy works. Send this
header from wherever you host the files:

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline';
  img-src 'self' data:; font-src 'self' data:; connect-src 'self' https://YOUR-API-ORIGIN; object-src 'none';
  base-uri 'none'; form-action 'self'; frame-ancestors 'none'
```

(`style-src-attr` is needed for the inline `style` attributes on avatars and the dial. Drop the API origin from
`connect-src` if the API is served from the same origin.) Also run `npm audit` in CI and avoid third-party scripts.

## Architecture

```
src/
  api/          typed fetch client, DTOs, error parsing, one module per API area
  auth/         AuthProvider (session restore, sign in / out)
  components/   ui/ (design-system parts), layout/ (shell, auth layout, guards)
  features/     auth, properties, account  (pages + their TanStack Query hooks)
  i18n/         i18next setup; en.ts is the typed source of truth, ar.ts must match it
  lib/          roles, zod schemas, error to message mapping, formatters
  styles/       tokens.css, base.css, components.css
```

Decisions worth knowing:

- **Session handling.** The refresh token is **kept by the API in an HttpOnly cookie**: the app never sees, reads or stores it. The
  15-minute access token is kept in memory and mirrored to the tab's `sessionStorage`, so **a page reload does not refresh anything**:
  the app reuses the token and only asks `GET /me` who the user is. A refresh (which rotates the cookie) happens only when the
  stored token has expired or has under a minute left, when the API answers `401`, or when a new tab opens. A first visit makes no
  calls at all. The decision lives in `src/auth/bootstrap.ts`.
  The API makes refresh tokens single-use, so `refreshSession()` is single-flight (concurrent 401s and React StrictMode share one
  call). A rejected cookie signs the user out; a network failure, timeout or `429` does not. A refresh token left in
  `localStorage` by an earlier version is deleted on load.
  *Trade-off:* the access token is now readable by scripts in the tab for its 15-minute life (the refresh token still is not), which
  is why the Content-Security-Policy below matters.
- **Server state** is TanStack Query. Mutations invalidate `['properties']`, which refreshes every
  dependent list.
- **Forms** use react-hook-form + zod. Schemas are factories taking `t`, so validation messages follow the
  active language. Server `fieldErrors` are placed next to their inputs.
- **Errors** are mapped from the API's documented codes (`Auth.InvalidCredentials`, ...) to translated
  messages in `src/lib/errorMessage.ts`, with HTTP-status fallbacks.
- **RTL** is handled with CSS logical properties only (`margin-inline-start`, `inset-inline-end`, ...).
  Switching language flips `<html dir>` and the layout follows. Icons that imply direction use `.flip`.
- **Theming**: one set of tokens using `light-dark()`; light, dark and "follow system" with no flash
  (an inline script in `index.html` applies language and theme before first paint).
- **Accessibility**: native `<dialog>` (focus trap, Escape), keyboard-navigable menus, visible focus,
  labelled fields with `aria-describedby` errors, skip link, `prefers-reduced-motion` respected.

## Checked against the backend source

The client was verified against the .NET source rather than only the OpenAPI file. What that settled:

- **Errors** are RFC 7807 problem responses with a top-level `code`, plus `fieldErrors` (`field`, `code`, `message`) on
  validation failures. The client translates by code (`src/lib/errorMessage.ts`) and never shows the English message.
- **Enums are strings** (`"Owner"`, `"Manager"`, ...), not the integers in the OpenAPI file. The client accepts both and
  sends integers, which the API also accepts.
- **`PUT /me/profile` returns the user, not a token pair** as documented. The client accepts either shape.
- **Phone numbers** must match `^\+?[1-9]\d{7,14}$`. The client strips spaces and dashes and converts Egyptian local
  mobiles (`010...`) to `+20...` before sending.
- **Limits**: password 8 to 128, full name up to 200, property name up to 100.
- **Rate limiting**: auth endpoints (including refresh) allow 10 calls a minute per IP and answer `429` with no body.
  A `429` during session restore does not sign the user out. People behind one shared IP (an office, mobile carrier NAT)
  share that budget.
- **Idempotency**: create calls send an `Idempotency-Key` header, as the backend documents for create actions.
  No endpoint enforces it yet.
- **Phone-only sign-in on the 2FA step** works: the backend ignores an empty email when a phone is given.

## Backend issue to fix

`POST /auth/reset-password` validates `email` as a required valid address even when the person is resetting by phone
(`ResetPasswordValidator` applies `ValidEmail()` unconditionally), so **phone-based reset fails with a validation error**
while `forgot-password` accepts a phone. Mirror `ForgotPasswordValidator` (validate the email only when no phone is
given). Until then, password reset works by email only.

## Electricity: what to verify

The v1.1 backend source was not available, so electricity errors are handled by HTTP status (403, 404, 409 for a stale
`version`, 400 with field errors placed next to their inputs) rather than by code. If you share the backend, add its codes to
`src/api/errorCodes.ts` and `src/lib/errorMessage.ts` for more specific messages. `RegisterRequest.email` became nullable in
v1.1; the sign-up form still requires an email, which is always accepted.

## Not included

- **Google / Microsoft sign-in.** `authApi.external()` is implemented; adding the buttons needs the
  providers' client IDs and SDKs.
- **Tests.** Suggested first targets: `parseProblem`, `canRemoveMember` / `invitableRoles`, and the
  single-flight refresh in `api/client.ts`.
