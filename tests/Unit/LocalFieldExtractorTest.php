<?php

use App\Services\LocalFieldExtractor;

test('it extracts metadata candidates from ocr text', function () {
    $text = implode("\n", [
        'BADAN PUSAT STATISTIK',
        'Nomor : B-123/DTMS/OT.01.01/XII/2026',
        'Tanggal : 3 Desember 2026',
        'Perihal : Undangan Rapat Koordinasi',
        '',
        'Direktur Metodologi Statistik dan Sains Data,',
        'Setia Pramana',
    ]);

    $fields = (new LocalFieldExtractor)->extract($text);

    expect($fields['letter_number'])->toContain('B-123/DTMS/OT.01.01/XII/2026')
        ->and($fields['letter_date'])->toContain('2026-12-03')
        ->and($fields['subject'])->toContain('Undangan Rapat Koordinasi')
        ->and($fields['sender'])->toContain('Direktur Metodologi Statistik dan Sains Data');
});

test('it ranks the signature-block sender before the letterhead', function () {
    $text = implode("\n", [
        'BADAN PUSAT STATISTIK',
        'Ringkasan',
        'Direktur Metodologi Statistik dan Sains Data,',
        'Setia Pramana',
    ]);

    $senders = (new LocalFieldExtractor)->extract($text)['sender'];

    expect($senders[0])->toBe('Direktur Metodologi Statistik dan Sains Data');
});

test('it reads the labelled table and joins a wrapped subject', function () {
    $text = implode("\n", [
        'BADAN PUSAT STATISTIK',
        'SENSUS EKONOMI 2026',
        'Nomor : B-475/03100/KP.000/2026',
        'Sifat : Biasa',
        'Lampiran : 1 (satu) set',
        'Hal : Undangan Rapat Analisis Beban Kerja',
        'Jabatan Fungsional Surveyor Pemetaan',
        '',
        'Yth. Bapak/Ibu/Saudara/i',
        'Jakarta, 13 November 2026',
        '',
        'Direktur Metodologi Statistik',
        'dan Sains Data,',
        'Setia Pramana',
    ]);

    $fields = (new LocalFieldExtractor)->extract($text);

    expect($fields['letter_number'][0])->toBe('B-475/03100/KP.000/2026')
        ->and($fields['letter_date'])->toContain('2026-11-13')
        ->and($fields['subject'][0])->toBe('Undangan Rapat Analisis Beban Kerja Jabatan Fungsional Surveyor Pemetaan')
        ->and($fields['sender'])->toContain('Direktur Metodologi Statistik dan Sains Data');
});

test('it merges a colon that sits on its own line', function () {
    $text = "Nomor\n: B-9/XII/2026\nHal\n: Uji Coba\n";

    $fields = (new LocalFieldExtractor)->extract($text);

    expect($fields['letter_number'])->toContain('B-9/XII/2026')
        ->and($fields['subject'])->toContain('Uji Coba');
});

test('it still reads fields when ocr drops the table labels', function () {
    $text = implode("\n", [
        '+ B-475/03100/KP.000/2026',
        ': Biasa',
        '1 (satu) set',
        ': Undangan Rapat Analisis Beban Kerja',
        'Jabatan Fungsional Surveyor Pemetaan',
        'Ng',
        'Jakarta, 13 November 2026',
        'Direktur Metodologi Statistik',
        'dan Sains Data,',
    ]);

    $fields = (new LocalFieldExtractor)->extract($text);

    expect($fields['letter_number'][0])->toBe('B-475/03100/KP.000/2026')
        ->and($fields['letter_date'])->toContain('2026-11-13')
        ->and($fields['subject'][0])->toBe('Undangan Rapat Analisis Beban Kerja Jabatan Fungsional Surveyor Pemetaan')
        ->and($fields['sender'])->toContain('Direktur Metodologi Statistik dan Sains Data')
        ->and($fields['urgency'][0])->toBe('Biasa');
});

test('it ranks the most confidential urgency and reads a sifat row', function () {
    $fields = (new LocalFieldExtractor)->extract("Sifat : Sangat Rahasia\nHal : Dokumen Rahasia\n");

    expect($fields['urgency'])->toContain('Sangat Rahasia')
        ->and($fields['urgency'])->not->toContain('Rahasia')
        ->and($fields['urgency'][0])->toBe('Sangat Rahasia');
});
