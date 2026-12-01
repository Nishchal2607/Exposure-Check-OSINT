<?php

declare(strict_types=1);

namespace App\Modules\Osint\Sources;

use Illuminate\Http\Client\Response;

/**
 * LeakCheck public email breach-source lookup (keyless).
 *
 * The public endpoint returns match counts and source/date metadata. Only
 * that aggregate metadata is displayed; other response fields are ignored.
 */
class LeakCheckSource implements OsintSource
{
    private const URL = 'https://leakcheck.io/api/public?check=';

    public function key(): string
    {
        return 'leakcheck';
    }

    public function label(): string
    {
        return 'LeakCheck — Breach Sources';
    }

    public function category(): string
    {
        return 'breach';
    }

    public function supports(string $type): bool
    {
        return $type === 'email';
    }

    public function requests(string $type, string $identifier): array
    {
        if ($type !== 'email' || !filter_var($identifier, FILTER_VALIDATE_EMAIL)) {
            return [];
        }

        return [[
            'name' => $this->key() . '.main',
            'method' => 'GET',
            'url' => self::URL . urlencode($identifier),
            'headers' => ['Accept' => 'application/json'],
        ]];
    }

    public function parse(string $type, string $identifier, array $responses): array
    {
        $response = $responses[$this->key() . '.main'] ?? null;
        if (!$response instanceof Response || !$response->ok()) {
            return ['status' => 'unavailable', 'summary' => 'LeakCheck lookup unavailable right now.', 'data' => []];
        }

        $payload = $response->json();
        if (is_array($payload)
            && ($payload['success'] ?? null) === false
            && strcasecmp(trim((string) ($payload['error'] ?? '')), 'Not found') === 0) {
            return [
                'status' => 'clean',
                'summary' => 'No breach sources found for this email address.',
                'severity' => 'info',
                'data' => ['matches' => 0, 'source_count' => 0, 'sources' => []],
            ];
        }

        if (!is_array($payload)
            || ($payload['success'] ?? false) !== true
            || !isset($payload['found'])
            || !is_numeric($payload['found'])
            || !is_array($payload['sources'] ?? null)) {
            return ['status' => 'unavailable', 'summary' => 'LeakCheck returned an unexpected response.', 'data' => []];
        }

        $matches = max(0, (int) $payload['found']);
        $sources = $payload['sources'];
        $sourceLabels = [];
        $sourceCount = 0;
        foreach ($sources as $source) {
            if (!is_array($source)) {
                continue;
            }

            $name = trim((string) ($source['name'] ?? ''));
            if ($name === '') {
                continue;
            }

            $sourceCount++;
            if (count($sourceLabels) >= 10) {
                continue;
            }

            $date = trim((string) ($source['date'] ?? ''));
            $sourceLabels[] = mb_substr($name, 0, 100)
                . ($date !== '' ? ' (' . mb_substr($date, 0, 20) . ')' : '');
        }

        if ($matches === 0 && $sourceCount === 0) {
            return [
                'status' => 'clean',
                'summary' => 'No breach sources found for this email address.',
                'severity' => 'info',
                'data' => ['matches' => 0, 'source_count' => 0, 'sources' => []],
            ];
        }

        $matches = $matches > 0 ? $matches : $sourceCount;

        return [
            'status' => 'hit',
            'summary' => 'LeakCheck reports ' . number_format($matches) . ' match(es) in '
                . number_format($sourceCount) . ' breach source(s).',
            'severity' => 'high',
            'data' => [
                'matches' => $matches,
                'source_count' => $sourceCount,
                'sources' => $sourceLabels,
            ],
        ];
    }
}
