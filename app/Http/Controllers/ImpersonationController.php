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

        return redirect()->route('dashboard')
            ->with('success', "Sekarang melihat sebagai {$role->name}.");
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

        return redirect()->route('dashboard')
            ->with('success', 'Kembali ke peran Super Admin.');
    }

    /**
     * Shortcut paths to preview a role (Super Admin only):
     * `/a` Super Admin, `/b` Kepala Biro, `/t` Ketua Tim, `/s` Sekretaris,
     * `/p` Pegawai. Always lands on the dashboard.
     */
    public function switchByCode(
        string $roleCode,
        ImpersonationService $impersonation,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        abort_unless($impersonation->isRealSuperAdmin(), 403);

        $roleSlug = match ($roleCode) {
            'a' => 'super_admin',
            'b' => 'kepala_biro',
            't' => 'ketua_tim',
            's' => 'sekretaris',
            'p' => 'pegawai',
            default => null,
        };

        abort_if($roleSlug === null, 404);

        if ($roleSlug === 'super_admin') {
            $current = $impersonation->role();
            $impersonation->stop();

            $activityLogger->log(
                action: 'impersonate_stop',
                module: 'admin',
                description: 'Kembali ke peran Super Admin.',
                oldValues: ['role' => $current?->slug],
            );

            return redirect()->route('dashboard')
                ->with('success', 'Kembali ke peran Super Admin.');
        }

        $role = Role::query()->where('slug', $roleSlug)->firstOrFail();
        $impersonation->start($role);

        $activityLogger->log(
            action: 'impersonate',
            module: 'admin',
            description: "Beralih melihat sebagai peran {$role->name}.",
            newValues: ['role' => $role->slug],
        );

        return redirect()->route('dashboard')
            ->with('success', "Sekarang melihat sebagai {$role->name}.");
    }
}
