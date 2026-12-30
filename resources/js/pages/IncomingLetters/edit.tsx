import {
    Head,
    Link,
    router,
    useForm,
    useHttp,
    usePage,
    usePoll,
} from '@inertiajs/react';
import { UnsavedGuard } from '@/lib/confirm';
import { SelectMenu } from '@/components/SelectMenu';
import { ConfirmForm } from '@/components/ConfirmForm';
import { ConfirmModal } from '@/components/ConfirmModal';
import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
    ExtractionStatusBadge,
    LetterStatusBadge,
} from '@/components/StatusBadge';
import { DateField } from '@/components/DateField';
import { SenderCombobox, type SenderOption } from '@/components/SenderCombobox';
import AppLayout from '@/layouts/AppLayout';
import type { ExtractedField, IncomingLetter, SharedPageProps } from '@/types';
import { notifyHttpError } from '@/lib/httpError';

function ConfidenceBadge({ field }: { field?: ExtractedField }) {
    if (!field) {
        return null;
    }
    const pct = Math.round(field.confidence * 100);
    const tone =
        pct >= 80
            ? 'text-emerald-700 bg-emerald-50'
            : pct >= 55
              ? 'text-amber-700 bg-amber-50'
              : 'text-rose-700 bg-rose-50';
    return (
        <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${tone}`}
        >
            AI {pct}%
        </span>
    );
}

export default function IncomingLettersEdit({
    letter,
    urgencyOptions,
    aiReadiness,
    senders,
}: {
    letter: IncomingLetter;
    urgencyOptions: string[];
    aiReadiness?: { tesseract_ready: boolean; gemini_ready: boolean };
    senders: SenderOption[];
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canVerify =
        auth.permissions.includes('incoming_letters.verify') &&
        letter.status === 'draft';
    const isProcessingAi =
        letter.extraction_status === 'pending' ||
        letter.extraction_status === 'processing';
    const isConfidential =
        letter.urgency === 'Rahasia' || letter.urgency === 'Sangat Rahasia';
    const [extractNotice, setExtractNotice] = useState<string | null>(null);
    const [confirmVerify, setConfirmVerify] = useState(false);

    usePoll(2500, { only: ['letter'] }, { autoStart: isProcessingAi });

    const form = useForm({
        agenda_number: letter.agenda_number ?? '',
        letter_number: letter.letter_number ?? '',
        letter_date: letter.letter_date ?? '',
        received_date: letter.received_date ?? '',
        sender: letter.sender ?? '',
        sender_code: letter.sender_code ?? '',
        subject: letter.subject ?? '',
        urgency: letter.urgency,
    });

    useEffect(() => {
        if (letter.extraction_status === 'success') {
            form.setData((prev) => ({
                ...prev,
                letter_number: letter.letter_number ?? prev.letter_number,
                letter_date: letter.letter_date ?? prev.letter_date,
                sender: letter.sender ?? prev.sender,
                subject: letter.subject ?? prev.subject,
            }));
        }
    }, [
        letter.extraction_status,
        letter.letter_number,
        letter.letter_date,
        letter.sender,
        letter.subject,
    ]);

    const extractHttp = useHttp({ sync: true });

    function saveDraft(e: React.FormEvent) {
        e.preventDefault();
        form.put(`/incoming-letters/${letter.id}`);
    }

    function verifyAndSave() {
        setConfirmVerify(true);
    }

    function runVerify() {
        setConfirmVerify(false);
        form.post(`/incoming-letters/${letter.id}/verify`);
    }

    function triggerReExtract() {
        setExtractNotice(null);
        void extractHttp
            .post(`/api/incoming-letters/${letter.id}/ai-extract`, {
                onSuccess: () => {
                    setExtractNotice(null);
                    router.reload({ only: ['letter'] });
                },
                onError: () => {
                    setExtractNotice(
                        'Ekstraksi AI gagal dijalankan. Periksa detail kesalahan di bawah.',
                    );
                    router.reload({ only: ['letter'] });
                },
            })
            .catch(notifyHttpError);
    }

    return (
        <AppLayout
            title={
                letter.status === 'draft'
                    ? `Review Draft: ${letter.agenda_number}`
                    : `Ubah Surat: ${letter.agenda_number}`
            }
            subtitle="Periksa hasil ekstraksi AI dan pastikan metadata akurat sebelum verifikasi final"
            backHref={`/incoming-letters/${letter.id}`}
            actions={
                <div className="flex flex-wrap items-center gap-2">
                    <LetterStatusBadge status={letter.status} />
                    <ExtractionStatusBadge status={letter.extraction_status} />
                    <Link
                        href={`/incoming-letters/${letter.id}`}
                        className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        Detail
                    </Link>
                </div>
            }
        >
            <Head title="Review & Edit Surat Masuk" />
            <UnsavedGuard dirty={form.isDirty} />

            {isProcessingAi && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
                    <div className="flex items-center gap-3">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-blue-600" />
                        <span>
                            Sedang menjalankan OCR lokal &amp; ekstraksi Gemini
                            AI. Halaman akan diperbarui otomatis...
                        </span>
                    </div>
                    {letter.file_path && !isConfidential && (
                        <button
                            type="button"
                            disabled={extractHttp.processing}
                            onClick={triggerReExtract}
                            className="min-h-11 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 sm:min-h-9"
                        >
                            {extractHttp.processing
                                ? 'Memproses...'
                                : 'Proses Langsung Sekarang'}
                        </button>
                    )}
                </div>
            )}

            {extractNotice && (
                <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                    {extractNotice}
                </div>
            )}

            {letter.extraction_status === 'failed' && (
                <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                    <p>
                        {letter.extraction_error ??
                            'Ekstraksi gagal, isi manual.'}
                    </p>
                    {aiReadiness &&
                        (!aiReadiness.tesseract_ready ||
                            !aiReadiness.gemini_ready) && (
                            <p className="mt-1 text-xs font-normal text-rose-700">
                                Status server:{' '}
                                {!aiReadiness.tesseract_ready
                                    ? 'Tesseract OCR belum terdeteksi. '
                                    : ''}
                                {!aiReadiness.gemini_ready
                                    ? 'GEMINI_API_KEY di .env belum diisi.'
                                    : ''}
                            </p>
                        )}
                </div>
            )}

            {isConfidential && (
                <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                    Dokumen Rahasia tidak dikirim ke Gemini AI. Silakan lengkapi
                    data secara manual.
                </div>
            )}

            <div className="grid gap-6 lg:grid-cols-2">
                <ConfirmForm
                    onConfirm={saveDraft}
                    className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
                >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-base font-semibold text-slate-900">
                            Metadata Surat Masuk
                        </h2>
                        {letter.file_path && !isConfidential && (
                            <button
                                type="button"
                                disabled={
                                    extractHttp.processing || isProcessingAi
                                }
                                onClick={triggerReExtract}
                                className="min-h-10 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50 sm:min-h-9"
                            >
                                Ekstraksi Ulang AI
                            </button>
                        )}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                                Nomor Agenda{' '}
                                <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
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
                                Urgensi <span className="text-rose-500">*</span>
                            </label>
                            <SelectMenu
                                value={form.data.urgency}
                                onChange={(value) =>
                                    form.setData(
                                        'urgency',
                                        value as IncomingLetter['urgency'],
                                    )
                                }
                                className="w-full"
                                options={urgencyOptions.map((u) => ({
                                    value: u,
                                    label: u,
                                }))}
                            />
                        </div>
                    </div>

                    <div>
                        <div className="mb-1 flex items-center justify-between">
                            <label className="text-xs font-medium text-slate-700">
                                Nomor Surat
                            </label>
                            <ConfidenceBadge
                                field={letter.extracted_metadata?.letter_number}
                            />
                        </div>
                        <input
                            type="text"
                            value={form.data.letter_number}
                            onChange={(e) =>
                                form.setData('letter_number', e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                        {form.errors.letter_number && (
                            <p className="mt-1 text-xs text-rose-600">
                                {form.errors.letter_number}
                            </p>
                        )}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <div className="mb-1 flex items-center justify-between">
                                <label className="text-xs font-medium text-slate-700">
                                    Tanggal Surat
                                </label>
                                <ConfidenceBadge
                                    field={
                                        letter.extracted_metadata?.letter_date
                                    }
                                />
                            </div>
                            <DateField
                                value={form.data.letter_date}
                                onChange={(iso) =>
                                    form.setData('letter_date', iso)
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                            {form.errors.letter_date && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {form.errors.letter_date}
                                </p>
                            )}
                        </div>
                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                                Tanggal Terima
                            </label>
                            <DateField
                                value={form.data.received_date}
                                onChange={(iso) =>
                                    form.setData('received_date', iso)
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                            {form.errors.received_date && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {form.errors.received_date}
                                </p>
                            )}
                        </div>
                    </div>

                    <div>
                        <div className="mb-1 flex items-center justify-between">
                            <label className="text-xs font-medium text-slate-700">
                                Asal / Pengirim Surat
                            </label>
                            <ConfidenceBadge
                                field={letter.extracted_metadata?.sender}
                            />
                        </div>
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
                        <div className="mb-1 flex items-center justify-between">
                            <label className="text-xs font-medium text-slate-700">
                                Perihal
                            </label>
                            <ConfidenceBadge
                                field={letter.extracted_metadata?.subject}
                            />
                        </div>
                        <textarea
                            rows={3}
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

                    <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:flex-wrap sm:justify-end">
                        <button
                            type="submit"
                            disabled={form.processing}
                            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:min-h-10 sm:w-auto"
                        >
                            Simpan Perubahan
                        </button>
                        {canVerify && (
                            <button
                                type="button"
                                disabled={form.processing}
                                onClick={verifyAndSave}
                                className="min-h-11 w-full rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 sm:min-h-10 sm:w-auto"
                            >
                                Verifikasi & Simpan Final
                            </button>
                        )}
                    </div>
                </ConfirmForm>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <h3 className="mb-3 text-sm font-semibold break-words text-slate-900">
                        Pratinjau Dokumen (
                        {letter.file_name ?? 'Tidak ada lampiran'})
                    </h3>
                    {letter.file_path ? (
                        letter.file_mime === 'application/pdf' ? (
                            <iframe
                                src={`/incoming-letters/${letter.id}/preview`}
                                title="Pratinjau PDF Surat Masuk"
                                className="h-[60dvh] min-h-[300px] w-full rounded-xl border border-slate-200 sm:h-[540px]"
                            />
                        ) : (
                            <img
                                src={`/incoming-letters/${letter.id}/preview`}
                                alt={letter.file_name ?? 'Lampiran'}
                                className="max-h-[60dvh] w-full rounded-xl border border-slate-200 object-contain sm:max-h-[540px]"
                            />
                        )
                    ) : (
                        <div className="flex h-64 items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-500">
                            Tidak ada file lampiran.
                        </div>
                    )}
                </div>
            </div>

            <ConfirmModal
                open={confirmVerify}
                tone="primary"
                title="Verifikasi Surat Masuk"
                description="Verifikasi & simpan surat ini menjadi final? Surat final dapat didisposisi."
                confirmLabel="Ya, Verifikasi"
                processingLabel="Memverifikasi..."
                processing={form.processing}
                icon={<Check className="h-5 w-5" />}
                onConfirm={runVerify}
                onClose={() => setConfirmVerify(false)}
            />
        </AppLayout>
    );
}
