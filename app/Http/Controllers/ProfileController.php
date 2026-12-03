<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdatePasswordRequest;
use App\Http\Requests\UpdateProfileRequest;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    public function edit(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        $user->load('roles');

        return Inertia::render('Profile/Edit', [
            'profile' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'employee_id' => $user->employee_id,
                'position' => $user->position,
                'unit' => $user->unit,
                'phone' => $user->phone,
            ],
        ]);
    }

    public function update(UpdateProfileRequest $request, ActivityLogger $activityLogger): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validated();

        $old = $user->only(['name', 'email', 'phone', 'position', 'unit']);
        $user->update($validated);

        $activityLogger->log(
            action: 'update',
            module: 'profile',
            recordId: $user->id,
            description: 'Memperbarui profil pengguna.',
            oldValues: $old,
            newValues: $validated,
        );

        return back()->with('success', 'Profil berhasil diperbarui.');
    }

    public function updatePassword(UpdatePasswordRequest $request, ActivityLogger $activityLogger): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validated();

        $user->update([
            'password' => Hash::make($validated['password']),
        ]);

        $activityLogger->log(
            action: 'update',
            module: 'profile',
            recordId: $user->id,
            description: 'Mengubah kata sandi akun.',
        );

        return back()->with('success', 'Kata sandi berhasil diperbarui.');
    }
}
