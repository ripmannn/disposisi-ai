<?php

namespace App\Http\Middleware;

use App\Models\Role;
use App\Services\ImpersonationService;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        $user?->loadMissing('roles:id,name,slug');

        $impersonation = app(ImpersonationService::class);
        $impersonating = $impersonation->role();
        $isRealSuperAdmin = $impersonation->isRealSuperAdmin($user);

        return [
            ...parent::share($request),
            'name' => config('app.name', 'ARSIFY AI'),
            'vapidPublicKey' => config('webpush.vapid.public_key'),
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'employee_id' => $user->employee_id,
                    'position' => $user->position,
                    'unit' => $user->unit,
                    'phone' => $user->phone,
                    'is_active' => $user->is_active,
                    'roles' => $user->roles->map(static fn ($role): array => [
                        'id' => $role->id,
                        'name' => $role->name,
                        'slug' => $role->slug,
                    ])->values()->all(),
                ] : null,
                'permissions' => $user ? $user->permissionSlugs() : [],
                'impersonation' => [
                    'active' => $impersonating !== null,
                    'role' => $impersonating ? [
                        'id' => $impersonating->id,
                        'name' => $impersonating->name,
                        'slug' => $impersonating->slug,
                    ] : null,
                    'roles' => $isRealSuperAdmin
                        ? Role::query()
                            ->where('slug', '!=', 'super_admin')
                            ->orderBy('name')
                            ->get(['id', 'name', 'slug'])
                            ->map(static fn (Role $role): array => [
                                'id' => $role->id,
                                'name' => $role->name,
                                'slug' => $role->slug,
                            ])
                            ->values()
                            ->all()
                        : [],
                ],
            ],
            'flash' => [
                'success' => fn (): ?string => $request->session()->get('success'),
                'error' => fn (): ?string => $request->session()->get('error'),
                'open_notifications' => fn (): bool => (bool) $request->session()->get('open_notifications', false),
            ],
            'notifications' => [
                'unread_count' => fn (): int => $user ? $user->unreadNotifications()->count() : 0,
                'recent' => fn (): array => $user
                    ? $user->notifications()
                        ->latest()
                        ->limit(8)
                        ->get()
                        ->map(static fn ($notification): array => [
                            'id' => $notification->id,
                            'title' => $notification->data['title'] ?? 'Notifikasi',
                            'message' => $notification->data['message'] ?? '',
                            'url' => $notification->data['url'] ?? null,
                            'read' => $notification->read_at !== null,
                            'created_at' => $notification->created_at?->toIso8601String(),
                        ])
                        ->all()
                    : [],
            ],
            'features' => [
                'bps_sso_enabled' => (bool) config('arsify.sso.bps_enabled'),
            ],
        ];
    }
}
