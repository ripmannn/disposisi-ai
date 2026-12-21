<?php

use App\Models\User;
use App\Notifications\TestPushNotification;
use Illuminate\Support\Facades\Notification;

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
