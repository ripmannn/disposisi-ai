<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Concerns\ResolvesPerPage;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreLetterLevelRequest;
use App\Http\Requests\UpdateLetterLevelRequest;
use App\Models\LetterLevel;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class LetterLevelController extends Controller
{
    use ResolvesPerPage;

    public function index(Request $request): Response
    {
        $search = trim($request->string('search')->toString());

        return Inertia::render('Master/letter-levels', [
            'letterLevels' => LetterLevel::query()
                ->when($search !== '', function ($query) use ($search): void {
                    $query->where(function ($sub) use ($search): void {
                        $sub->where('code', 'like', "%{$search}%")
                            ->orWhere('name', 'like', "%{$search}%");
                    });
                })
                ->orderBy('id')
                ->paginate($this->resolvePerPage($request))
                ->withQueryString(),
            'filters' => ['search' => $search],
        ]);
    }

    public function store(StoreLetterLevelRequest $request, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validated();

        $level = LetterLevel::query()->create([
            ...$validated,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        $activityLogger->log('create', 'letter_levels', $level->id, "Menambah tingkatan surat {$level->name}.");

        return back()->with('success', 'Tingkatan surat berhasil ditambahkan.');
    }

    public function update(UpdateLetterLevelRequest $request, LetterLevel $letterLevel, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validated();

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
