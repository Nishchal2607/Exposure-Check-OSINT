<?php

declare(strict_types=1);

use App\Http\Controllers\AssetController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CheckController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\ExportController;
use App\Http\Controllers\LicenseController;
use App\Http\Controllers\SettingsController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Exposure-Check-OSINT — single-admin Community Edition
|--------------------------------------------------------------------------
| This backend is a pure JSON API + a couple of binary asset/download
| routes; the frontend is a separate Next.js/React app (see /frontend).
|
| Public:  session check, login, display-image proxy (cached favicons/
|          avatars).
| Admin session (cookie, checked by the "admin" middleware): dashboard
|          data, history, reports, settings, license, exports.
*/

Route::get('/up', fn () => response()->json(['ok' => true]));

Route::prefix('api')->group(function () {
    Route::get('/session', [AuthController::class, 'session'])->name('api.session');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1')->name('api.login');
    Route::post('/logout', [AuthController::class, 'logout'])->name('api.logout');
});

// Display images for result cards (logo grid / avatars) — cache-first proxy.
Route::get('/osint-logo/{key}', [AssetController::class, 'logo'])
    ->middleware('throttle:120,1')->name('asset.logo');
Route::get('/osint-avatar/gravatar/{hash}', [AssetController::class, 'gravatar'])
    ->middleware('throttle:120,1')->name('asset.gravatar');

Route::middleware(['admin'])->group(function () {
    Route::prefix('api')->group(function () {
        Route::get('/dashboard', [DashboardController::class, 'index'])->name('api.dashboard');
        Route::get('/history', [DashboardController::class, 'history'])->name('api.history');
        Route::get('/report/{check}', [DashboardController::class, 'report'])->name('api.report');
        Route::delete('/history/{check}', [DashboardController::class, 'destroy'])->name('api.history.destroy');
        Route::post('/history/purge', [DashboardController::class, 'purge'])->name('api.history.purge');

        Route::get('/settings', [SettingsController::class, 'index'])->name('api.settings');
        Route::post('/settings', [SettingsController::class, 'save'])->name('api.settings.save');

        Route::get('/license', [LicenseController::class, 'index'])->name('api.license');
        Route::post('/license/activate', [LicenseController::class, 'activate'])->name('api.license.activate');
        Route::post('/license/deactivate', [LicenseController::class, 'deactivate'])->name('api.license.deactivate');

        // New checks: burst-limited, quota-counted, license-gated (never blocks, CE).
        Route::post('/check', [CheckController::class, 'check'])
            ->middleware(['licensed', 'throttle:30,1'])->name('api.check');
    });

    // Download a stored check as JSON or CSV — plain GET + cookie auth, so a
    // simple <a href> from the frontend works without any extra JS.
    Route::get('/report/{check}/export/{format}', [ExportController::class, 'export'])
        ->whereIn('format', ['json', 'csv'])->name('report.export');
});
