<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Controller;
use App\Models\LetterLevel;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class LetterLevelController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Master/LetterLevels', [
            'letterLevels' => LetterLevel::query()->orderBy('id')->get(),
        ]);
    }

    public function store(Request $request, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:30', Rule::unique('letter_levels', 'code')],
            'name' => ['required', 'string', 'max:255'],
            'is_active' => ['boolean'],
        ]);

        $level = LetterLevel::query()->create([
            ...$validated,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        $activityLogger->log('create', 'letter_levels', $level->id, "Menambah tingkatan surat {$level->name}.");

        return back()->with('success', 'Tingkatan surat berhasil ditambahkan.');
    }

    public function update(Request $request, LetterLevel $letterLevel, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:30', Rule::unique('letter_levels', 'code')->ignore($letterLevel->id)],
            'name' => ['required', 'string', 'max:255'],
            'is_active' => ['boolean'],
        ]);

        $letterLevel->update($validated);
        $activityLogger->log('update', 'letter_levels', $letterLevel->id, "Memperbarui tingkatan surat {$letterLevel->name}.");

        return back()->with('success', 'Tingkatan surat berhasil diperbarui.');
    }

    public function destroy(LetterLevel $letterLevel, ActivityLogger $activityLogger): RedirectResponse
    {
        if ($letterLevel->outgoingLetters()->exists()) {
            return back()->with('error', 'Tingkatan surat masih digunakan oleh surat keluar.');
        }

        $name = $letterLevel->name;
        $letterLevel->delete();
        $activityLogger->log('delete', 'letter_levels', $letterLevel->id, "Menghapus tingkatan surat {$name}.");

        return back()->with('success', 'Tingkatan surat berhasil dihapus.');
    }
}
