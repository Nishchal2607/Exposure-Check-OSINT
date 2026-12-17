# 🛡️ Exposure-Check-OSINT

**A self-hosted, privacy-preserving tool that checks how exposed an email, username, phone number, password, domain, or IP address really is — using 26 free, keyless OSINT sources, with zero API keys, zero accounts, and zero data handed to a third party.**

<p>
  <img alt="License" src="https://img.shields.io/badge/license-Apache--2.0-blue">
  <img alt="Backend" src="https://img.shields.io/badge/backend-Laravel%2012%20%2F%20PHP%208.4-F05340">
  <img alt="Frontend" src="https://img.shields.io/badge/frontend-Next.js%2014%20%2F%20React%2018-000000">
  <img alt="Self-hosted" src="https://img.shields.io/badge/deployment-self--hosted-22D3EE">
  <img alt="No AI" src="https://img.shields.io/badge/AI-none%20used-lightgrey">
</p>

![Exposure Check running against a real identifier](assets/images/screenshot-check-results.png)

---

## Table of Contents

- [What is this?](#what-is-this)
- [Why it exists](#why-it-exists)
- [Features](#features)
- [How it works](#how-it-works)
  - [System architecture](#system-architecture)
  - [The six-stage check pipeline](#the-six-stage-check-pipeline)
  - [Source taxonomy — all 26 sources](#source-taxonomy--all-26-sources)
  - [Privacy-preserving password checking (k-anonymity)](#privacy-preserving-password-checking-k-anonymity)
  - [Exposure scoring algorithm](#exposure-scoring-algorithm)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
  - [Option A — Docker Compose (recommended)](#option-a--docker-compose-recommended)
  - [Option B — run it manually](#option-b--run-it-manually)
- [Configuration](#configuration)
- [Deploying to a real server](#deploying-to-a-real-server)
- [Project structure](#project-structure)
- [API overview](#api-overview)
- [Privacy & data handling](#privacy--data-handling)
- [Limitations](#limitations)
- [Roadmap / future scope](#roadmap--future-scope)
- [Contributing](#contributing)
- [License](#license)
- [References & acknowledgments](#references--acknowledgments)

---

## What is this?

Exposure-Check-OSINT is a personal digital-exposure checker — think of it as a private, self-hosted
cousin of "Have I Been Pwned," except it checks far more than breaches, and nothing you check ever
leaves infrastructure you control.

Type in an **email, username, phone number, password, domain, or IP address**, and the system
queries **26 independent, free OSINT (Open-Source Intelligence) sources in parallel** — breach
databases, infostealer-malware logs, cross-platform username enumeration, email validity checks,
IP/domain reputation, and infrastructure reconnaissance — then combines the results into a single
**0–100 exposure score** with a full breakdown of exactly which sources flagged something and why.

## Why it exists

Submitting your email or password to a random "exposure checker" website is itself an act of
exposure — that service now has a record of what you checked, when, and from where. This project
exists to remove that trust requirement entirely:

- **No account, no API key, no subscription** — every one of the 26 sources is free and keyless.
- **Self-hosted** — you run the whole stack (frontend + backend + database) on your own server.
- **Password checks never transmit your password** — not even hashed in full (see
  [k-anonymity](#privacy-preserving-password-checking-k-anonymity) below).
- **Honest scoring** — a source that's temporarily down is shown as *unavailable*, never silently
  counted as "clean."

## Features

- ✅ Check **6 identifier types**: email, username, phone, password, domain, IP
- ✅ **26 OSINT sources**, queried in parallel in a single request pool (not one-by-one)
- ✅ Cross-platform **username enumeration across 285 sites** (two independent registries)
- ✅ **k-anonymity password checking** — your password and its full hash never leave your browser
- ✅ A single **0–100 exposure score**, with per-source severity (critical / high / medium / low)
- ✅ Full **check history**, with per-check delete and bulk purge
- ✅ **JSON / CSV export** and a clean, printable report page
- ✅ Per-source **enable/disable toggles**, quota, and cache settings — no code changes needed
- ✅ Ships with **Docker Compose** for a one-command deploy, or a documented bare-metal path
- ✅ **No AI involved anywhere** in the checking or scoring logic — pure deterministic aggregation

## How it works

### System architecture

The system is a clean two-tier app: a **Next.js/React frontend** (what you interact with) and a
**Laravel/PHP backend** (a pure JSON API that does all the actual OSINT querying, scoring, and
storage). The frontend never talks to the 26 external sources directly — only the backend does.

![System architecture diagram](assets/images/architecture.png)

```
Browser  →  Next.js / React Frontend  →  Laravel Backend (JSON API)  →  SQLite Database
                                                   │
                                                   ▼
                                   26 Keyless OSINT Source Adapters
                     (Stealer/Breach · Profile/Footprint · Email Intel ·
                              Reputation · Infrastructure)
```

### The six-stage check pipeline

Every single check — regardless of type — goes through the same six stages:

![Six-stage check pipeline](assets/images/pipeline.png)

1. **Validate & normalize** the submitted identifier against a per-type grammar (so garbage input
   never reaches a third-party API).
2. **Cache lookup** — an identical check run within the last 30 minutes returns instantly, with zero
   external requests.
3. **Source selection** — only sources that support this check type *and* aren't disabled in
   Settings are used.
4. **Parallel request pool** — every selected source's HTTP request fires at once, inside one
   bounded-latency pool. This is why a check with ~18 applicable sources still completes in a few
   seconds instead of 18× that.
5. **Isolated parsing** — each source parses only its own response. If one source's parser throws
   an error, *only that card* shows "unavailable" — it cannot crash the whole check.
6. **Score & persist** — results are grouped by category, an additive severity-weighted score is
   computed, and a sanitized record is saved (see [Privacy & data handling](#privacy--data-handling)).

### Source taxonomy — all 26 sources

Every source is **free, public, and keyless** — no API key or account needed for any of them.

| Category | Sources |
|---|---|
| **Stealer / Breach** | Hudson Rock (stealer-malware logs), XposedOrNot, ProxyNova COMB, Pwned Passwords (HIBP), LeakLens |
| **Profile / Footprint** | Maigret (200 sites), Site Probe (85 sites), Gravatar, GitHub Public, GitHub Commit Email, Bluesky, Keybase, Hacker News |
| **Email Intelligence** | Disify, Kickbox, Facha, Mailcheck.ai, Presend |
| **Reputation** | ipapi.is, DNSBL (Spamhaus/SpamCop/Barracuda), Disposable-Email blocklist, Phone Validity |
| **Infrastructure** | crt.sh (+ Cert Spotter backup), RDAP, Shodan InternetDB, Bot CIDR |

<details>
<summary><strong>What each category actually checks</strong> (click to expand)</summary>

- **Stealer / Breach** — Has this identifier shown up in malware-stealer infection logs, named public
  data breaches, or a leaked-credential corpus? Pwned Passwords checks *password* breach status
  specifically, via k-anonymity (see below).
- **Profile / Footprint** — Does an account with this username exist on any of ~285 assessed sites?
  Is there a public Gravatar profile, GitHub account, or public commits authored with this email?
- **Email Intelligence** — Is this a disposable/temp-mail address (checked by three independent
  classifiers for corroboration)? Is the mail domain's MX/SPF/DKIM/DMARC posture healthy?
- **Reputation** — Is this IP a VPN/proxy/Tor/datacenter exit, or listed on a spam blocklist? Is this
  phone number validly formatted for its claimed country?
- **Infrastructure** — What subdomains has this domain ever had a TLS certificate issued for
  (via Certificate Transparency logs)? What's the domain's registration data? What open ports or
  known CVEs does this IP have (via Shodan)?

</details>

### Privacy-preserving password checking (k-anonymity)

This is the part the whole project is built around. When you check a password, **it never leaves
your browser — not even hashed in full.**

![k-anonymity password check flow](assets/images/k-anonymity.png)

1. Your browser computes a **SHA-1 hash** of the password locally, using the Web Crypto API.
2. Only the **first 5 hex characters** of that 40-character hash are sent to the server.
3. The server asks the breach-hash API for **every hash in the world sharing that 5-character
   prefix** — typically hundreds of unrelated candidates — and sends the whole list back.
4. **Your browser** compares its own full hash against that list and tells you if there's a match.

The server never sees enough of your password's hash to identify it — only "something starting
with these 5 characters," shared by hundreds of other unrelated passwords. This is the same
technique popularized by Troy Hunt's Pwned Passwords service, academically formalized as
k-anonymity (Sweeney, 2002) and validated at Google scale (Thomas et al., USENIX Security 2019).

### Exposure scoring algorithm

For every check type *except* password, each source's result contributes a fixed penalty based on
severity:

| Severity | Penalty |
|---|---|
| Critical | −40 |
| High | −25 |
| Medium | −12 |
| Low | −5 |
| Info / Clean | 0 |

```
score = max( 0,  100 − Σ w(σᵢ) )      for every source i that returned a hit
```

Two honesty rules are baked in:

- The score is only computed when **at least one source actually responded**. Total source
  unavailability is reported as *"not assessed,"* never defaulted to a clean 100.
- A **coverage** figure (sources assessed ÷ sources supported) is always shown next to the score,
  so a high score from broad checking is never confused with a high score from sources simply
  being down.

## Screenshots

| | |
|---|---|
| **Sign-in** ![Login](assets/images/screenshot-login.png) | **Check History** ![History](assets/images/screenshot-history.png) |
| **Settings** ![Settings](assets/images/screenshot-settings.png) | **Live Check Result** *(see top of page)* |

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), React 18, plain hand-written CSS, Web Cryptography API |
| Backend | PHP 8.4, Laravel 12, JSON REST API, Guzzle HTTP connection pooling |
| Data & DevOps | SQLite, Docker & Docker Compose, Nginx reverse proxy |

No Tailwind, no component library, no ORM-magic beyond Laravel's own — kept deliberately simple
so the whole stack is easy to audit.

## Getting started

### Option A — Docker Compose (recommended)

```bash
git clone https://github.com/nishanthsr07/Exposure-Check-OSINT.git
cd Exposure-Check-OSINT
cp .env.example .env
# edit .env — set ADMIN_PASSWORD to something real
docker compose up -d --build
```

Open **http://localhost:3000** and sign in with the `ADMIN_PASSWORD` you set. Only the frontend's
port is published — the backend is reachable solely on the internal Docker network.

### Option B — run it manually

**Backend:**
```bash
cd backend
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate
php artisan serve --port=8080
```
Set `ADMIN_PASSWORD` in `backend/.env` before starting.

**Frontend:**
```bash
cd frontend
cp .env.local.example .env.local
npm install
npm run dev
```

Open **http://localhost:3000**.

## Configuration

| Variable | Where | Purpose |
|---|---|---|
| `ADMIN_PASSWORD` | `backend/.env` | The single admin sign-in password. Required. |
| `API_BASE_URL` | `frontend/.env.local` or build-time env | The backend's URL. **Must be set at *build* time** for production (Next.js bakes rewrite destinations into the build — see [Deploying to a real server](#deploying-to-a-real-server)). |
| `FRONTEND_URL` | `backend/.env` | Used only by the CORS fallback config; irrelevant if you use the default rewrite-proxy setup. |
| Daily check limit / burst limit / cache TTL | Settings page (in-app) | Protects the free upstream sources from being hammered; editable without touching code. |

> **⚠️ Common gotcha:** `frontend/next.config.js` resolves its backend-proxy destination **at build
> time**, not at container start. If you deploy the frontend somewhere (e.g. Vercel) without setting
> `API_BASE_URL` *before* `npm run build` runs, every API call will silently point at the wrong
> (default/fallback) address. Always set it before building, not just before running.

## Deploying to a real server

Two documented paths (both covered in detail in `DEPLOY.md`):

1. **Docker Compose** — one command brings up both containers; a provided Nginx vhost
   (`deploy/nginx/`) adds TLS via Certbot.
2. **Bare metal** — run the backend's existing Docker image standalone, the frontend via a
   `systemd` unit (`deploy/systemd/exposure-check-frontend.service`), with your own Nginx as the
   public TLS entry point.

**Free-tier hosting note:** this app fires all 26 sources' requests in parallel per check. On very
constrained free-tier hosts (e.g. Render's free plan, Oracle's smallest instances), limited CPU/RAM
can cause some of those parallel connections to fail together, surfacing as several sources showing
"unavailable" at once. This is an infrastructure constraint, not a bug in the checking logic.

## Project structure

```
Exposure-Check-OSINT/
├── backend/                         Laravel 12 app — pure JSON API
│   ├── app/
│   │   ├── Http/Controllers/        Auth, Dashboard, Settings, License, Check, Export, Asset
│   │   ├── Http/Middleware/         EnsureAdmin, EnsureCommunityLicensed
│   │   ├── Modules/Osint/
│   │   │   ├── OsintCheckService.php    Orchestrator: pooling, scoring, caching
│   │   │   └── Sources/                 26 source adapter classes
│   │   ├── Models/                  ExposureCheck, CommunityLicense, Setting
│   │   └── Services/                SettingsService, CommunityLicenseService
│   ├── routes/web.php               All /api/* routes + asset/export routes
│   └── docker/                      Dockerfile + docker-compose.yml for the backend alone
├── frontend/                        Next.js 14 / React 18 app
│   ├── app/
│   │   ├── login/                   Public sign-in page
│   │   ├── (app)/                   Auth-gated pages (check, history, settings, license)
│   │   └── report/[id]/             Standalone printable report page
│   ├── components/                  Nav, AuthGuard, Gauge, SourceCard, AccountTile
│   ├── lib/api.js                   Shared fetch wrapper
│   └── next.config.js               Rewrites /api/* etc. to the backend (build-time!)
├── deploy/
│   ├── nginx/                       Reverse-proxy vhost for a non-Docker deploy
│   └── systemd/                     systemd unit for running the frontend without Docker
├── docker-compose.yml                Root compose: runs backend + frontend together
└── DEPLOY.md                        Full deployment walkthrough (both paths)
```

## API overview

The backend exposes a small JSON API (session-cookie authenticated via the `admin` middleware,
except where noted):

| Method & Path | Purpose |
|---|---|
| `GET /api/session` | *Public.* Check if the current session is authenticated. |
| `POST /api/login` | *Public.* Sign in with the admin password. |
| `POST /api/logout` | Sign out. |
| `GET /api/dashboard` | Bootstrap data for the check page (stats, source list, detected type). |
| `POST /api/check` | Run a new check. Rate-limited and quota-counted. |
| `GET /api/history` | List past checks, optionally filtered by type. |
| `DELETE /api/history/{id}` | Delete one stored check. |
| `POST /api/history/purge` | Delete all stored checks. |
| `GET /api/report/{id}` | Fetch one stored check's full detail (for the report page). |
| `GET /api/settings` / `POST /api/settings` | Read/update quotas, cache TTL, and per-source toggles. |
| `GET /api/license` / `POST /api/license/activate` / `.../deactivate` | Optional, free Community license — not DRM, see below. |
| `GET /report/{id}/export/{json\|csv}` | Download a stored check as a file. |
| `GET /osint-logo/{key}` / `GET /osint-avatar/gravatar/{hash}` | Cached image proxy for result-card logos/avatars. |

## Privacy & data handling

- **Identifiers are never stored in plaintext** — only a salted SHA-256 hash (for dedup) and a
  masked display string (`j***e@gmail.com`) are kept.
- **Password checks store nothing server-side** — the match happens entirely in the browser, so
  there's no server-side result to even store.
- **Leaked credential pairs are sanitized before storage** — the one source category that can
  return actual leaked username/password pairs for *your own* identifier is stripped of that raw
  material before anything touches the database.
- **Stealer-log results omit third-party-identifying details** — infected-machine names/IPs
  belonging to a possibly shared device are not surfaced, only aggregate counts and dates.
- You can delete any single check, or purge everything, at any time from the History page.

## Limitations

- Free, keyless sources have tighter and less predictable rate limits than paid alternatives.
- The exposure score is a **lower bound**, not an exhaustive measurement — it deliberately excludes
  paid/authenticated intelligence feeds.
- The ~285 site-specific username-probe rules need periodic re-verification as target sites change.
- **Single-admin by design** — this is not a multi-tenant SaaS product.
- Not intended for investigating third parties without their knowledge or consent — this is a
  self-exposure checking tool.

## Roadmap / future scope

- [ ] Harden every source adapter with a consistent `instanceof Response` guard on pooled results
      (a real production bug was found and fixed in `SiteProbeSource.php` for exactly this reason).
- [ ] Empirically measure per-source availability/latency over an extended period.
- [ ] Confidence-weighted scoring based on each source's historical reliability.
- [ ] Multi-user / role-based access for team or organizational use.
- [ ] Scheduled, recurring checks with change notifications.

## Contributing

Issues and pull requests are welcome. Since every source adapter follows the same
`requests()` / `parse()` contract (see `app/Modules/Osint/Sources/`), adding a new keyless OSINT
source is usually a self-contained, single-file change.

## License

Apache-2.0. See `LICENSE` for details.

## References & acknowledgments

- L. Sweeney, "k-Anonymity: A Model for Protecting Privacy," *Int. J. Uncertainty, Fuzziness and
  Knowledge-Based Systems*, vol. 10, no. 5, pp. 557–570, 2002.
- K. Thomas et al., "Protecting Accounts from Credential Stuffing with Password Breach Alerting,"
  *Proc. 28th USENIX Security Symposium*, 2019.
- B. Laurie, A. Langley, E. Kasper, "Certificate Transparency," RFC 6962, IETF, 2013.
- Thanks to every maintainer of the 26 free, keyless OSINT services this project depends on, and to
  the open-source communities behind Laravel, Next.js, and React.

---

<p align="center"><sub>Self-hosted · Keyless sources · No AI · Results stay on your own server</sub></p>
