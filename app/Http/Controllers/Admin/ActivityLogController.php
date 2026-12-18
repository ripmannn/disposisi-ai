<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Concerns\ResolvesPerPage;
use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ActivityLogController extends Controller
{
    use ResolvesPerPage;

    public function index(Request $request): Response
    {
        $module = $request->string('module')->toString();
        $action = $request->string('action')->toString();
        $search = trim($request->string('search')->toString());

        $logs = ActivityLog::query()
            ->with('user:id,name,email')
            ->when($module !== '', fn ($q) => $q->where('module', $module))
            ->when($action !== '', fn ($q) => $q->where('action', $action))
            ->when($search !== '', function ($q) use ($search): void {
                $q->where('description', 'like', "%{$search}%")
                    ->orWhereHas('user', fn ($uq) => $uq->where('name', 'like', "%{$search}%"));
            })
            ->latest('id')
            ->paginate($this->resolvePerPage($request))
            ->withQueryString();

        $modules = ActivityLog::query()->distinct()->orderBy('module')->pluck('module');
        $actions = ActivityLog::query()->distinct()->orderBy('action')->pluck('action');

        return Inertia::render('Admin/activity-logs', [
            'logs' => $logs,
            'modules' => $modules,
            'actions' => $actions,
            'filters' => [
                'module' => $module,
                'action' => $action,
                'search' => $search,
            ],
        ]);
    }
}
