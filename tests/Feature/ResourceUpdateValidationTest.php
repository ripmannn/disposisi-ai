<?php

use App\Models\IncomingLetter;
use App\Models\OutgoingLetter;
use App\Models\SystemSetting;
use App\Models\User;
use Database\Seeders\RbacSeeder;
use Database\Seeders\SystemSettingSeeder;
use Illuminate\Support\Facades\DB;

beforeEach(function (): void {
    $this->seed(RbacSeeder::class);
});

test('editing an incoming letter does not flag its own agenda number as taken', function () {
    $admin = User::factory()->withRole('sekretaris')->create();
    $letter = IncomingLetter::factory()->create(['created_by' => $admin->id]);

    $this->actingAs($admin)->put(route('incoming-letters.update', $letter), [
        'agenda_number' => $letter->agenda_number,
        'letter_number' => $letter->letter_number,
        'letter_date' => $letter->letter_date?->format('Y-m-d'),
        'received_date' => $letter->received_date?->format('Y-m-d'),
        'sender' => $letter->sender,
        'subject' => $letter->subject,
        'urgency' => 'Penting',
    ])->assertRedirect(route('incoming-letters.show', $letter));

    expect($letter->fresh()?->urgency->value)->toBe('Penting');
});

test('editing an outgoing letter does not flag its own number as taken', function () {
    $admin = User::factory()->withRole('sekretaris')->create();
    $letter = OutgoingLetter::factory()->create(['created_by' => $admin->id]);

    $this->actingAs($admin)->put(route('outgoing-letters.update', $letter), [
        'letter_number' => $letter->letter_number,
        'letter_date' => $letter->letter_date->format('Y-m-d'),
        'recipient' => $letter->recipient,
        'subject' => 'Perihal surat yang diperbarui',
        'notes' => $letter->notes,
    ])->assertRedirect(route('outgoing-letters.show', $letter));

    expect($letter->fresh()?->subject)->toBe('Perihal surat yang diperbarui');
});

test('pengaturan sistem di-cache dan langsung diperbarui saat diubah', function () {
    $this->seed(SystemSettingSeeder::class);
    $key = SystemSetting::query()->value('key');
    SystemSetting::setValue($key, 'awal');

    DB::enableQueryLog();
    SystemSetting::getValue($key);
    SystemSetting::getValue('kunci_lain', 'x');
    $queries = count(DB::getQueryLog());
    expect($queries)->toBeLessThanOrEqual(1);

    SystemSetting::setValue($key, 'baru');
    expect(SystemSetting::getValue($key))->toBe('baru');

    SystemSetting::query()->where('key', $key)->first()?->update(['value' => 'lewat model']);
    expect(SystemSetting::getValue($key))->toBe('lewat model')
        ->and(SystemSetting::getValue('tidak_ada', 'default'))->toBe('default');
});
