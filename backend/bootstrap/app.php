<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->alias([
            'licensed' => \App\Http\Middleware\EnsureCommunityLicensed::class,
            'admin' => \App\Http\Middleware\EnsureAdmin::class,
        ]);

        // Pure JSON API now (no Blade forms left to embed a CSRF token) —
        // the "admin" middleware's session-cookie check plus SameSite=Lax
        // is what guards every state-changing /api/* route instead.
        $middleware->validateCsrfTokens(except: ['api/*']);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
