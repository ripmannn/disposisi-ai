<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Concerns\ResolvesPerPage;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreClassificationRequest;
use App\Http\Requests\UpdateClassificationRequest;
use App\Models\Classification;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ClassificationController extends Controller
{
    use ResolvesPerPage;

    public function index(Request $request): Response
    {
        $search = trim($request->string('search')->toString());

        $classifications = Classification::query()
            ->when($search !== '', function ($q) use ($search): void {
                $q->where('code', 'like', "%{$search}%")
                    ->orWhere('name', 'like', "%{$search}%");
            })
            ->orderBy('code')
            ->paginate($this->resolvePerPage($request))
            ->withQueryString();

        return Inertia::render('Master/classifications', [
            'classifications' => $classifications,
            'filters' => ['search' => $search],
        ]);
    }

    public function store(StoreClassificationRequest $request, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validated();

        $classification = Classification::query()->create([
            ...$validated,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        $activityLogger->log(
            action: 'create',
            module: 'classifications',
            recordId: $classification->id,
            description: "Menambah klasifikasi arsip {$classification->code}.",
            newValues: $validated,
        );

        return back()->with('success', 'Klasifikasi arsip berhasil ditambahkan.');
    }

    public function update(UpdateClassificationRequest $request, Classification $classification, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validated();

        $old = $classification->only(['code', 'name', 'is_active']);
        $classification->update($validated);

        $activityLogger->log(
            action: 'update',
            module: 'classifications',
            recordId: $classification->id,
            description: "Memperbarui klasifikasi arsip {$classification->code}.",
            oldValues: $old,
            newValues: $validated,
        );

        return back()->with('success', 'Klasifikasi arsip berhasil diperbarui.');
    }

    public function destroy(Classification $classification, ActivityLogger $activityLogger): RedirectResponse
    {
        if ($classification->outgoingLetters()->exists()) {
            return back()->with('error', 'Klasifikasi tidak dapat dihapus karena masih digunakan oleh surat keluar.');
        }

        $code = $classification->code;
        $classification->delete();

        $activityLogger->log(
            action: 'delete',
            module: 'classifications',
            recordId: $classification->id,
            description: "Menghapus klasifikasi arsip {$code}.",
        );

        return back()->with('success', 'Klasifikasi arsip berhasil dihapus.');
    }
}
