<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Modules\Osint\OsintCheckService;
use App\Models\ExposureCheck;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function __construct(private readonly OsintCheckService $osint)
    {
    }

    /** GET /api/dashboard — check-page bootstrap data (stats, sources, detected type). */
    public function index(Request $request): JsonResponse
    {
        $q = (string) $request->query('q', '');

        return response()->json([
            'ok' => true,
            'stats' => $this->osint->landingStats(),
            'sources' => $this->sourceDirectory(),
            'initialType' => $this->detectType($q),
            'initialQuery' => $q,
        ]);
    }

    /** GET /api/history — past checks (local only), paginated + filterable. */
    public function history(Request $request): JsonResponse
    {
        $query = ExposureCheck::query()->orderByDesc('id');
        if ($request->filled('type')) {
            $query->where('type', (string) $request->input('type'));
        }

        $page = $query->paginate(25)->withQueryString();

        return response()->json([
            'ok' => true,
            'checks' => $page->items(),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    /** GET /api/report/{check} — full stored check, for the printable report page. */
    public function report(Request $request, ExposureCheck $check): JsonResponse
    {
        return response()->json(['ok' => true, 'check' => $check]);
    }

    /** DELETE /api/history/{check} — privacy: delete one stored check. */
    public function destroy(Request $request, ExposureCheck $check): JsonResponse
    {
        $check->delete();

        return response()->json(['ok' => true]);
    }

    /** POST /api/history/purge — privacy: delete everything. */
    public function purge(Request $request): JsonResponse
    {
        $count = ExposureCheck::query()->count();
        ExposureCheck::query()->truncate();

        return response()->json(['ok' => true, 'deleted' => $count]);
    }

    /** Auto-detect check type from a raw query. */
    private function detectType(string $q): string
    {
        $q = trim($q);
        if ($q === '') {
            return 'email';
        }
        if (filter_var($q, FILTER_VALIDATE_EMAIL)) {
            return 'email';
        }
        if (filter_var($q, FILTER_VALIDATE_IP)) {
            return 'ip';
        }
        if (preg_match('/^\+?\d[\d\s().-]{6,20}$/', $q)) {
            return 'phone';
        }
        $stripped = strtolower((string) preg_replace('/^https?:\/\//', '', $q));
        $stripped = (string) preg_replace('/\/.*$/', '', $stripped);
        if (str_contains($stripped, '.') && filter_var($stripped, FILTER_VALIDATE_DOMAIN)) {
            return 'domain';
        }

        return 'username';
    }

    /** Source directory for the page footer (transparency). */
    private function sourceDirectory(): array
    {
        $out = [];
        foreach (OsintCheckService::SOURCES as $cls) {
            $src = app($cls);
            $out[] = ['key' => $src->key(), 'label' => $src->label(), 'category' => $src->category()];
        }

        return $out;
    }
}
