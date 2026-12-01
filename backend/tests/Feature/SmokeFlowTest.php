<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Modules\Osint\OsintCheckService;
use App\Services\CommunityLicenseService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Smoke coverage for the JSON API consumed by the Next.js frontend.
 */
class SmokeFlowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['app.admin_password' => 'test-password-123']);
    }

    public function testHealthAndSessionEndpointsArePublic(): void
    {
        $this->getJson('/up')->assertOk()->assertJson(['ok' => true]);
        $this->getJson('/api/session')->assertOk()->assertJson(['authenticated' => false]);
    }

    public function testLoginAndLogoutManageTheAdminSession(): void
    {
        $this->postJson('/api/login', ['password' => 'wrong'])
            ->assertUnauthorized()
            ->assertJson(['ok' => false]);

        $this->postJson('/api/login', ['password' => 'test-password-123'])
            ->assertOk()
            ->assertJson(['ok' => true]);
        $this->getJson('/api/session')->assertOk()->assertJson(['authenticated' => true]);

        $this->postJson('/api/logout')->assertOk()->assertJson(['ok' => true]);
        $this->getJson('/api/session')->assertOk()->assertJson(['authenticated' => false]);
    }

    public function testDashboardAndSettingsReturnFrontendBootstrapData(): void
    {
        Http::fake(['*' => Http::response('[]', 200)]);
        $this->signIn();

        $dashboard = $this->getJson('/api/dashboard?q=example.com')
            ->assertOk()
            ->assertJsonPath('initialType', 'domain')
            ->assertJsonPath('initialQuery', 'example.com');
        $this->assertCount(count(OsintCheckService::SOURCES), $dashboard->json('sources'));

        $settings = $this->getJson('/api/settings')
            ->assertOk()
            ->assertJsonStructure(['ok', 'values', 'sources']);
        $this->assertCount(count(OsintCheckService::SOURCES), $settings->json('sources'));
    }

    public function testCheckApiValidatesInputsAndPreservesPasswordKAnonymity(): void
    {
        Http::fake(['*' => Http::response('AABBCCDDEEFF00112233445566778899:2', 200)]);
        $this->signIn();

        $this->postJson('/api/check', [
            'type' => 'password',
            'prefix' => str_repeat('A', 40),
        ])->assertUnprocessable();

        $this->postJson('/api/check', ['type' => 'email', 'q' => 'not-an-email'])
            ->assertUnprocessable();
        $this->postJson('/api/check', ['type' => 'domain', 'q' => 'not a domain'])
            ->assertUnprocessable();

        $response = $this->postJson('/api/check', [
            'type' => 'password',
            'prefix' => '21bd1',
        ])->assertOk()->assertJsonPath('check.type', 'password');

        $this->assertSame(
            '21BD1',
            $response->json('check.sources.0.data.range')
        );
        Http::assertSent(fn (ClientRequest $request) => $request->url() === 'https://api.pwnedpasswords.com/range/21BD1'
            && $request->hasHeader('Add-Padding', 'true'));
    }

    public function testValidEmailRunsThroughTheEmailSources(): void
    {
        Http::fake(['*' => Http::response('{}', 200)]);
        $this->signIn();

        $response = $this->postJson('/api/check', [
            'type' => 'email',
            'q' => 'test@example.com',
        ])->assertOk()->assertJsonPath('check.type', 'email');

        $this->assertGreaterThan(0, $response->json('check.summary.sources_supporting'));
        $this->assertSame(
            count(app(OsintCheckService::class)->activeSources('email')),
            count($response->json('check.sources'))
        );
        $this->assertSame('t***t@example.com', $response->json('check.identifier_masked'));
        Http::assertSent(fn (ClientRequest $request) => str_contains($request->url(), 'api.xposedornot.com/v1/breach-analytics'));
    }

    public function testAllUnavailableCachedEmailCheckIsRetried(): void
    {
        $email = 'cache-retry@example.com';
        $cacheKey = 'osint.check.v1:' . sha1('email|' . $email);
        Cache::put($cacheKey, [
            'type' => 'email',
            'sources' => [],
            'summary' => ['sources_assessed' => 0],
        ], 1800);
        Http::fake(['*' => Http::response(['success' => false, 'error' => 'Not found'], 200)]);
        $this->signIn();

        try {
            $response = $this->postJson('/api/check', [
                'type' => 'email',
                'q' => $email,
            ])->assertOk();

            Http::assertSent(fn (ClientRequest $request) => str_contains($request->url(), 'leakcheck.io/api/public'));
            $leakCheck = collect($response->json('check.sources'))->firstWhere('key', 'leakcheck');
            $this->assertSame('clean', $leakCheck['status']);
        } finally {
            Cache::forget($cacheKey);
        }
    }

    public function testProtectedEndpointsRequireAnAdminSession(): void
    {
        $this->getJson('/api/dashboard')->assertUnauthorized();
        $this->postJson('/api/check', ['type' => 'password', 'prefix' => '21BD1'])
            ->assertUnauthorized();
    }

    public function testLicenseInstallIdIsPersistedOnFirstUse(): void
    {
        $originalStoragePath = app()->storagePath();
        $temporaryStoragePath = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'exposure-check-' . bin2hex(random_bytes(8));
        $temporaryAppPath = $temporaryStoragePath . DIRECTORY_SEPARATOR . 'app';
        $this->assertTrue(mkdir($temporaryAppPath, 0700, true));

        app()->useStoragePath($temporaryStoragePath);
        config(['license.install_id' => '']);

        try {
            $license = app(CommunityLicenseService::class);
            $installId = $license->installId();

            $this->assertMatchesRegularExpression('/^EC-[A-F0-9]{20}$/', $installId);
            $this->assertSame($installId, $license->installId());
            $this->assertSame(
                'LICENSE_INSTALL_ID=' . $installId,
                trim((string) file_get_contents($temporaryAppPath . DIRECTORY_SEPARATOR . 'license-install-id'))
            );
        } finally {
            app()->useStoragePath($originalStoragePath);
            unlink($temporaryAppPath . DIRECTORY_SEPARATOR . 'license-install-id');
            rmdir($temporaryAppPath);
            rmdir($temporaryStoragePath);
        }
    }

    private function signIn(): void
    {
        $this->postJson('/api/login', ['password' => 'test-password-123'])->assertOk();
    }
}
