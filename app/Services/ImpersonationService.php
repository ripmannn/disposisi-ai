<?php

namespace App\Services;

use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\Auth;

/**
 * Lets a Super Admin temporarily view the app "as" another role, so menus and
 * permissions can be checked without a second account. The chosen role lives in
 * the session and is only ever honored for accounts whose real roles include
 * super_admin — the account itself never changes.
 */
class ImpersonationService
{
    private const SESSION_KEY = 'impersonated_role_slug';

    /**
     * The role currently being previewed, or null when not impersonating.
     */
    public function role(): ?Role
    {
        $user = Auth::user();

        if (! $user instanceof User || ! $this->isRealSuperAdmin($user)) {
            return null;
        }

        $slug = request()->hasSession()
            ? request()->session()->get(self::SESSION_KEY)
            : null;

        if (! is_string($slug) || $slug === '') {
            return null;
        }

        return Role::query()->where('slug', $slug)->first();
    }

    public function isActive(): bool
    {
        return $this->role() !== null;
    }

    /**
     * Whether the account really is a Super Admin, ignoring any preview role.
     */
    public function isRealSuperAdmin(?User $user = null): bool
    {
        $user ??= Auth::user();

        return $user instanceof User
            && $user->roles->contains('slug', 'super_admin');
    }

    public function start(Role $role): void
    {
        request()->session()->put(self::SESSION_KEY, $role->slug);
    }

    public function stop(): void
    {
        request()->session()->forget(self::SESSION_KEY);
    }
}
