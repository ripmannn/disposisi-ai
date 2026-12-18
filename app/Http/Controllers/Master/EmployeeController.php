<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Concerns\ResolvesPerPage;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateEmployeeRequest;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class EmployeeController extends Controller
{
    use ResolvesPerPage;

    public function index(Request $request): Response
    {
        $search = trim($request->string('search')->toString());

        $employees = User::query()
            ->with('roles:id,name,slug')
            ->when($search !== '', function ($q) use ($search): void {
                $q->where(function ($sub) use ($search): void {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%")
                        ->orWhere('employee_id', 'like', "%{$search}%")
                        ->orWhere('position', 'like', "%{$search}%")
                        ->orWhere('unit', 'like', "%{$search}%");
                });
            })
            ->orderBy('name')
            ->paginate($this->resolvePerPage($request))
            ->withQueryString();

        return Inertia::render('Master/employees', [
            'employees' => $employees,
            'filters' => ['search' => $search],
        ]);
    }

    public function update(UpdateEmployeeRequest $request, User $employee, ActivityLogger $activityLogger): RedirectResponse
    {
        /** @var User|null $actor */
        $actor = $request->user();

        if ($actor === null || (! $actor->isSuperAdmin() && ! $actor->hasRole('sekretaris'))) {
            abort(403, 'Hanya Admin atau Super Admin yang dapat mengubah data pegawai.');
        }

        if ($employee->isSuperAdmin() && ! $actor->isSuperAdmin()) {
            abort(403, 'Admin tidak diperbolehkan mengubah akun Super Admin.');
        }

        $validated = $request->validated();

        $isActive = (bool) ($validated['is_active'] ?? $employee->is_active);
        if ($actor->id === $employee->id && ! $isActive) {
            throw ValidationException::withMessages([
                'is_active' => 'Anda tidak dapat menonaktifkan akun Anda sendiri.',
            ]);
        }

        $oldValues = $employee->only(['name', 'email', 'employee_id', 'position', 'unit', 'phone', 'is_active']);

        $employee->update([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'employee_id' => $validated['employee_id'] ?? null,
            'position' => $validated['position'] ?? null,
            'unit' => $validated['unit'] ?? null,
            'phone' => $validated['phone'] ?? null,
            'is_active' => $isActive,
        ]);

        $activityLogger->log(
            action: 'update',
            module: 'employees',
            recordId: $employee->id,
            description: "Memperbarui data pegawai {$employee->name}.",
            oldValues: $oldValues,
            newValues: $employee->only(['name', 'email', 'employee_id', 'position', 'unit', 'phone', 'is_active']),
        );

        return back()->with('success', "Data pegawai {$employee->name} berhasil diperbarui.");
    }
}
