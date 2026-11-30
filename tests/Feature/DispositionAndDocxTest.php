<?php

use App\Enums\DispositionStatus;
use App\Models\Disposition;
use App\Models\IncomingLetter;
use App\Models\User;
use Database\Seeders\RbacSeeder;
use Database\Seeders\SystemSettingSeeder;
use Illuminate\Support\Facades\Storage;

beforeEach(function (): void {
    Storage::fake('local');
    $this->seed([RbacSeeder::class, SystemSettingSeeder::class]);
});

test('disposition requires final incoming letter, supports recipient status update, and generates docx', function () {
    $admin = User::factory()->withRole('admin')->create();
    $pegawai = User::factory()->withRole('pegawai')->create();

    $draftLetter = IncomingLetter::factory()->draft()->create(['created_by' => $admin->id]);
    $finalLetter = IncomingLetter::factory()->create(['created_by' => $admin->id]);

    // Draft letter cannot be dispositioned.
    $this->actingAs($admin)->post('/dispositions', [
        'incoming_letter_id' => $draftLetter->id,
        'instruction' => 'Tindak lanjuti segera.',
        'recipient_ids' => [$pegawai->id],
    ])->assertSessionHasErrors('incoming_letter_id');

    // Final letter can be dispositioned.
    $this->actingAs($admin)->post('/dispositions', [
        'incoming_letter_id' => $finalLetter->id,
        'instruction' => 'Siapkan bahan rapat untuk Sestama.',
        'recipient_ids' => [$pegawai->id],
    ])->assertRedirect();

    $disposition = Disposition::query()->firstOrFail();

    // Assigned pegawai can view and update response status.
    $this->actingAs($pegawai)->get(route('dispositions.show', $disposition))->assertOk();
    $this->actingAs($pegawai)->patch(route('dispositions.status', $disposition), [
        'status' => DispositionStatus::Completed->value,
        'response_notes' => 'Bahan paparan telah dikirim ke Sestama.',
    ])->assertRedirect();

    expect($disposition->fresh()?->status)->toBe(DispositionStatus::Completed);

    // Generate & verify real DOCX archive.
    $this->actingAs($admin)
        ->postJson("/api/dispositions/{$disposition->id}/generate")
        ->assertOk()
        ->assertJson(['success' => true]);

    $disposition->refresh();
    Storage::disk('local')->assertExists((string) $disposition->document_path);

    $zip = new ZipArchive;
    $opened = $zip->open(Storage::disk('local')->path((string) $disposition->document_path));
    expect($opened)->toBeTrue();
    $xml = $zip->getFromName('word/document.xml');
    $zip->close();

    expect($xml)->toContain($disposition->disposition_number)
        ->toContain('Siapkan bahan rapat untuk Sestama.');

    $this->actingAs($admin)->get("/api/dispositions/{$disposition->id}/download")->assertOk();
});
