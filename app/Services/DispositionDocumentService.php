<?php

namespace App\Services;

use App\Enums\LetterUrgency;
use App\Models\Disposition;
use App\Models\ForwardRosterEntry;
use App\Models\SystemSetting;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use ZipArchive;

class DispositionDocumentService
{
    public function __construct(
        private readonly ForwardRosterService $forwardRoster,
    ) {}

    /**
     * Generate an official printable DOCX disposition sheet matching the BPS template.
     */
    public function generateDocx(Disposition $disposition): string
    {
        $disposition->loadMissing(['incomingLetter', 'recipients.user', 'creator']);
        $letter = $disposition->incomingLetter;

        $institution = SystemSetting::getValue('institution_name', (string) config('arsify.disposition.institution_name')) ?: 'BADAN PUSAT STATISTIK';
        $unit = SystemSetting::getValue('unit_name', (string) config('arsify.disposition.unit_name')) ?: 'SEKRETARIAT UTAMA';
        $headerTitle = SystemSetting::getValue('disposition_header_title', 'LEMBAR DISPOSISI') ?: 'LEMBAR DISPOSISI';

        $urgency = $letter !== null ? $letter->urgency : LetterUrgency::Biasa;
        $tktCode = match ($urgency) {
            LetterUrgency::SangatRahasia => 'S',
            LetterUrgency::Rahasia => 'R',
            LetterUrgency::Biasa => 'B',
            default => null,
        };

        $selectedActions = array_map('intval', $disposition->actions ?? []);
        $selectedEntryIds = array_map('intval', $disposition->forward_entry_ids ?? []);

        $documentXml = $this->buildTemplateDocumentXml([
            'institution' => strtoupper($institution),
            'unit' => strtoupper($unit),
            'header_title' => strtoupper($headerTitle),
            'agenda_number' => $letter !== null ? ($letter->agenda_number ?? '-') : '-',
            'tkt_code' => $tktCode,
            'received_date' => $this->formatIndonesianDate($letter?->received_date),
            'due_date' => $this->formatIndonesianDate($disposition->due_date),
            'letter_date_and_number' => trim(
                $this->formatIndonesianDate($letter?->letter_date).' dan '.($letter !== null ? ($letter->letter_number ?? '-') : '-'),
            ),
            'sender' => $letter !== null ? ($letter->sender_code ?: ($letter->sender ?? '-')) : '-',
            'subject' => $letter !== null ? ($letter->subject ?? '-') : '-',
            'attachment' => $disposition->attachment_info ?? ($letter !== null ? ($letter->file_name ?? '') : ''),
            'instruction' => $disposition->instruction,
            'notes' => $disposition->notes ?? '',
            'selected_actions' => $selectedActions,
            'roster' => array_values(
                $this->forwardRoster->orderedEntries()
                    ->values()
                    ->map(fn (ForwardRosterEntry $entry): array => [
                        'number' => $entry->sort_order,
                        'label' => $entry->division_name,
                        'selected' => in_array($entry->id, $selectedEntryIds, true),
                        'members' => array_values(
                            $entry->members
                                ->map(static fn ($member): string => (string) ($member->name ?? ''))
                                ->all(),
                        ),
                    ])
                    ->all(),
            ),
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
        $zip->addFromString('word/settings.xml', $this->settingsXml());
        $zip->addFromString('word/document.xml', $documentXml);
        $zip->close();

        $disposition->update(['document_path' => $relativePath]);

        return $relativePath;
    }

    private function formatIndonesianDate(?CarbonInterface $date): string
    {
        if ($date === null) {
            return '';
        }

        $months = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember',
        ];

        return $date->day.' '.($months[$date->month] ?? $date->format('F')).' '.$date->year;
    }

    /**
     * Render a number inside a circle for selected roster entries.
     *
     * Uses Unicode circled digits (1-20: ①-⑳) and circled numbers (21-35: ㉑-㉟),
     * which appear as a typed circle around the number in Word/LibreOffice.
     */
    private function circledNumber(int $number): string
    {
        $codePoint = match (true) {
            $number >= 1 && $number <= 20 => 0x2460 + ($number - 1),
            $number >= 21 && $number <= 35 => 0x3251 + ($number - 21),
            default => null,
        };

        return $codePoint !== null ? mb_chr($codePoint, 'UTF-8') : "({$number})";
    }

    /**
     * @param  array{
     *     institution: string,
     *     unit: string,
     *     header_title: string,
     *     agenda_number: string,
     *     tkt_code: ?string,
     *     received_date: string,
     *     due_date: string,
     *     letter_date_and_number: string,
     *     sender: string,
     *     subject: string,
     *     attachment: string,
     *     instruction: string,
     *     notes: string,
     *     selected_actions: list<int>,
     *     roster: list<array{number: int, label: string, selected: bool, members: list<string>}>
     * }  $data
     */
    private function buildTemplateDocumentXml(array $data): string
    {
        $esc = static fn (string $value): string => htmlspecialchars($value, ENT_XML1 | ENT_QUOTES, 'UTF-8');

        $p = static function (string $text, bool $bold = false, int $size = 18, string $align = 'left', int $before = 20, int $after = 20) use ($esc): string {
            $lines = explode("\n", $text);
            $runs = [];
            foreach ($lines as $idx => $line) {
                if ($idx > 0) {
                    $runs[] = '<w:r><w:br/></w:r>';
                }
                $rPr = '<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>'.($bold ? '<w:b/>' : '')."<w:sz w:val=\"{$size}\"/><w:szCs w:val=\"{$size}\"/></w:rPr>";
                $runs[] = '<w:r>'.$rPr.'<w:t xml:space="preserve">'.$esc($line).'</w:t></w:r>';
            }

            return '<w:p><w:pPr><w:jc w:val="'.$align.'"/><w:spacing w:before="'.$before.'" w:after="'.$after.'"/></w:pPr>'.implode('', $runs).'</w:p>';
        };

        // Circled number using Word's own "enclose character" construct: an EQ
        // field with the overstrike switch and centre alignment, EQ \o\ac(○,7).
        // \ac overstrikes both arguments centred on each other (x and y), so the
        // circle sits centred on the digit whatever its width; the circle run is
        // enlarged so it actually encloses the number. The cached field result is
        // a Unicode circled glyph, so viewers that do not evaluate the field still
        // show a circle instead of a bare digit.
        $enclosed = function (int $number) use ($esc): string {
            $rpr = static fn (int $size): string => '<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="'.$size.'"/><w:szCs w:val="'.$size.'"/></w:rPr>';
            $text = $esc((string) $number);
            $circle = "\u{25CB}";

            return '<w:r><w:fldChar w:fldCharType="begin"/></w:r>'
                .'<w:r>'.$rpr(26).'<w:instrText xml:space="preserve"> EQ \o\ac(</w:instrText></w:r>'
                .'<w:r>'.$rpr(26).'<w:instrText>'.$circle.'</w:instrText></w:r>'
                .'<w:r>'.$rpr(17).'<w:instrText>,</w:instrText></w:r>'
                .'<w:r>'.$rpr(17).'<w:instrText>'.$text.'</w:instrText></w:r>'
                .'<w:r>'.$rpr(17).'<w:instrText>)</w:instrText></w:r>'
                .'<w:r><w:fldChar w:fldCharType="separate"/></w:r>'
                .'<w:r>'.$rpr(17).'<w:t>'.$this->circledNumber($number).'</w:t></w:r>'
                .'<w:r><w:fldChar w:fldCharType="end"/></w:r>';
        };

        $tktDisplay = implode(' / ', array_map(
            static fn (string $code): string => $code === $data['tkt_code'] ? "[{$code}]" : $code,
            ['S', 'R', 'B'],
        ));

        // Left column: 1..20 standard disposition actions.
        $actionParagraphs = [];
        foreach (Disposition::STANDARD_ACTIONS as $num => $label) {
            $isSelected = in_array($num, $data['selected_actions'], true);
            $prefix = $isSelected ? "({$num}) " : "{$num}.  ";
            $actionParagraphs[] = $p($prefix.$label, $isSelected, 17, 'left', 15, 15);
        }

        // Middle column: numbered divisions, circled when selected, with their members.
        $rosterParagraphs = [];
        $labelRpr = '<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="17"/><w:szCs w:val="17"/></w:rPr>';

        foreach ($data['roster'] as $entry) {
            if ($entry['selected']) {
                $rosterParagraphs[] = '<w:p><w:pPr><w:jc w:val="left"/><w:spacing w:before="15" w:after="0"/></w:pPr>'
                    .$enclosed((int) $entry['number'])
                    .'<w:r>'.$labelRpr.'<w:t xml:space="preserve"> '.$esc($entry['label'].' :').'</w:t></w:r>'
                    .'</w:p>';
            } else {
                $rosterParagraphs[] = $p($entry['number'].'. '.$entry['label'].' :', true, 17, 'left', 15, 0);
            }

            if ($entry['members'] === []) {
                $rosterParagraphs[] = $p('     -  _______________________________', false, 17, 'left', 0, 15);
            }

            foreach ($entry['members'] as $name) {
                $rosterParagraphs[] = $p('     -  '.$name, false, 17, 'left', 0, 15);
            }
        }

        $notesText = trim($data['instruction'].($data['notes'] !== '' ? "\n\nCatatan:\n".$data['notes'] : ''));
        $cellBorders = '<w:tcBorders>'
            .'<w:top w:val="single" w:sz="6" w:space="0" w:color="000000"/>'
            .'<w:left w:val="single" w:sz="6" w:space="0" w:color="000000"/>'
            .'<w:bottom w:val="single" w:sz="6" w:space="0" w:color="000000"/>'
            .'<w:right w:val="single" w:sz="6" w:space="0" w:color="000000"/>'
            .'</w:tcBorders>';

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            .'<w:body>'
            .$p($data['institution'], true, 24, 'center', 0, 20)
            .$p($data['unit'], true, 22, 'center', 0, 80)
            .'<w:tbl>'
            .'<w:tblPr><w:tblW w:w="9800" w:type="dxa"/>'
            .'<w:tblBorders>'
            .'<w:top w:val="single" w:sz="8" w:space="0" w:color="000000"/>'
            .'<w:left w:val="single" w:sz="8" w:space="0" w:color="000000"/>'
            .'<w:bottom w:val="single" w:sz="8" w:space="0" w:color="000000"/>'
            .'<w:right w:val="single" w:sz="8" w:space="0" w:color="000000"/>'
            .'<w:insideH w:val="single" w:sz="6" w:space="0" w:color="000000"/>'
            .'<w:insideV w:val="single" w:sz="6" w:space="0" w:color="000000"/>'
            .'</w:tblBorders></w:tblPr>'
            .'<w:tblGrid>'
            .'<w:gridCol w:w="2700"/>'
            .'<w:gridCol w:w="2500"/>'
            .'<w:gridCol w:w="1700"/>'
            .'<w:gridCol w:w="2900"/>'
            .'</w:tblGrid>'
            // Title Row (spans 3 columns via gridSpan=6 -> 6-col grid: 2800 + 2100 + 2000 + 2900? Simpler: 6 grid columns)
            .'<w:tr><w:tc><w:tcPr><w:gridSpan w:val="4"/><w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/></w:tcPr>'
            .$p($data['header_title'], true, 22, 'center', 40, 40)
            .'</w:tc></w:tr>'
            // Top Meta Row 1
            .'<w:tr>'
            .'<w:tc><w:tcPr><w:gridSpan w:val="2"/><w:tcW w:w="5200" w:type="dxa"/></w:tcPr>'.$p('No. Agenda/Registrasi : '.$data['agenda_number'], false, 18).'</w:tc>'
            .'<w:tc><w:tcPr><w:gridSpan w:val="2"/><w:tcW w:w="4600" w:type="dxa"/></w:tcPr>'.$p('Tkt. Surat*           : '.$tktDisplay, false, 18).'</w:tc>'
            .'</w:tr>'
            // Top Meta Row 2
            .'<w:tr>'
            .'<w:tc><w:tcPr><w:gridSpan w:val="2"/><w:tcW w:w="5200" w:type="dxa"/></w:tcPr>'.$p('Tgl. Penerimaan       : '.$data['received_date'], false, 18).'</w:tc>'
            .'<w:tc><w:tcPr><w:gridSpan w:val="2"/><w:tcW w:w="4600" w:type="dxa"/></w:tcPr>'.$p('Tgl. Penyelesaian     : '.$data['due_date'], false, 18).'</w:tc>'
            .'</w:tr>'
            // Middle Letter Info Row
            .'<w:tr><w:tc><w:tcPr><w:gridSpan w:val="4"/><w:tcW w:w="9800" w:type="dxa"/></w:tcPr>'
            .$p('Tgl. dan No. Surat : '.$data['letter_date_and_number'], false, 18, 'left', 20, 15)
            .$p('Dari               : '.$data['sender'], false, 18, 'left', 15, 15)
            .$p('Ringkasan isi      : '.$data['subject'], false, 18, 'left', 15, 15)
            .$p('Lampiran           : '.$data['attachment'], false, 18, 'left', 15, 25)
            .'</w:tc></w:tr>'
            // 3-Column Header Row (col1: span 1 = 2700, col2: span 2 = 4200, col3: span 1 = 2900)
            .'<w:tr>'
            .'<w:tc><w:tcPr><w:tcW w:w="2700" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/></w:tcPr>'.$p('Disposisi', true, 18, 'center', 30, 30).'</w:tc>'
            .'<w:tc><w:tcPr><w:gridSpan w:val="2"/><w:tcW w:w="4200" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/></w:tcPr>'.$p('Diteruskan kepada:', true, 18, 'center', 30, 30).'</w:tc>'
            .'<w:tc><w:tcPr><w:tcW w:w="2900" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/></w:tcPr>'.$p('Catatan/Arahan', true, 18, 'center', 30, 30).'</w:tc>'
            .'</w:tr>'
            // Body Upper Row (vMerge restart on col1 & col2; Catatan/Arahan on col3)
            .'<w:tr>'
            .'<w:trPr><w:trHeight w:val="4600"/></w:trPr>'
            .'<w:tc><w:tcPr><w:tcW w:w="2700" w:type="dxa"/><w:vMerge w:val="restart"/>'.$cellBorders.'</w:tcPr>'.implode('', $actionParagraphs).'</w:tc>'
            .'<w:tc><w:tcPr><w:gridSpan w:val="2"/><w:tcW w:w="4200" w:type="dxa"/><w:vMerge w:val="restart"/>'.$cellBorders.'</w:tcPr>'.implode('', $rosterParagraphs).'</w:tc>'
            .'<w:tc><w:tcPr><w:tcW w:w="2900" w:type="dxa"/>'.$cellBorders.'</w:tcPr>'.$p($notesText, false, 18, 'left', 40, 40).'</w:tc>'
            .'</w:tr>'
            // Paraf Header Row (merged down on col1 & col2)
            .'<w:tr>'
            .'<w:tc><w:tcPr><w:tcW w:w="2700" w:type="dxa"/><w:vMerge/></w:tcPr><w:p/></w:tc>'
            .'<w:tc><w:tcPr><w:gridSpan w:val="2"/><w:tcW w:w="4200" w:type="dxa"/><w:vMerge/></w:tcPr><w:p/></w:tc>'
            .'<w:tc><w:tcPr><w:tcW w:w="2900" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/></w:tcPr>'.$p('Paraf', true, 18, 'center', 25, 25).'</w:tc>'
            .'</w:tr>'
            // Paraf Signature Box Row
            .'<w:tr>'
            .'<w:tc><w:tcPr><w:tcW w:w="2700" w:type="dxa"/><w:vMerge/></w:tcPr><w:p/></w:tc>'
            .'<w:tc><w:tcPr><w:gridSpan w:val="2"/><w:tcW w:w="4200" w:type="dxa"/><w:vMerge/></w:tcPr><w:p/></w:tc>'
            .'<w:tc><w:tcPr><w:tcW w:w="2900" w:type="dxa"/></w:tcPr>'.$p("\n\n\n\n", false, 18, 'center', 40, 40).'</w:tc>'
            .'</w:tr>'
            .'</w:tbl>'
            .'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/></w:sectPr>'
            .'</w:body></w:document>';
    }

    private function contentTypesXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            .'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            .'<Default Extension="xml" ContentType="application/xml"/>'
            .'<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
            .'<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>'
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
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>'
            .'</Relationships>';
    }

    private function settingsXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            .'<w:updateFields w:val="true"/>'
            .'</w:settings>';
    }
}
