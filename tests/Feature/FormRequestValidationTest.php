<?php

use App\Models\IncomingLetter;
use App\Models\User;
use Database\Seeders\RbacSeeder;

beforeEach(function (): void {
    $this->seed(RbacSeeder::class);
});

test('manual incoming letter requires its core fields', function () {
    $admin = User::factory()->withRole('sekretaris')->create();

    $this->actingAs($admin)->post('/incoming-letters', [
        'mode' => 'manual',
        'urgency' => 'Biasa',
    ])->assertSessionHasErrors(['letter_number', 'letter_date', 'received_date', 'sender', 'subject']);
});

test('disposition requires at least one recipient', function () {
    $admin = User::factory()->withRole('sekretaris')->create();
    $letter = IncomingLetter::factory()->create(['created_by' => $admin->id]);

    $this->actingAs($admin)->post('/dispositions', [
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Tindak lanjuti.',
        'forward_entry_ids' => [],
    ])->assertSessionHasErrors('forward_entry_ids');
});

test('event end time must not precede its start time', function () {
    $admin = User::factory()->withRole('sekretaris')->create();

    $this->actingAs($admin)->post('/events', [
        'title' => 'Rapat Koordinasi',
        'start_at' => '2026-12-05 10:00',
        'end_at' => '2026-12-05 09:00',
        'event_type' => 'Rapat',
    ])->assertSessionHasErrors('end_at');
});

test('creating a user validates email uniqueness and requires a role', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    $existing = User::factory()->create();

    $this->actingAs($superAdmin)->post('/admin/users', [
        'name' => 'Pengguna Duplikat',
        'email' => $existing->email,
        'password' => 'password123',
        'role_ids' => [],
    ])->assertSessionHasErrors(['email', 'role_ids']);
});
