<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Modules\Osint\Sources\LeakCheckSource;
use GuzzleHttp\Psr7\Response as PsrResponse;
use Illuminate\Http\Client\Response;
use PHPUnit\Framework\TestCase;

final class LeakCheckSourceTest extends TestCase
{
    private LeakCheckSource $source;

    protected function setUp(): void
    {
        $this->source = new LeakCheckSource();
    }

    private function response(array $payload, int $status = 200): Response
    {
        return new Response(new PsrResponse(
            $status,
            ['Content-Type' => 'application/json'],
            json_encode($payload)
        ));
    }

    public function testEmailRequestIsEncodedAndOtherTypesAreUnsupported(): void
    {
        $request = $this->source->requests('email', 'user+tag@example.com')[0];

        $this->assertSame(
            'https://leakcheck.io/api/public?check=user%2Btag%40example.com',
            $request['url']
        );
        $this->assertSame('GET', $request['method']);
        $this->assertSame([], $this->source->requests('username', 'user'));
        $this->assertSame([], $this->source->requests('email', 'not-an-email'));
    }

    public function testHitReturnsOnlyCappedSourceNamesAndDates(): void
    {
        $sources = [];
        for ($i = 1; $i <= 12; $i++) {
            $sources[] = [
                'name' => 'Breach ' . $i,
                'date' => '2025-01-01',
                'email' => 'private@example.com',
                'password' => 'never-return-this',
            ];
        }

        $result = $this->source->parse('email', 'user@example.com', [
            'leakcheck.main' => $this->response([
                'success' => true,
                'found' => 42,
                'fields' => ['email', 'password'],
                'sources' => $sources,
            ]),
        ]);

        $this->assertSame('hit', $result['status']);
        $this->assertSame(42, $result['data']['matches']);
        $this->assertSame(12, $result['data']['source_count']);
        $this->assertCount(10, $result['data']['sources']);
        $this->assertSame('Breach 1 (2025-01-01)', $result['data']['sources'][0]);

        $encoded = json_encode($result['data']);
        $this->assertStringNotContainsString('private@example.com', $encoded);
        $this->assertStringNotContainsString('never-return-this', $encoded);
        $this->assertStringNotContainsString('password', $encoded);
    }

    public function testNoMatchesIsCleanAndFailedOrMalformedResponsesAreUnavailable(): void
    {
        $clean = $this->source->parse('email', 'user@example.com', [
            'leakcheck.main' => $this->response([
                'success' => false,
                'error' => 'Not found',
            ]),
        ]);
        $this->assertSame('clean', $clean['status']);

        $failed = $this->source->parse('email', 'user@example.com', [
            'leakcheck.main' => $this->response(['success' => false], 503),
        ]);
        $this->assertSame('unavailable', $failed['status']);

        $malformed = $this->source->parse('email', 'user@example.com', [
            'leakcheck.main' => $this->response(['success' => true, 'found' => 'unknown']),
        ]);
        $this->assertSame('unavailable', $malformed['status']);
    }
}
