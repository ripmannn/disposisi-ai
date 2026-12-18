<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Concerns\ResolvesPerPage;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreManuscriptTypeRequest;
use App\Http\Requests\UpdateManuscriptTypeRequest;
use App\Models\ManuscriptType;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ManuscriptTypeController extends Controller
{
    use ResolvesPerPage;

    public function index(Request $request): Response
    {
        $search = trim($request->string('search')->toString());

        return Inertia::render('Master/manuscript-types', [
            'manuscriptTypes' => ManuscriptType::query()
                ->when($search !== '', function ($query) use ($search): void {
                    $query->where(function ($sub) use ($search): void {
                        $sub->where('code', 'like', "%{$search}%")
                            ->orWhere('name', 'like', "%{$search}%");
                    });
                })
                ->orderBy('name')
                ->paginate($this->resolvePerPage($request))
                ->withQueryString(),
            'filters' => ['search' => $search],
        ]);
    }

    public function store(StoreManuscriptTypeRequest $request, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validated();

        $type = ManuscriptType::query()->create([
            ...$validated,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        $activityLogger->log('create', 'manuscript_types', $type->id, "Menambah jenis naskah {$type->name}.");

        return back()->with('success', 'Jenis naskah berhasil ditambahkan.');
    }

    public function update(UpdateManuscriptTypeRequest $request, ManuscriptType $manuscriptType, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validated();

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
