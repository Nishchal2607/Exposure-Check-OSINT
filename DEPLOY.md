# Deploying Exposure-Check-OSINT

Two ways to put this on a real server. Pick one.

## Option A — Docker Compose (recommended, one command)

Needs only Docker + Docker Compose on the server.

```bash
cp .env.example .env
nano .env                       # set ADMIN_PASSWORD, APP_URL, FRONTEND_URL
docker compose up -d --build
```

That builds and starts two containers:

- `exposure-check-osint-backend` — the Laravel API (internal only, not
  published to the host)
- `exposure-check-osint-frontend` — the Next.js app, published on
  `${WEB_PORT:-3000}`

Put your own TLS-terminating reverse proxy in front of port 3000 (Nginx,
Caddy, or Traefik). A ready-made Nginx vhost for this is in
`deploy/nginx/exposure-check-osint.conf` — just change `proxy_pass` from
`127.0.0.1:3000` to wherever the frontend container is published, and
`server_name` to your domain, then run Certbot against it:

```bash
sudo cp deploy/nginx/exposure-check-osint.conf /etc/nginx/sites-available/
sudo ln -s /etc/nginx/sites-available/exposure-check-osint.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d yourdomain.com
```

To upgrade later: `git pull` (or re-copy new source), then
`docker compose up -d --build`. The sqlite database, `.env`, and logo
cache all live in the `ec-storage` named volume and survive rebuilds.

## Option B — bare metal (no Docker), Nginx + systemd

For servers where Docker isn't available or wanted.

**1. Backend** — simplest is still to run its existing, already
production-hardened Docker image, just without Compose, bound to
localhost only:

```bash
cd backend
docker build -t exposure-check-osint-backend -f docker/Dockerfile .
docker run -d --name exposure-check-osint-backend --restart unless-stopped \
  -p 127.0.0.1:8080:80 \
  -e APP_ENV=production -e APP_DEBUG=false -e ADMIN_PASSWORD=change-me \
  -v ec-storage:/var/www/html/storage \
  exposure-check-osint-backend
```

(If you truly want no Docker at all for the backend either, it's a
standard Laravel 12 app — `composer install --no-dev`, point php-fpm +
an Nginx vhost at `backend/public`, run `php artisan migrate --force`.
Nothing about the backend's own runtime requirements changed in this
conversion, only its view layer, so any guide for deploying Laravel on
Nginx/php-fpm applies as-is.)

**2. Frontend** — build once, then run the standalone server under
systemd:

```bash
cd frontend
npm ci
npm run build                 # creates .next/standalone (output:'standalone')
cp -r public .next/standalone/public
cp -r .next/static .next/standalone/.next/static
sudo mkdir -p /opt/exposure-check-osint
sudo cp -r .next/standalone /opt/exposure-check-osint/frontend
sudo cp ../deploy/systemd/exposure-check-frontend.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now exposure-check-frontend
```

Edit `/etc/systemd/system/exposure-check-frontend.service` first if your
paths or the backend's address differ from the defaults (`WorkingDirectory`
and `API_BASE_URL`).

**3. Public entry point** — `deploy/nginx/exposure-check-osint.conf`
terminates TLS and proxies everything to the frontend on `127.0.0.1:3000`
(which, server-side, forwards `/api/*` etc. to the backend at
`API_BASE_URL`). Install it exactly as shown in Option A's Nginx step.

```bash
sudo cp deploy/nginx/exposure-check-osint.conf /etc/nginx/sites-available/
sudo ln -s /etc/nginx/sites-available/exposure-check-osint.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d yourdomain.com
```

### To redeploy after a code change (Option B)

```bash
# backend
cd backend && docker build -t exposure-check-osint-backend -f docker/Dockerfile . \
  && docker stop exposure-check-osint-backend && docker rm exposure-check-osint-backend \
  && docker run -d --name exposure-check-osint-backend --restart unless-stopped \
     -p 127.0.0.1:8080:80 -v ec-storage:/var/www/html/storage exposure-check-osint-backend

# frontend
cd frontend && npm run build \
  && cp -r public .next/standalone/public && cp -r .next/static .next/standalone/.next/static \
  && sudo rsync -a --delete .next/standalone/ /opt/exposure-check-osint/frontend/ \
  && sudo systemctl restart exposure-check-frontend
```

## Checklist either way

- [ ] `ADMIN_PASSWORD` set to something real (not the placeholder)
- [ ] Backend is **not** reachable from the public internet directly —
      only through the frontend's proxy
- [ ] TLS is on (Certbot, or your own certs) before you put a real
      password behind this
- [ ] `ec-storage` (Option A) or the backend's own storage volume
      (Option B) is on persistent disk, not ephemeral container storage
