// Every call goes to a relative /api/... path. next.config.js rewrites
// proxy that, server-side, to the Laravel backend — so from the browser's
// point of view this is always same-origin and the admin session cookie
// just works, no CORS, no CSRF token to carry.

async function request(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: { Accept: 'application/json', ...(options.headers || {}) },
    ...options,
  });

  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  return { ok: res.ok, status: res.status, body: body || {} };
}

export function apiGet(path) {
  return request(path, { method: 'GET' });
}

export function apiPost(path, data) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data || {}),
  });
}

export function apiDelete(path) {
  return request(path, { method: 'DELETE' });
}
