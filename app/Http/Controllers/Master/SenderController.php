<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Concerns\ResolvesPerPage;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreSenderRequest;
use App\Http\Requests\UpdateSenderRequest;
use App\Models\Sender;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SenderController extends Controller
{
    use ResolvesPerPage;

    public function index(Request $request): Response
    {
        $search = trim($request->string('search')->toString());

        return Inertia::render('Master/senders', [
            'senders' => Sender::query()
                ->when($search !== '', function ($query) use ($search): void {
                    $query->where(function ($sub) use ($search): void {
                        $sub->where('code', 'like', "%{$search}%")
                            ->orWhere('name', 'like', "%{$search}%");
                    });
                })
                ->orderBy('code')
                ->paginate($this->resolvePerPage($request))
                ->withQueryString(),
            'filters' => ['search' => $search],
        ]);
    }

    public function store(StoreSenderRequest $request, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validated();

        $sender = Sender::query()->create([
            ...$validated,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        $activityLogger->log('create', 'senders', $sender->id, "Menambah pengirim {$sender->code}.");

        return back()->with('success', 'Pengirim berhasil ditambahkan.');
    }

    public function update(UpdateSenderRequest $request, Sender $sender, ActivityLogger $activityLogger): RedirectResponse
    {
        $sender->update($request->validated());

        $activityLogger->log('update', 'senders', $sender->id, "Memperbarui pengirim {$sender->code}.");

        return back()->with('success', 'Pengirim berhasil diperbarui.');
    }

    public function destroy(Sender $sender, ActivityLogger $activityLogger): RedirectResponse
    {
        $code = $sender->code;
        $sender->delete();

        $activityLogger->log('delete', 'senders', null, "Menghapus pengirim {$code}.");

        return back()->with('success', 'Pengirim berhasil dihapus.');
    }
}
