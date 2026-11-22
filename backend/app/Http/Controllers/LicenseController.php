<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\CommunityLicenseService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class LicenseController extends Controller
{
    public function __construct(private readonly CommunityLicenseService $license)
    {
    }

    /** GET /api/license */
    public function index(): JsonResponse
    {
        $row = $this->license->state();

        return response()->json([
            'ok' => true,
            'row' => [
                'license_key' => $row->license_key,
                'status' => $row->status,
                'trial_started_at' => $row->trial_started_at?->toIso8601String(),
                'activated_at' => $row->activated_at?->toIso8601String(),
                'last_validated_at' => $row->last_validated_at?->toIso8601String(),
            ],
            'status' => $this->license->status(),
            'serverUrl' => $this->license->serverUrl(),
            'installId' => $this->license->installId(),
        ]);
    }

    /** POST /api/license/activate */
    public function activate(Request $request): JsonResponse
    {
        $data = $request->validate(['license_key' => ['required', 'string', 'max:64']]);
        $result = $this->license->activate((string) $data['license_key']);

        return response()->json(['ok' => $result['ok'], 'message' => $result['message']], $result['ok'] ? 200 : 422);
    }

    /** POST /api/license/deactivate */
    public function deactivate(Request $request): JsonResponse
    {
        $this->license->deactivate();

        return response()->json(['ok' => true, 'message' => 'License deactivated on this install.']);
    }
}
