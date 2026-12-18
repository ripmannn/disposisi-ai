<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Concerns\ResolvesPerPage;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreUserRequest;
use App\Http\Requests\UpdateUserRequest;
use App\Models\ForwardRosterEntry;
use App\Models\Role;
use App\Models\Sender;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    use ResolvesPerPage;

    public function index(Request $request): Response
    {
        $search = trim($request->string('search')->toString());

        $users = User::query()
            ->with('roles:id,name,slug')
            ->when($search !== '', function ($q) use ($search): void {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('employee_id', 'like', "%{$search}%");
            })
            ->orderBy('name')
            ->paginate($this->resolvePerPage($request))
            ->withQueryString();

        return Inertia::render('Admin/users', [
            'users' => $users,
            'roles' => Role::query()->orderBy('id')->get(['id', 'name', 'slug']),
            'filters' => ['search' => $search],
            'roster' => ForwardRosterEntry::query()
                ->with('members')
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get(),
            'rosterUsers' => User::query()
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'position', 'unit']),
            'senders' => Sender::query()->orderBy('code')->get(),
        ]);
    }

    public function store(StoreUserRequest $request, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validated();

        $user = User::query()->create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'employee_id' => $validated['employee_id'] ?? null,
            'position' => $validated['position'] ?? null,
            'unit' => $validated['unit'] ?? null,
            'phone' => $validated['phone'] ?? null,
            'is_active' => $validated['is_active'] ?? true,
            'password' => Hash::make($validated['password']),
            'email_verified_at' => now(),
        ]);

        $user->roles()->sync($validated['role_ids']);

        $activityLogger->log(
            action: 'create',
            module: 'users',
            recordId: $user->id,
            description: "Membuat pengguna baru {$user->name} ({$user->email}).",
        );

        return back()->with('success', 'Pengguna berhasil ditambahkan.');
    }

    public function update(UpdateUserRequest $request, User $user, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validated();

        $old = $user->only(['name', 'email', 'is_active']);

        $updateData = [
            'name' => $validated['name'],
            'email' => $validated['email'],
            'employee_id' => $validated['employee_id'] ?? null,
            'position' => $validated['position'] ?? null,
            'unit' => $validated['unit'] ?? null,
            'phone' => $validated['phone'] ?? null,
            'is_active' => $validated['is_active'] ?? true,
        ];

        if (! empty($validated['password'])) {
            $updateData['password'] = Hash::make($validated['password']);
        }

        $user->update($updateData);
        $user->roles()->sync($validated['role_ids']);

        $activityLogger->log(
            action: 'update',
            module: 'users',
            recordId: $user->id,
            description: "Memperbarui data pengguna {$user->name}.",
            oldValues: $old,
            newValues: $user->only(['name', 'email', 'is_active']),
        );

        return back()->with('success', 'Data pengguna berhasil diperbarui.');
    }

    public function destroy(Request $request, User $user, ActivityLogger $activityLogger): RedirectResponse
    {
        if ($request->user()?->id === $user->id) {
            return back()->with('error', 'Anda tidak dapat menghapus akun Anda sendiri.');
        }

        $name = $user->name;
        $user->delete();

        $activityLogger->log('delete', 'users', $user->id, "Menghapus pengguna {$name}.");

        return back()->with('success', 'Pengguna berhasil dihapus.');
    }
}
