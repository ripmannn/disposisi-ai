<?php

namespace App\Services;

use App\Models\Event;
use App\Models\IncomingLetter;
use App\Models\OutgoingLetter;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use RuntimeException;
use SimpleXMLElement;
use ZipArchive;

class SpreadsheetService
{
    /**
     * @param  Collection<int, IncomingLetter>  $letters
     */
    public function exportIncomingLetters(Collection $letters): string
    {
        $headers = [
            'Nomor Agenda',
            'Nomor Surat',
            'Tanggal Surat',
            'Tanggal Terima',
            'Asal Surat',
            'Perihal',
            'Urgensi',
            'Status',
            'Status Ekstraksi AI',
        ];

        $rows = array_values($letters->map(static fn (IncomingLetter $letter): array => [
            (string) ($letter->agenda_number ?? ''),
            (string) ($letter->letter_number ?? ''),
            $letter->letter_date?->format('Y-m-d') ?? '',
            $letter->received_date?->format('Y-m-d') ?? '',
            (string) ($letter->sender ?? ''),
            (string) ($letter->subject ?? ''),
            $letter->urgency->value,
            $letter->status->value,
            $letter->extraction_status->value,
        ])->all());

        return $this->writeXlsx('Surat Masuk', $headers, $rows);
    }

    /**
     * @param  Collection<int, OutgoingLetter>  $letters
     */
    public function exportOutgoingLetters(Collection $letters): string
    {
        $headers = [
            'Nomor Surat',
            'Tanggal Surat',
            'Jenis Naskah',
            'Tingkatan',
            'Klasifikasi',
            'Tujuan',
            'Perihal',
        ];

        $rows = array_values($letters->map(static fn (OutgoingLetter $letter): array => [
            $letter->letter_number,
            $letter->letter_date->format('Y-m-d'),
            $letter->manuscriptType !== null ? $letter->manuscriptType->name : '',
            $letter->letterLevel !== null ? $letter->letterLevel->name : '',
            ($letter->classification !== null ? $letter->classification->code : '').' - '.($letter->classification !== null ? $letter->classification->name : ''),
            $letter->recipient,
            $letter->subject,
        ])->all());

        return $this->writeXlsx('Surat Keluar', $headers, $rows);
    }

    /**
     * @param  Collection<int, Event>  $events
     */
    public function exportEvents(Collection $events): string
    {
        $headers = [
            'Judul Kegiatan',
            'Jenis Kegiatan',
            'Waktu Mulai',
            'Waktu Selesai',
            'Lokasi',
            'Peserta',
            'Catatan',
        ];

        $rows = array_values($events->map(static fn (Event $event): array => [
            $event->title,
            $event->event_type,
            $event->start_at->format('Y-m-d H:i'),
            $event->end_at->format('Y-m-d H:i'),
            (string) ($event->location ?? ''),
            $event->participants->pluck('name')->implode(', '),
            (string) ($event->notes ?? ''),
        ])->all());

        return $this->writeXlsx('Jadwal Kegiatan', $headers, $rows);
    }

    /**
     * Parse an uploaded .xlsx or .csv file for IncomingLetter bulk import.
     *
     * @return array{rows: list<array<string, string>>, errors: list<string>}
     */
    public function parseIncomingImport(string $absolutePath, string $extension): array
    {
        $ext = strtolower($extension);
        $rawRows = $ext === 'csv'
            ? $this->readCsv($absolutePath)
            : $this->readXlsx($absolutePath);

        if (count($rawRows) < 2) {
            return ['rows' => [], 'errors' => ['File impor kosong atau tidak memiliki baris data.']];
        }

        $header = array_map(
            static fn (string $col): string => Str::slug(trim($col), '_'),
            $rawRows[0],
        );

        $rows = [];
        $errors = [];

        foreach (array_slice($rawRows, 1) as $index => $values) {
            $lineNumber = $index + 2;
            $mapped = [];
            foreach ($header as $colIdx => $key) {
                $mapped[$key] = trim((string) ($values[$colIdx] ?? ''));
            }

            $letterNumber = $mapped['nomor_surat'] ?? $mapped['letter_number'] ?? '';
            $sender = $mapped['asal_surat'] ?? $mapped['sender'] ?? '';
            $subject = $mapped['perihal'] ?? $mapped['subject'] ?? '';
            $letterDate = $mapped['tanggal_surat'] ?? $mapped['letter_date'] ?? '';
            $receivedDate = $mapped['tanggal_terima'] ?? $mapped['received_date'] ?? $letterDate;
            $urgency = $mapped['urgensi'] ?? $mapped['urgency'] ?? 'Biasa';

            if ($letterNumber === '' && $sender === '' && $subject === '') {
                continue;
            }

            if ($sender === '' || $subject === '') {
                $errors[] = "Baris {$lineNumber}: Asal surat dan perihal wajib diisi.";

                continue;
            }

            $rows[] = [
                'letter_number' => $letterNumber,
                'sender' => $sender,
                'subject' => $subject,
                'letter_date' => $letterDate !== '' ? $letterDate : now()->toDateString(),
                'received_date' => $receivedDate !== '' ? $receivedDate : now()->toDateString(),
                'urgency' => in_array($urgency, ['Biasa', 'Penting', 'Sangat Penting', 'Rahasia', 'Sangat Rahasia'], true) ? $urgency : 'Biasa',
            ];
        }

        return ['rows' => $rows, 'errors' => $errors];
    }

