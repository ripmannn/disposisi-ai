<?php

namespace App\Http\Controllers;

use App\Models\Role;
use App\Services\ActivityLogger;
use App\Services\ImpersonationService;
use Illuminate\Http\RedirectResponse;

class ImpersonationController extends Controller
{
    /**
     * Start previewing the app as another role (Super Admin only).
     */
    public function start(
        Role $role,
        ImpersonationService $impersonation,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        abort_unless($impersonation->isRealSuperAdmin(), 403);

        abort_if(
            $role->slug === 'super_admin',
            422,
            'Peran Super Admin adalah peran Anda sendiri.',
        );

        $impersonation->start($role);

        $activityLogger->log(
            action: 'impersonate',
            module: 'admin',
            description: "Beralih melihat sebagai peran {$role->name}.",
            newValues: ['role' => $role->slug],
        );

        return back()->with('success', "Sekarang melihat sebagai {$role->name}.");
    }

    /**
     * Stop previewing and return to the real Super Admin view.
     */
    public function stop(
        ImpersonationService $impersonation,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        abort_unless($impersonation->isRealSuperAdmin(), 403);

        $current = $impersonation->role();
        $impersonation->stop();

        $activityLogger->log(
            action: 'impersonate_stop',
            module: 'admin',
            description: 'Kembali ke peran Super Admin.',
            oldValues: ['role' => $current?->slug],
        );

        return back()->with('success', 'Kembali ke peran Super Admin.');
    }
}
