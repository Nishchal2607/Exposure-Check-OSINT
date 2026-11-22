# Exposure-Check-OSINT — Next.js / React frontend

The original project served its UI as server-rendered Laravel Blade views
(plus some inline `<script>` blocks). This version splits it into two
pieces:

```
backend/    Laravel app — unchanged business logic, now a pure JSON API
            (+ two binary routes for file downloads and logo images).
frontend/   New Next.js 14 (App Router) + React 18 app. No other UI
            framework or component library — plain React state/hooks and
            hand-written CSS (ported 1:1 from the original design).
```

Every page from the original app has a React equivalent:

| Old Blade view         | New Next.js route           |
|-------------------------|------------------------------|
| `login.blade.php`       | `frontend/app/login`         |
| `dashboard.blade.php`   | `frontend/app/(app)/page.js` (`/`) |
| `history.blade.php`     | `frontend/app/(app)/history` |
| `settings.blade.php`    | `frontend/app/(app)/settings`|
| `license.blade.php`     | `frontend/app/(app)/license` |
| `report.blade.php`      | `frontend/app/report/[id]`   |

All check/report/history/settings/license logic still lives in `backend/`
(PHP controllers, services, the 26 OSINT source adapters, the database) —
only the **presentation layer** changed. The backend's `/api/check`
endpoint and its business logic were not touched.

## What changed in the backend (and why)

The old Blade pages (login, history, settings, license, dashboard) worked
by rendering HTML + a CSRF token and posting plain HTML forms. A React
frontend can't do that, so each of those pages got a small JSON twin:

- `AuthController`, `DashboardController`, `SettingsController`,
  `LicenseController` each gained `session`/`index`/`history`/`report`/
  etc. methods that return JSON instead of a `view(...)`.
- `routes/web.php` now exposes those under `/api/...` (see that file for
  the full list) instead of the old HTML routes.
- `EnsureAdmin` now always answers a signed-out request with `401 JSON`
  (there's no server-rendered login page left for it to redirect to —
  the Next.js app owns that redirect instead).
- CSRF verification is exempted for `/api/*` (`bootstrap/app.php`) since
  there's no Blade form left to embed a token in; the admin session
  cookie (`SameSite=Lax`) plus the existing rate limiting is what guards
  those routes now, same as Laravel's own Sanctum SPA pattern.
- `resources/views/` is now empty — nothing renders HTML anymore.
- `CheckController`, `ExportController`, `AssetController`, every model,
  service, and OSINT source adapter are **unchanged**.

## Running it

**Backend (Laravel, unchanged runtime requirements — PHP 8.4):**

```bash
cd backend
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate
php artisan serve --port=8080
```

(Or use `backend/docker/docker-compose.yml` / `backend/install.sh` as
before — nothing about the Docker image changed.)

**Frontend (Next.js):**

```bash
cd frontend
cp .env.local.example .env.local   # API_BASE_URL defaults to http://localhost:8080
npm install
npm run dev     # http://localhost:3000
```

Open `http://localhost:3000` and sign in with the backend's
`ADMIN_PASSWORD`.

### How the two talk to each other

`frontend/next.config.js` rewrites `/api/*`, `/osint-logo/*`,
`/osint-avatar/*` and `/report/:id/export/:format` to the backend
(`API_BASE_URL`). That means the **browser only ever talks to the Next.js
origin** — no CORS setup is needed, and the Laravel session cookie just
works since every request looks same-origin to the browser. This is the
default and recommended mode.

If you'd rather point the frontend at a backend fetched directly by the
browser (different public domains), a `backend/config/cors.php` is
included as a fallback — set `FRONTEND_URL` in `backend/.env` and, for
cross-*domain* (not just cross-port) deployments, also set
`SESSION_SAME_SITE=none` and `SESSION_SECURE_COOKIE=true` so the cookie
still travels with the request.

### Production build

```bash
cd frontend
npm run build
API_BASE_URL=https://your-backend-host npm start
```

## Notes

- No Tailwind, no Alpine.js, no UI kit — the frontend is plain
  `next`/`react`/`react-dom` only, matching the original's own
  dependency-free styling approach (one hand-written stylesheet,
  `frontend/app/globals.css`, ported line-for-line from the old layout's
  `<style>` block).
- The password-check flow is identical to before: SHA-1 hashing and the
  k-anonymity suffix match happen in the browser (`frontend/app/(app)/page.js`);
  only a 5-character hash prefix is ever sent to the backend.
- `frontend/app/report/[id]` intentionally sits outside the main `(app)`
  layout (no nav bar) so it still prints the same clean, full-width
  report the original `report.blade.php` produced.
