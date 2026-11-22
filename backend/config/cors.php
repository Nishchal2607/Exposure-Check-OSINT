<?php

declare(strict_types=1);

/*
|--------------------------------------------------------------------------
| Cross-Origin Resource Sharing (CORS)
|--------------------------------------------------------------------------
|
| Only needed if the Next.js frontend calls this API directly from the
| browser (cross-origin fetch) instead of proxying through Next's own
| rewrites (the default setup documented in /frontend/README — which needs
| no CORS at all, since the browser then only ever talks to one origin).
| Kept here so a direct-fetch deployment (frontend and backend on different
| public domains) still works: set FRONTEND_URL in backend/.env.
|
*/

return [
    'paths' => ['api/*', 'osint-logo/*', 'osint-avatar/*', 'report/*/export/*'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_filter([env('FRONTEND_URL', 'http://localhost:3000')]),

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    // Must be true so the admin session cookie is sent/read cross-origin.
    'supports_credentials' => true,
];
