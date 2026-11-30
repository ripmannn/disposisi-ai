<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\SpreadsheetService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class EventApiController extends Controller
{
    public function export(
        Request $request,
        SpreadsheetService $spreadsheetService,
        ActivityLogger $activityLogger,
    ): BinaryFileResponse {
        Gate::authorize('viewAny', Event::class);

        /** @var User $user */
        $user = $request->user();
        if (! $user->hasPermission('events.export')) {
            abort(403);
        }

        $events = Event::query()->with('participants:id,name')->orderBy('start_at')->get();
        $filePath = $spreadsheetService->exportEvents($events);

        $activityLogger->log('export', 'events', null, 'Mengekspor jadwal kegiatan Sestama ke Excel.');

        return response()->download($filePath, 'jadwal-kegiatan-'.now()->format('Ymd-His').'.xlsx')->deleteFileAfterSend(true);
    }
}
