import { Head, useForm } from '@inertiajs/react';
import { UnsavedGuard } from '@/lib/confirm';
import { SelectMenu } from '@/components/SelectMenu';
import { ConfirmForm } from '@/components/ConfirmForm';
import { useEffect, useState } from 'react';
import { IconSparkles } from '@/components/Icons';
import { OcrExtractor, type OcrFieldKey } from '@/components/OcrExtractor';
import { SenderCombobox, type SenderOption } from '@/components/SenderCombobox';
import { DateField } from '@/components/DateField';
import { findClosestSender } from '@/lib/senderMatch';
import AppLayout from '@/layouts/AppLayout';

function useObjectUrl(file: File | null): string | null {
    const [url, setUrl] = useState<string | null>(null);

    useEffect(() => {
        if (!file || !file.type.startsWith('image/')) {
            setUrl(null);

            return;
        }

        const objectUrl = URL.createObjectURL(file);
        setUrl(objectUrl);

        return () => URL.revokeObjectURL(objectUrl);
    }, [file]);

    return url;
}

export default function IncomingLettersCreate({
    suggestedAgendaNumber,
    urgencyOptions,
    maxFileSizeMb,
    maxPdfPages,
    aiReadiness,
    senders,
}: {
    suggestedAgendaNumber: string;
    urgencyOptions: string[];
    maxFileSizeMb: number;
    maxPdfPages: number;
    aiReadiness: { tesseract_ready: boolean; gemini_ready: boolean };
    senders: SenderOption[];
}) {
    const form = useForm<{
        mode: 'manual' | 'ocr' | 'ai';
        agenda_number: string;
        letter_number: string;
        letter_date: string;
        received_date: string;
        sender: string;
        sender_code: string;
        subject: string;
        urgency: string;
        file: File | null;
    }>({
        mode: 'manual',
        agenda_number: suggestedAgendaNumber,
        letter_number: '',
        letter_date: '',
        received_date: '',
        sender: '',
        sender_code: '',
        subject: '',
        urgency: 'Biasa',
        file: null,
    });

    const isConfidential =
        form.data.urgency === 'Rahasia' ||
        form.data.urgency === 'Sangat Rahasia';
    const isAi = form.data.mode === 'ai';
    const isOcr = form.data.mode === 'ocr';
    const filePreview = useObjectUrl(form.data.file);

    function handleUrgencyChange(nextUrgency: string) {
        form.setData((prev) => ({
            ...prev,
            urgency: nextUrgency,
            mode:
                nextUrgency === 'Rahasia' || nextUrgency === 'Sangat Rahasia'
                    ? prev.mode === 'ai'
                        ? 'manual'
                        : prev.mode
                    : prev.mode,
        }));
    }

    function applySender(value: string) {
        const closest = findClosestSender(senders, value);

        if (closest) {
            form.setData('sender', closest.name);
            form.setData('sender_code', closest.code);

            return;
        }

        form.setData('sender', value);
        form.setData('sender_code', '');
    }

    function applyOcr(field: OcrFieldKey, value: string) {
        if (field === 'letter_date') {
            form.setData('letter_date', value);

            return;
        }

        if (field === 'sender') {
            applySender(value);

            return;
        }

        if (field === 'urgency') {
            handleUrgencyChange(value);

            return;
        }

        form.setData(field, value);
    }

    function applyOcrAuto(values: Partial<Record<OcrFieldKey, string>>) {
        if (values.urgency) {
            handleUrgencyChange(values.urgency);
        }

        if (values.letter_number) {
            form.setData('letter_number', values.letter_number);
        }

        if (values.letter_date) {
            form.setData('letter_date', values.letter_date);
        }

        if (values.subject) {
            form.setData('subject', values.subject);
        }

        if (values.sender) {
            applySender(values.sender);
        }
    }

    function submit(e: React.FormEvent) {
        e.preventDefault();
        // Nomor saran tidak diubah: kirim kosong agar server menomori saat
        // menyimpan (aman bila dua orang menyimpan bersamaan).
        form.transform((data) => ({
            ...data,
            agenda_number:
                data.agenda_number === suggestedAgendaNumber
                    ? ''
                    : data.agenda_number,
        }));
        form.post('/incoming-letters', {
            forceFormData: true,
        });
    }

    return (
        <AppLayout
            title="Tambah Surat Masuk"
            subtitle="Input manual, ekstraksi OCR lokal, atau pemrosesan dokumen AI (Draft)"
            backHref="/incoming-letters"
        >
            <Head title="Tambah Surat Masuk" />
            <UnsavedGuard dirty={form.isDirty} />

            <ConfirmForm
                onConfirm={submit}
                className="mx-auto max-w-5xl space-y-6"
            >
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                    <p className="mb-3 text-sm font-semibold text-slate-900">
                        Metode Pencatatan
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                        <button
                            type="button"
                            onClick={() => form.setData('mode', 'manual')}
                            className={`min-h-11 rounded-xl border p-4 text-left transition ${
                                form.data.mode === 'manual'
                                    ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                                    : 'border-slate-200 hover:bg-slate-50'
                            }`}
                        >
                            <p className="font-semibold text-slate-900">
                                Input Manual
                            </p>
                            <p className="mt-1 text-xs text-slate-600">
                                Isi seluruh metadata surat secara langsung dan
                                simpan sebagai final.
                            </p>
                        </button>

                        <button
                            type="button"
                            onClick={() => form.setData('mode', 'ocr')}
                            className={`rounded-xl border p-4 text-left transition ${
                                isOcr
                                    ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                                    : 'border-slate-200 hover:bg-slate-50'
                            }`}
                        >
                            <p className="font-semibold text-slate-900">
                                OCR (Lokal)
                            </p>
                            <p className="mt-1 text-xs text-slate-600">
                                Baca teks dari gambar/scan dengan Tesseract
                                tanpa AI, lalu isi otomatis lewat regex.
                            </p>
                        </button>

                        <button
                            type="button"
                            disabled={isConfidential}
                            onClick={() => form.setData('mode', 'ai')}
                            className={`rounded-xl border p-4 text-left transition ${
                                isConfidential
                                    ? 'cursor-not-allowed border-rose-200 bg-rose-50/50 opacity-60'
                                    : isAi
                                      ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                                      : 'border-slate-200 hover:bg-slate-50'
                            }`}
                        >
                            <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                                <IconSparkles className="h-4 w-4 text-blue-700" />
                                <span>AI Document Processing</span>
                            </div>
                            <p className="mt-1 text-xs text-slate-600">
                                Unggah PDF/foto untuk OCR lokal + ekstraksi
                                Gemini menjadi draft untuk diverifikasi.
                            </p>
                        </button>
                    </div>

                    {isConfidential && (
                        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                            Dokumen dengan tingkat urgensi{' '}
                            <strong>Rahasia / Sangat Rahasia</strong> dilarang
                            dikirim ke Gemini AI. Gunakan{' '}
                            <strong>Input Manual</strong> atau{' '}
                            <strong>OCR Lokal</strong> (keduanya tanpa AI).
                        </div>
                    )}

                    {isAi &&
                        (!aiReadiness.tesseract_ready ||
                            !aiReadiness.gemini_ready) && (
                            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                                <p className="font-semibold">
                                    Prasyarat Scan AI belum lengkap di server:
                                </p>
                                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                                    {!aiReadiness.tesseract_ready && (
                                        <li>
                                            <strong>Tesseract OCR</strong> belum
                                            terdeteksi (diperlukan untuk scan
                                            foto JPG/PNG dan PDF scan). PDF
                                            berbasis teks tetap dapat dibaca.
                                        </li>
                                    )}
                                    {!aiReadiness.gemini_ready && (
                                        <li>
                                            <strong>GEMINI_API_KEY</strong>{' '}
                                            belum diisi pada file{' '}
                                            <code>.env</code>.
                                        </li>
                                    )}
                                </ul>
                            </div>
                        )}

                    {isOcr && !aiReadiness.tesseract_ready && (
                        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                            <strong>Tesseract OCR</strong> belum terdeteksi di
                            server. Mode OCR lokal memerlukannya: pasang
                            Tesseract (dan language pack Indonesia), lalu muat
                            ulang halaman.
                        </div>
                    )}
                </div>

                {isOcr && (
                    <OcrExtractor
                        onApply={applyOcr}
                        onAutoFill={applyOcrAuto}
                        onFile={(file) => form.setData('file', file)}
                    />
                )}

                <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                                Nomor Agenda{' '}
                                <span className="font-normal text-slate-400">
                                    (Opsional)
                                </span>
                            </label>
                            <input
                                type="text"
                                value={form.data.agenda_number}
                                onChange={(e) =>
                                    form.setData(
                                        'agenda_number',
                                        e.target.value,
                                    )
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
                            />
                            {form.errors.agenda_number && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {form.errors.agenda_number}
                                </p>
                            )}
                        </div>
                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                                Tingkat Urgensi{' '}
                                <span className="text-rose-500">*</span>
                            </label>
                            <SelectMenu
                                value={form.data.urgency}
                                onChange={handleUrgencyChange}
                                className="w-full"
                                options={urgencyOptions.map((u) => ({
                                    value: u,
                                    label: u,
                                }))}
                            />
                            {form.errors.urgency && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {form.errors.urgency}
                                </p>
                            )}
                        </div>
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                            Tanggal Terima{' '}
                            <span className="text-rose-500">*</span>
                        </label>
                        <DateField
                            required
                            value={form.data.received_date}
                            onChange={(iso) =>
                                form.setData('received_date', iso)
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                        <p className="mt-1 text-xs text-slate-500">
                            Diisi manual (tanggal surat diterima di instansi),
                            bukan diambil dari isi surat.
                        </p>
                        {form.errors.received_date && (
                            <p className="mt-1 text-xs text-rose-600">
                                {form.errors.received_date}
                            </p>
                        )}
                    </div>

                    {!isOcr && (
                        <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center">
                            <p className="text-sm font-semibold text-slate-800">
                                Lampiran Dokumen{' '}
                                {isAi ? '(Wajib untuk AI)' : '(Opsional)'}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                                Format: PDF, JPG, JPEG, PNG · Maks{' '}
                                {maxFileSizeMb} MB · Maks {maxPdfPages} halaman
                                PDF
                            </p>

                            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                                <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:min-h-10">
                                    Pilih File
                                    <input
                                        type="file"
                                        accept=".pdf,.jpg,.jpeg,.png"
                                        className="hidden"
                                        onChange={(e) =>
                                            form.setData(
                                                'file',
                                                e.target.files?.[0] ?? null,
                                            )
                                        }
                                    />
                                </label>
                                <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 sm:min-h-10">
                                    Ambil dari Kamera
                                    <input
                                        type="file"
                                        accept="image/*"
                                        capture="environment"
                                        className="hidden"
                                        onChange={(e) =>
                                            form.setData(
                                                'file',
                                                e.target.files?.[0] ?? null,
                                            )
                                        }
                                    />
                                </label>
                                {form.data.file && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            form.setData('file', null)
                                        }
                                        className="min-h-11 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 sm:min-h-10"
                                    >
                                        Hapus
                                    </button>
                                )}
                            </div>

                            {form.data.file ? (
                                <div className="mt-3">
                                    <p className="text-xs font-medium text-slate-700">
                                        {form.data.file.name} ·{' '}
                                        {Math.max(
                                            1,
                                            Math.round(
                                                form.data.file.size / 1024,
                                            ),
                                        )}{' '}
                                        KB
                                    </p>
                                    {filePreview && (
                                        <img
                                            src={filePreview}
                                            alt="Pratinjau lampiran"
                                            className="mx-auto mt-2 max-h-48 rounded-lg border border-slate-200 object-contain"
                                        />
                                    )}
                                </div>
                            ) : (
                                <p className="mt-3 text-xs text-slate-400">
                                    Belum ada berkas dipilih.
                                </p>
                            )}

                            {form.errors.file && (
                                <p className="mt-2 text-xs text-rose-600">
                                    {form.errors.file}
                                </p>
                            )}
                        </div>
                    )}

                    {isOcr && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                            Lampiran:{' '}
                            <strong>
                                {form.data.file?.name ?? 'belum ada'}
                            </strong>
                            . Gambar 1 pada OCR otomatis dipakai sebagai
                            lampiran surat.
                        </div>
                    )}

                    {isAi && (
                        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
                            <p className="font-semibold">
                                Setelah berkas diunggah, sistem akan mengekstrak
                                otomatis:
                            </p>
                            <ul className="mt-1 list-disc space-y-0.5 pl-4">
                                <li>
                                    <strong>Tanggal &amp; Nomor Surat</strong>
                                </li>
                                <li>
                                    <strong>Asal / Pengirim Surat</strong>
                                </li>
                                <li>
                                    <strong>Perihal</strong>
                                </li>
                            </ul>
                            <p className="mt-1.5">
                                <strong>Lampiran</strong> = berkas yang kamu
                                unggah. Hasilnya masuk sebagai <em>draft</em>{' '}
                                untuk kamu periksa &amp; verifikasi sebelum
                                menjadi final.
                            </p>
                        </div>
                    )}

                    {form.data.mode !== 'ai' && (
                        <>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-slate-700">
                                        Nomor Surat{' '}
                                        <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={form.data.letter_number}
                                        onChange={(e) =>
                                            form.setData(
                                                'letter_number',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                    />
                                    {form.errors.letter_number && (
                                        <p className="mt-1 text-xs text-rose-600">
                                            {form.errors.letter_number}
                                        </p>
                                    )}
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-slate-700">
                                        Tanggal Surat{' '}
                                        <span className="text-rose-500">*</span>
                                    </label>
                                    <DateField
                                        required
                                        value={form.data.letter_date}
                                        onChange={(iso) =>
                                            form.setData('letter_date', iso)
                                        }
                                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    Asal / Pengirim Surat{' '}
                                    <span className="text-rose-500">*</span>
                                </label>
                                <SenderCombobox
                                    senders={senders}
                                    value={form.data.sender}
                                    code={form.data.sender_code}
                                    onChange={(name, code) => {
                                        form.setData('sender', name);
                                        form.setData('sender_code', code);
                                    }}
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                                {form.errors.sender && (
                                    <p className="mt-1 text-xs text-rose-600">
                                        {form.errors.sender}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    Perihal{' '}
                                    <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={form.data.subject}
                                    onChange={(e) =>
                                        form.setData('subject', e.target.value)
                                    }
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                                {form.errors.subject && (
                                    <p className="mt-1 text-xs text-rose-600">
                                        {form.errors.subject}
                                    </p>
                                )}
                            </div>
                        </>
                    )}

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="submit"
                            disabled={form.processing}
                            className="min-h-11 w-full rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-800 disabled:opacity-60 sm:w-auto"
                        >
                            {form.processing
                                ? 'Memproses...'
                                : isAi
                                  ? 'Unggah & Proses dengan AI'
                                  : isOcr
                                    ? 'Simpan Surat Masuk (OCR)'
                                    : 'Simpan Surat Masuk'}
                        </button>
                    </div>
                </div>
            </ConfirmForm>
        </AppLayout>
    );
}
