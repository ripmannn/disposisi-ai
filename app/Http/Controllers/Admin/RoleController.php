<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateRoleRequest;
use App\Models\Permission;
use App\Models\Role;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class RoleController extends Controller
{
    public function index(): Response
    {
        $roles = Role::query()
            ->with('permissions:id,slug,name,module')
            ->withCount('users')
            ->orderBy('id')
            ->get()
            ->map(static fn (Role $role): array => [
                'id' => $role->id,
                'name' => $role->name,
                'slug' => $role->slug,
                'description' => $role->description,
                'users_count' => $role->users_count,
                'permission_ids' => $role->permissions->pluck('id')->values()->all(),
            ]);

        $permissions = Permission::query()
            ->orderBy('module')
            ->orderBy('id')
            ->get(['id', 'name', 'slug', 'module']);

        return Inertia::render('Admin/Roles', [
            'roles' => $roles,
            'permissions' => $permissions,
        ]);
    }

    public function update(UpdateRoleRequest $request, Role $role, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validated();

        $oldPerms = $role->permissions()->pluck('slug')->values()->all();
        $role->update([
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
        ]);
        $role->permissions()->sync($validated['permission_ids']);

        $newPerms = $role->permissions()->pluck('slug')->values()->all();

        $activityLogger->log(
            action: 'update',
            module: 'roles',
            recordId: $role->id,
            description: "Memperbarui permission role {$role->name}.",
            oldValues: ['permissions' => $oldPerms],
            newValues: ['permissions' => $newPerms],
        );

        return back()->with('success', "Hak akses role {$role->name} berhasil diperbarui.");
    }
}