    /**
     * @param  list<string>  $headers
     * @param  list<list<string>>  $rows
     */
    private function writeXlsx(string $sheetName, array $headers, array $rows): string
    {
        $tempDir = storage_path('app/private/tmp_xlsx');
        File::ensureDirectoryExists($tempDir);
        $filePath = $tempDir.DIRECTORY_SEPARATOR.Str::random(16).'.xlsx';

        $allRows = array_merge([$headers], $rows);
        $sheetRowsXml = [];

        foreach ($allRows as $rIdx => $row) {
            $rowNum = $rIdx + 1;
            $cellsXml = [];
            foreach ($row as $cIdx => $value) {
                $colRef = $this->columnLetter($cIdx).$rowNum;
                $escaped = htmlspecialchars($value, ENT_XML1 | ENT_QUOTES, 'UTF-8');
                $cellsXml[] = "<c r=\"{$colRef}\" t=\"inlineStr\"><is><t>{$escaped}</t></is></c>";
            }
            $sheetRowsXml[] = "<row r=\"{$rowNum}\">".implode('', $cellsXml).'</row>';
        }

        $safeSheetName = htmlspecialchars(Str::limit($sheetName, 31, ''), ENT_XML1 | ENT_QUOTES, 'UTF-8');

        $sheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            .'<sheetData>'.implode('', $sheetRowsXml).'</sheetData>'
            .'</worksheet>';

        $workbookXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
            .'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            ."<sheets><sheet name=\"{$safeSheetName}\" sheetId=\"1\" r:id=\"rId1\"/></sheets>"
            .'</workbook>';

        $contentTypesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            .'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            .'<Default Extension="xml" ContentType="application/xml"/>'
            .'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            .'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            .'</Types>';

        $rootRelsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            .'</Relationships>';

        $workbookRelsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
            .'</Relationships>';

        $zip = new ZipArchive;
        if ($zip->open($filePath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException('Gagal membuat file XLSX.');
        }

        $zip->addFromString('[Content_Types].xml', $contentTypesXml);
        $zip->addFromString('_rels/.rels', $rootRelsXml);
        $zip->addFromString('xl/workbook.xml', $workbookXml);
        $zip->addFromString('xl/_rels/workbook.xml.rels', $workbookRelsXml);
        $zip->addFromString('xl/worksheets/sheet1.xml', $sheetXml);
        $zip->close();

        return $filePath;
    }

    /**
     * @return list<list<string>>
     */
    private function readCsv(string $path): array
    {
        $rows = [];
        $handle = fopen($path, 'rb');
        if ($handle === false) {
            return [];
        }

        while (($line = fgetcsv($handle)) !== false) {
            $rows[] = array_map(static fn (?string $cell): string => (string) $cell, $line);
        }
        fclose($handle);

        return $rows;
    }

    /**
     * @return list<list<string>>
     */
    private function readXlsx(string $path): array
    {
        $zip = new ZipArchive;
        if ($zip->open($path) !== true) {
            return [];
        }

        $sharedStrings = [];
        $sharedXmlStr = $zip->getFromName('xl/sharedStrings.xml');
        if (is_string($sharedXmlStr)) {
            $sharedXml = @simplexml_load_string($sharedXmlStr);
            if ($sharedXml instanceof SimpleXMLElement) {
                foreach ($sharedXml->si as $si) {
                    $sharedStrings[] = (string) ($si->t ?? '');
                }
            }
        }

        $sheetXmlStr = $zip->getFromName('xl/worksheets/sheet1.xml');
        $zip->close();

        if (! is_string($sheetXmlStr)) {
            return [];
        }

        $sheetXml = @simplexml_load_string($sheetXmlStr);
        if (! $sheetXml instanceof SimpleXMLElement || ! isset($sheetXml->sheetData)) {
            return [];
        }

        $rows = [];
        foreach ($sheetXml->sheetData->row as $row) {
            $rowValues = [];
            foreach ($row->c as $cell) {
                $type = (string) ($cell['t'] ?? '');
                $ref = (string) ($cell['r'] ?? '');
                $colIdx = $this->columnIndexFromRef($ref);

                if ($type === 's') {
                    $idx = (int) $cell->v;
                    $val = $sharedStrings[$idx] ?? '';
                } elseif ($type === 'inlineStr') {
                    $val = (string) ($cell->is->t ?? '');
                } else {
                    $val = (string) ($cell->v ?? '');
                }

                while (count($rowValues) < $colIdx) {
                    $rowValues[] = '';
                }
                $rowValues[$colIdx] = $val;
            }
            $rows[] = array_values($rowValues);
        }

        return $rows;
    }

    private function columnLetter(int $index): string
    {
        $letter = '';
        $num = $index + 1;
        while ($num > 0) {
            $mod = ($num - 1) % 26;
            $letter = chr(65 + $mod).$letter;
            $num = intdiv($num - 1, 26);
        }

        return $letter;
    }

    private function columnIndexFromRef(string $ref): int
    {
        $letters = preg_replace('/[^A-Z]/', '', strtoupper($ref)) ?? '';
        $index = 0;
        $length = strlen($letters);
        for ($i = 0; $i < $length; $i++) {
            $index = ($index * 26) + (ord($letters[$i]) - 64);
        }

        return max(0, $index - 1);
    }
}
