<?php

use App\Models\User;
use App\Notifications\TestPushNotification;
use App\Notifications\UnreadNotificationsReminder;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;

function pushPayload(string $endpoint = 'https://fcm.googleapis.com/fcm/send/abc123'): array
{
    return [
        'endpoint' => $endpoint,
        'keys' => [
            'p256dh' => 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
            'auth' => 'tBHItJI5svbpez7KI4CCXg',
        ],
        'contentEncoding' => 'aes128gcm',
    ];
}

it('menyimpan dan menghapus langganan push perangkat', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->postJson('/push-subscriptions', pushPayload())
        ->assertOk()
        ->assertJson(['subscribed' => true]);

    expect($user->pushSubscriptions()->count())->toBe(1);

    // Langganan yang sama tidak menduplikasi.
    $this->actingAs($user)->postJson('/push-subscriptions', pushPayload())->assertOk();
    expect($user->pushSubscriptions()->count())->toBe(1);

    $this->actingAs($user)
        ->deleteJson('/push-subscriptions', ['endpoint' => pushPayload()['endpoint']])
        ->assertOk();

    expect($user->pushSubscriptions()->count())->toBe(0);
});

it('menolak langganan tanpa kunci', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->postJson('/push-subscriptions', ['endpoint' => 'https://example.com/push'])
        ->assertUnprocessable();
});

it('mengirim notifikasi tes hanya bila sudah berlangganan', function () {
    Notification::fake();
    config(['webpush.vapid.public_key' => 'test-public-key']);

    $user = User::factory()->create();

    $this->actingAs($user)->postJson('/push-subscriptions/test')->assertUnprocessable();

    $this->actingAs($user)->postJson('/push-subscriptions', pushPayload())->assertOk();
    $this->actingAs($user)->postJson('/push-subscriptions/test')->assertOk();

    Notification::assertSentTo($user, TestPushNotification::class);
});

it('mewajibkan login untuk berlangganan', function () {
    $this->postJson('/push-subscriptions', pushPayload())->assertUnauthorized();
});

it('mengingatkan notifikasi belum dibaca saat login', function () {
    Notification::fake();
    config(['webpush.vapid.public_key' => 'test-public-key']);

    $user = User::factory()->create(['email' => 'pengingat@arsify.go.id']);
    $user->updatePushSubscription(pushPayload()['endpoint'], 'key', 'auth', 'aes128gcm');
    $user->notifications()->create([
        'id' => (string) Str::uuid(),
        'type' => 'test',
        'data' => ['title' => 'Disposisi Baru', 'message' => 'Ada disposisi.'],
    ]);

    $this->post('/login', ['email' => 'pengingat@arsify.go.id', 'password' => 'password'])
        ->assertSessionHas('success', "Selamat datang, {$user->name}! Anda punya 1 notifikasi belum dibaca.")
        ->assertSessionHas('open_notifications', true);

    Notification::assertSentTo($user, UnreadNotificationsReminder::class);
});

it('mengirim pengingat harian hanya ke pengguna dengan notifikasi belum dibaca', function () {
    Notification::fake();

    $withUnread = User::factory()->create();
    $withUnread->updatePushSubscription('https://push.example/a', 'key', 'auth', 'aes128gcm');
    $withUnread->notifications()->create([
        'id' => (string) Str::uuid(),
        'type' => 'test',
        'data' => ['title' => 'Lama', 'message' => 'Belum dibaca.'],
    ]);

    $allRead = User::factory()->create();
    $allRead->updatePushSubscription('https://push.example/b', 'key', 'auth', 'aes128gcm');

    $this->artisan('arsify:notify-unread')->assertSuccessful();

    Notification::assertSentTo($withUnread, UnreadNotificationsReminder::class);
    Notification::assertNotSentTo($allRead, UnreadNotificationsReminder::class);
});
