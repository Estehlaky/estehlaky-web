# Estehlaky Web · Notifications and planning

## Choose a package

- **estehlaky-web.zip** contains the complete Vite and React project, including the new tests and lockfile.
- **estehlaky-web.patch** applies to the root of the uploaded web source with `git apply --whitespace=nowarn estehlaky-web.patch`. Use this or the full source ZIP.
- **web-static.zip** contains the tested production assets built with `VITE_API_BASE_URL=/`. Extract the contents to a static web root. The site requires the reverse proxy rules below.

The backend is the previously supplied Estehlaky-Planning version. No .NET source or database schema was changed for this web release. Initialize that backend once if needed to apply the migrations and seed NotificationSender. The original public environment settings are preserved in the web source. Verify them before building for deployment.

## Local development

Use Node 24 and npm. Run these commands from the web project directory.

```sh
npm ci
npm run dev
```

Open https://localhost:5173. The uploaded development settings target https://localhost:7891 directly. Start Estehlaky.API there, trust both development certificates and allow the web origin in the API CORS settings with credentials. The development plugin uses mkcert and may need permission to install its local CA. Vite preview does not install a certificate.

For a proxy, set both variables in .env.development.local. Use the URL of the intended backend and make sure Node trusts its certificate.

```dotenv
VITE_API_BASE_URL=/
VITE_DEV_PROXY_TARGET=https://localhost:7891
```

Do not leave the original hosted proxy target in use when testing locally with a blank API origin. Refresh cookies must work on your chosen site. The API should issue Secure cookies outside isolated local tests.

## Verify and build

```sh
npm test
npm run lint
npm run build
```

The build writes dist using .env.production. For a separate API host set VITE_API_BASE_URL to the HTTPS API origin in .env.production.local before building. Host the app and API on the same site to support refresh cookies. The API must allow the web origin, credentialed auth requests and SignalR request headers. No API key, Firebase server credential or other private secret belongs in VITE_ variables.

## Hosting the static ZIP

Serve the site over HTTPS. Forward /api/ and /hubs/ to the API before applying any SPA fallback. Preserve Authorization, Set-Cookie, query strings, methods and request bodies. Set the proxy read timeout above the SignalR long-poll duration, for example 120 seconds. Serve existing files normally and rewrite remaining navigation paths to /index.html. Do not open the HTML through file://. A static-only host without a proxy should use the separate-origin source build instead.

## Feature map

| Web page | Supported workflow |
| --- | --- |
| /notifications/inbox | Unread badge, all/unread views, paging, item details, read one or all, dismiss and open local links. |
| /notifications/preferences | Categories, mobile push preference, UTC quiet hours, digests, low balance thresholds and property/meter overrides. |
| /notifications/send | Individual, role, utility and broadcast audiences. Default and Arabic content, reusable templates, priority, local scheduling, internal links and confirmation. |
| /notifications/history | Delivery counts, read percentages and pending cancellation. Delegates see their own history. Admins see all. |
| /admin/roles | Select NotificationSender, find an account, grant or remove membership. Admins also have send access. The API rechecks it on each request. |
| /planning | Monthly EGP limits, allocations, threshold selection, six months of history, cost projections, efficiency, previous consumption, balance days, appliance estimates and tier savings. |
| /account/profile | Copy your account ID to share with someone inviting you to a property. |
| Property invitations | Enter an optional recipient ID to bind the invitation to one user. Share the generated code privately. |

The inbox uses SignalR at /hubs/notifications over authenticated long polling, with periodic refresh as fallback. The browser can change the mobile push preference. Registration and removal API methods are provided for FCM-enabled clients. This release does not request browser push permission or bundle Firebase credentials. Audit export requires an integration API key and stays outside the browser. The admin audit log remains available.

Budgets are personal and run by UTC calendar month. Property allocations must fit inside the property total. Missing estimates appear as a dash. Appliance usage is estimated from energy inputs. The monthly planning panel is separate from the older per-meter billing cycle limit.

## Verification

The release was checked against a local instance of the Planning API with isolated SQL Server and Chromium. Checks included admin and delegated sender flows, Arabic templates, notification delivery in a second session, details, read and dismiss, changing preferences, saving a property budget, meter forecasts, targeted invitations and 390-pixel English and Arabic layouts. Production hosting and real mobile delivery were not exercised. The lint run reports three existing React Fast Refresh warnings. Vite reports a large main chunk and removes an unsupported annotation in a Zod dependency.
