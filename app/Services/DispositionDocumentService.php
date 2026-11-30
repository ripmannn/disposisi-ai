<?php

namespace App\Services;

use App\Enums\LetterUrgency;
use App\Models\Disposition;
use App\Models\SystemSetting;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use ZipArchive;

class DispositionDocumentService
{
    /**
     * Generate an official printable DOCX disposition sheet and store it privately.
     */
    public function generateDocx(Disposition $disposition): string
    {
        $disposition->loadMissing(['incomingLetter', 'recipients.user', 'creator']);
        $letter = $disposition->incomingLetter;

        $institution = SystemSetting::getValue('institution_name', (string) config('arsify.disposition.institution_name')) ?: 'BADAN PUSAT STATISTIK';
        $unit = SystemSetting::getValue('unit_name', (string) config('arsify.disposition.unit_name')) ?: 'SEKRETARIAT UTAMA';
        $address = SystemSetting::getValue('institution_address', (string) config('arsify.disposition.address')) ?: '';
        $headerTitle = SystemSetting::getValue('disposition_header_title', 'LEMBAR DISPOSISI') ?: 'LEMBAR DISPOSISI';

        $recipientsText = $disposition->recipients
            ->map(static fn ($item, int $idx): string => ($idx + 1).'. '.($item->user !== null ? $item->user->name : '-').($item->user !== null && $item->user->position !== null ? ' ('.$item->user->position.')' : ''))
            ->implode("\n");
        if ($recipientsText === '') {
            $recipientsText = '-';
        }

        $urgency = $letter !== null ? $letter->urgency : LetterUrgency::Biasa;
        $urgencyLine = implode('    ', [
            ($urgency === LetterUrgency::Biasa ? '[X]' : '[ ]').' Biasa',
            ($urgency === LetterUrgency::Penting ? '[X]' : '[ ]').' Penting',
            ($urgency === LetterUrgency::SangatPenting ? '[X]' : '[ ]').' Sangat Penting',
            ($urgency === LetterUrgency::Rahasia ? '[X]' : '[ ]').' Rahasia',
        ]);

        $documentXml = $this->buildDocumentXml([
            'institution' => $institution,
            'unit' => $unit,
            'address' => $address,
            'header_title' => $headerTitle,
            'disposition_number' => $disposition->disposition_number,
            'agenda_number' => $letter !== null ? ($letter->agenda_number ?? '-') : '-',
            'letter_number' => $letter !== null ? ($letter->letter_number ?? '-') : '-',
            'letter_date' => $letter?->letter_date?->format('d-m-Y') ?? '-',
            'received_date' => $letter?->received_date?->format('d-m-Y') ?? '-',
            'sender' => $letter !== null ? ($letter->sender ?? '-') : '-',
            'subject' => $letter !== null ? ($letter->subject ?? '-') : '-',
            'urgency_line' => $urgencyLine,
            'recipients' => $recipientsText,
            'instruction' => $disposition->instruction,
            'notes' => $disposition->notes ?? '-',
            'due_date' => $disposition->due_date?->format('d-m-Y') ?? '-',
            'creator_name' => $disposition->creator !== null ? $disposition->creator->name : 'Pimpinan Sestama',
            'generated_at' => now()->format('d-m-Y H:i'),
        ]);

        $relativePath = 'dispositions/'.$disposition->disposition_number.'.docx';
        Storage::disk('local')->makeDirectory('dispositions');
        $absolutePath = Storage::disk('local')->path($relativePath);

        $zip = new ZipArchive;
        if ($zip->open($absolutePath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException('Gagal membuat arsip DOCX lembar disposisi.');
        }

        $zip->addFromString('[Content_Types].xml', $this->contentTypesXml());
        $zip->addFromString('_rels/.rels', $this->rootRelsXml());
        $zip->addFromString('word/_rels/document.xml.rels', $this->documentRelsXml());
        $zip->addFromString('word/document.xml', $documentXml);
        $zip->close();

        $disposition->update(['document_path' => $relativePath]);

        return $relativePath;
    }

    /**
     * @param  array<string, string>  $data
     */
    private function buildDocumentXml(array $data): string
    {
        $esc = static fn (string $value): string => htmlspecialchars($value, ENT_XML1 | ENT_QUOTES, 'UTF-8');

        $paragraph = static function (string $text, bool $bold = false, int $sizeHalfPt = 22, string $align = 'left') use ($esc): string {
            $lines = explode("\n", $text);
            $runs = [];
            foreach ($lines as $idx => $line) {
                if ($idx > 0) {
                    $runs[] = '<w:r><w:br/></w:r>';
                }
                $rPr = '<w:rPr>'.($bold ? '<w:b/>' : '')."<w:sz w:val=\"{$sizeHalfPt}\"/><w:szCs w:val=\"{$sizeHalfPt}\"/></w:rPr>";
                $runs[] = '<w:r>'.$rPr.'<w:t xml:space="preserve">'.$esc($line).'</w:t></w:r>';
            }

            return '<w:p><w:pPr><w:jc w:val="'.$align.'"/><w:spacing w:before="60" w:after="60"/></w:pPr>'.implode('', $runs).'</w:p>';
        };

        $row = static function (string $label, string $value) use ($paragraph): string {
            return '<w:tr>'
                .'<w:tc><w:tcPr><w:tcW w:w="2800" w:type="dxa"/></w:tcPr>'.$paragraph($label, true, 20).'</w:tc>'
                .'<w:tc><w:tcPr><w:tcW w:w="6400" w:type="dxa"/></w:tcPr>'.$paragraph($value, false, 20).'</w:tc>'
                .'</w:tr>';
        };

        $rows = implode('', [
            $row('Nomor Disposisi', $data['disposition_number']),
            $row('Nomor Agenda', $data['agenda_number']),
            $row('Asal Surat', $data['sender']),
            $row('Nomor Surat', $data['letter_number']),
            $row('Tanggal Surat / Terima', $data['letter_date'].' / '.$data['received_date']),
            $row('Perihal', $data['subject']),
            $row('Sifat / Urgensi', $data['urgency_line']),
            $row('Diteruskan Kepada', $data['recipients']),
            $row('Isi Disposisi / Arahan', $data['instruction']),
            $row('Catatan Tambahan', $data['notes']),
            $row('Batas Tindak Lanjut', $data['due_date']),
        ]);

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            .'<w:body>'
            .$paragraph($data['institution'], true, 26, 'center')
            .$paragraph($data['unit'], true, 24, 'center')
            .($data['address'] !== '' ? $paragraph($data['address'], false, 18, 'center') : '')
            .$paragraph($data['header_title'], true, 26, 'center')
            .'<w:tbl>'
            .'<w:tblPr><w:tblW w:w="9200" w:type="dxa"/>'
            .'<w:tblBorders>'
            .'<w:top w:val="single" w:sz="6" w:space="0" w:color="1E3A8A"/>'
            .'<w:left w:val="single" w:sz="6" w:space="0" w:color="1E3A8A"/>'
            .'<w:bottom w:val="single" w:sz="6" w:space="0" w:color="1E3A8A"/>'
            .'<w:right w:val="single" w:sz="6" w:space="0" w:color="1E3A8A"/>'
            .'<w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>'
            .'<w:insideV w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>'
            .'</w:tblBorders></w:tblPr>'
            .$rows
            .'</w:tbl>'
            .$paragraph("\nJakarta, ".$data['generated_at']."\nPemberi Disposisi,\n\n\n".$data['creator_name'], false, 20, 'right')
            .'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000"/></w:sectPr>'
            .'</w:body></w:document>';
    }

    private function contentTypesXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            .'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            .'<Default Extension="xml" ContentType="application/xml"/>'
            .'<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
            .'</Types>';
    }

    private function rootRelsXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
            .'</Relationships>';
    }

    private function documentRelsXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>';
    }
}
