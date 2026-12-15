<?php

use App\Models\Disposition;
use App\Models\IncomingLetter;
use App\Models\Sender;
use App\Models\User;
use App\Services\DispositionDocumentService;
use Database\Seeders\RbacSeeder;
use Database\Seeders\SystemSettingSeeder;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function (): void {
    Storage::fake('local');
    $this->seed([RbacSeeder::class, SystemSettingSeeder::class]);
});

test('admin can manage the sender master', function () {
    $admin = User::factory()->withRole('sekretaris')->create();

    $this->actingAs($admin)->post('/master/senders', [
        'code' => 'DTMS',
        'name' => 'Direktur Metodologi Statistik dan Sains Data',
        'is_active' => true,
    ])->assertRedirect();

    $sender = Sender::query()->where('code', 'DTMS')->firstOrFail();

    $this->actingAs($admin)->put("/master/senders/{$sender->id}", [
        'code' => 'DTMS',
        'name' => 'Direktorat Metodologi Statistik dan Sains Data',
        'is_active' => false,
    ])->assertRedirect();

    expect($sender->fresh()?->name)->toBe('Direktorat Metodologi Statistik dan Sains Data')
        ->and($sender->fresh()?->is_active)->toBeFalse();

    $this->actingAs($admin)->delete("/master/senders/{$sender->id}")->assertRedirect();

    expect(Sender::query()->whereKey($sender->id)->exists())->toBeFalse();
});

test('a user without the manage permission cannot create senders', function () {
    $pegawai = User::factory()->withRole('pegawai')->create();

    $this->actingAs($pegawai)
        ->post('/master/senders', ['code' => 'X', 'name' => 'Y'])
        ->assertForbidden();
});

test('the user management page exposes the division list', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    Sender::query()->create(['code' => 'DTMS', 'name' => 'Contoh', 'is_active' => true]);

    $this->actingAs($superAdmin)
        ->get('/admin/users')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/users')
            ->has('senders', 1)
            ->where('senders.0.code', 'DTMS')
        );
});

test('the incoming letter form receives the sender list', function () {
    $admin = User::factory()->withRole('sekretaris')->create();
    Sender::query()->create(['code' => 'DTMS', 'name' => 'Contoh', 'is_active' => true]);

    $this->actingAs($admin)
        ->get('/incoming-letters/create')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('IncomingLetters/create')
            ->has('senders', 1)
            ->where('senders.0.code', 'DTMS')
        );
});

test('the disposition docx prints the sender abbreviation', function () {
    $admin = User::factory()->withRole('sekretaris')->create();

    $letter = IncomingLetter::factory()->create([
        'sender' => 'Direktur Metodologi Statistik dan Sains Data',
        'sender_code' => 'DTMS',
        'created_by' => $admin->id,
    ]);

    $disposition = Disposition::factory()->create([
        'incoming_letter_id' => $letter->id,
        'forward_entry_ids' => [],
        'created_by' => $admin->id,
    ]);

    $path = app(DispositionDocumentService::class)->generateDocx($disposition);

    $zip = new ZipArchive;
    $zip->open(Storage::disk('local')->path($path));
    $xml = $zip->getFromName('word/document.xml');
    $zip->close();

    expect($xml)->toContain('DTMS');
});
