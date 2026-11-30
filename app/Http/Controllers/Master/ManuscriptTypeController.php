<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Controller;
use App\Models\ManuscriptType;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ManuscriptTypeController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Master/ManuscriptTypes', [
            'manuscriptTypes' => ManuscriptType::query()->orderBy('name')->get(),
        ]);
    }

    public function store(Request $request, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:30', Rule::unique('manuscript_types', 'code')],
            'name' => ['required', 'string', 'max:255'],
            'is_active' => ['boolean'],
        ]);

        $type = ManuscriptType::query()->create([
            ...$validated,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        $activityLogger->log('create', 'manuscript_types', $type->id, "Menambah jenis naskah {$type->name}.");

        return back()->with('success', 'Jenis naskah berhasil ditambahkan.');
    }

    public function update(Request $request, ManuscriptType $manuscriptType, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:30', Rule::unique('manuscript_types', 'code')->ignore($manuscriptType->id)],
            'name' => ['required', 'string', 'max:255'],
            'is_active' => ['boolean'],
        ]);

        $manuscriptType->update($validated);
        $activityLogger->log('update', 'manuscript_types', $manuscriptType->id, "Memperbarui jenis naskah {$manuscriptType->name}.");

        return back()->with('success', 'Jenis naskah berhasil diperbarui.');
    }

    public function destroy(ManuscriptType $manuscriptType, ActivityLogger $activityLogger): RedirectResponse
    {
        if ($manuscriptType->outgoingLetters()->exists()) {
            return back()->with('error', 'Jenis naskah masih digunakan oleh surat keluar.');
        }

        $name = $manuscriptType->name;
        $manuscriptType->delete();
        $activityLogger->log('delete', 'manuscript_types', $manuscriptType->id, "Menghapus jenis naskah {$name}.");

        return back()->with('success', 'Jenis naskah berhasil dihapus.');
    }
}
