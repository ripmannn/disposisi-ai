<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Notifications\TestPushNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

/**
 * Menyimpan / menghapus langganan Web Push perangkat pengguna.
 */
class PushSubscriptionController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => ['required', 'url', 'max:500'],
            'keys.p256dh' => ['required', 'string', 'max:255'],
            'keys.auth' => ['required', 'string', 'max:255'],
            'contentEncoding' => ['nullable', 'string', 'max:32'],
        ]);

        /** @var User $user */
        $user = $request->user();

        $user->updatePushSubscription(
            $validated['endpoint'],
            $validated['keys']['p256dh'],
            $validated['keys']['auth'],
            $validated['contentEncoding'] ?? 'aes128gcm',
        );

        return response()->json(['subscribed' => true]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => ['required', 'string', 'max:500'],
        ]);

        /** @var User $user */
        $user = $request->user();

        $user->deletePushSubscription($validated['endpoint']);

        return response()->json(['subscribed' => false]);
    }

    public function test(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! $user->pushSubscriptions()->exists()) {
            return response()->json(['message' => 'Perangkat belum mengaktifkan notifikasi.'], 422);
        }

        try {
            $user->notifyNow(new TestPushNotification);
        } catch (Throwable $exception) {
            report($exception);

            return response()->json([
                'message' => 'Notifikasi tes gagal dikirim. Periksa konfigurasi VAPID di server.',
            ], 500);
        }

        return response()->json(['sent' => true]);
    }
}
