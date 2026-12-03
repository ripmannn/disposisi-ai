<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreSenderRequest;
use App\Http\Requests\UpdateSenderRequest;
use App\Models\Sender;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class SenderController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Master/Senders', [
            'senders' => Sender::query()->orderBy('code')->get(),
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
