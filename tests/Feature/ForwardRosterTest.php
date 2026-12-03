<?php

use App\Models\ForwardRosterEntry;
use App\Models\User;
use Database\Seeders\RbacSeeder;

beforeEach(function (): void {
    $this->seed(RbacSeeder::class);
});

test('super admin can manage the forward roster', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    $member = User::factory()->create();

    $this->actingAs($superAdmin)->post('/admin/roster', [
        'division_name' => 'Divisi Baru',
        'member_user_ids' => [$member->id],
        'is_active' => true,
    ])->assertRedirect();

    $entry = ForwardRosterEntry::query()->where('division_name', 'Divisi Baru')->firstOrFail();
    expect($entry->members()->count())->toBe(1)
        ->and($entry->members()->first()->user_id)->toBe($member->id);

    $this->actingAs($superAdmin)->post('/admin/roster', [
        'division_name' => 'Divisi Kedua',
        'member_user_ids' => [],
    ])->assertRedirect();

    $second = ForwardRosterEntry::query()->where('division_name', 'Divisi Kedua')->firstOrFail();
    expect($second->sort_order)->toBeGreaterThan($entry->sort_order);

    $this->actingAs($superAdmin)
        ->patch("/admin/roster/{$second->id}/move", ['direction' => 'up'])
        ->assertRedirect();

    expect($second->fresh()->sort_order)->toBeLessThan($entry->fresh()->sort_order);

    $this->actingAs($superAdmin)->put("/admin/roster/{$entry->id}", [
        'division_name' => 'Divisi Diubah',
        'member_user_ids' => [],
        'is_active' => false,
    ])->assertRedirect();

    expect($entry->fresh()->division_name)->toBe('Divisi Diubah')
        ->and($entry->fresh()->is_active)->toBeFalse()
        ->and($entry->fresh()->members()->count())->toBe(0);

    $this->actingAs($superAdmin)->delete("/admin/roster/{$entry->id}")->assertRedirect();
    expect(ForwardRosterEntry::query()->whereKey($entry->id)->exists())->toBeFalse();
});

test('a user without the manage permission cannot change the forward roster', function () {
    $pegawai = User::factory()->withRole('pegawai')->create();

    $this->actingAs($pegawai)
        ->post('/admin/roster', ['division_name' => 'Percobaan'])
        ->assertForbidden();
});

test('roster order can be set manually and must be unique', function () {
    $superAdmin = User::factory()->superAdmin()->create();

    $this->actingAs($superAdmin)->post('/admin/roster', [
        'division_name' => 'Divisi Sepuluh',
        'sort_order' => 10,
    ])->assertRedirect();

    $entry = ForwardRosterEntry::query()->where('division_name', 'Divisi Sepuluh')->firstOrFail();
    expect($entry->sort_order)->toBe(10);

    // A duplicate number is rejected on create.
    $this->actingAs($superAdmin)->post('/admin/roster', [
        'division_name' => 'Divisi Bentrok',
        'sort_order' => 10,
    ])->assertSessionHasErrors('sort_order');

    expect(ForwardRosterEntry::query()->where('division_name', 'Divisi Bentrok')->exists())->toBeFalse();

    // Updating another entry onto a used number is rejected too.
    $other = ForwardRosterEntry::query()->create([
        'division_name' => 'Divisi Lain',
        'sort_order' => 11,
        'is_active' => true,
    ]);

    $this->actingAs($superAdmin)->put("/admin/roster/{$other->id}", [
        'division_name' => 'Divisi Lain',
        'sort_order' => 10,
    ])->assertSessionHasErrors('sort_order');

    expect($other->fresh()->sort_order)->toBe(11);
});
