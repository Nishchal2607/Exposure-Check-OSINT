<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\RateLimiter;

/**
 * JSON auth API — consumed by the Next.js frontend (session-cookie based).
 */
class AuthController extends Controller
{
    /** GET /api/session — does the browser hold an authenticated session? */
    public function session(Request $request): JsonResponse
    {
        return response()->json([
            'authenticated' => $request->session()->get('admin_authenticated') === true,
        ]);
    }

    /** POST /api/login */
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'password' => ['required', 'string'],
        ]);

        $key = 'login:' . $request->ip();
        if (RateLimiter::tooManyAttempts($key, 5)) {
            return response()->json([
                'ok' => false,
                'error' => 'Too many attempts — try again in ' . RateLimiter::availableIn($key) . ' seconds.',
            ], 429);
        }
        RateLimiter::hit($key, 300);

        $expected = (string) config('app.admin_password', '');
        if ($expected === '' || !hash_equals($expected, (string) $credentials['password'])) {
            return response()->json(['ok' => false, 'error' => 'Incorrect password.'], 401);
        }

        RateLimiter::clear($key);
        $request->session()->regenerate();
        $request->session()->put('admin_authenticated', true);

        return response()->json(['ok' => true]);
    }

    /** POST /api/logout */
    public function logout(Request $request): JsonResponse
    {
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['ok' => true]);
    }
}
