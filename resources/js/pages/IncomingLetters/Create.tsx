import { Head, Link, useForm } from '@inertiajs/react';
import { IconSparkles } from '@/components/Icons';
import AppLayout from '@/layouts/AppLayout';

export default function IncomingLettersCreate({
    suggestedAgendaNumber,
    urgencyOptions,
    maxFileSizeMb,
    maxPdfPages,
    aiReadiness,
}: {
    suggestedAgendaNumber: string;
    urgencyOptions: string[];
    maxFileSizeMb: number;
    maxPdfPages: number;
    aiReadiness: { tesseract_ready: boolean; gemini_ready: boolean };
}) {
    const form = useForm<{
        mode: 'manual' | 'ai';
        agenda_number: string;
        letter_number: string;
        letter_date: string;
        received_date: string;
        sender: string;
        subject: string;
        urgency: string;
        file: File | null;
    }>({
        mode: 'manual',
        agenda_number: suggestedAgendaNumber,
        letter_number: '',
        letter_date: new Date().toISOString().slice(0, 10),
        received_date: new Date().toISOString().slice(0, 10),
        sender: '',
        subject: '',
        urgency: 'Biasa',
        file: null,
    });

    const isConfidential = form.data.urgency === 'Rahasia';

    function handleUrgencyChange(nextUrgency: string) {
        form.setData((prev) => ({
            ...prev,
            urgency: nextUrgency,
            mode: nextUrgency === 'Rahasia' ? 'manual' : prev.mode,
        }));
    }

    function submit(e: React.FormEvent) {
        e.preventDefault();
        form.post('/incoming-letters', {
            forceFormData: true,
        });
    }

    return (
        <AppLayout
            title="Tambah Surat Masuk"
            subtitle="Pilih input manual atau unggah dokumen untuk ekstraksi metadata AI (Draft)"
            actions={
                <Link
                    href="/incoming-letters"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                >
                    Kembali
                </Link>
            }
        >
            <Head title="Tambah Surat Masuk" />

            <form onSubmit={submit} className="mx-auto max-w-3xl space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <p className="mb-3 text-sm font-semibold text-slate-900">
                        Metode Pencatatan
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <button
                            type="button"
                            onClick={() => form.setData('mode', 'manual')}
                            className={`rounded-xl border p-4 text-left transition ${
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
                            disabled={isConfidential}
                            onClick={() => form.setData('mode', 'ai')}
                            className={`rounded-xl border p-4 text-left transition ${
                                isConfidential
                                    ? 'cursor-not-allowed border-rose-200 bg-rose-50/50 opacity-60'
                                    : form.data.mode === 'ai'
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
                            <strong>Rahasia</strong> dilarang dikirim ke Gemini
                            AI dan wajib diisi secara manual.
                        </div>
                    )}

                    {form.data.mode === 'ai' &&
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
                </div>

                <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                                Nomor Agenda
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
                                Tingkat Urgensi
                            </label>
                            <select
                                value={form.data.urgency}
                                onChange={(e) =>
                                    handleUrgencyChange(e.target.value)
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            >
                                {urgencyOptions.map((u) => (
                                    <option key={u} value={u}>
                                        {u}
                                    </option>
                                ))}
                            </select>
                            {form.errors.urgency && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {form.errors.urgency}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center">
                        <p className="text-sm font-semibold text-slate-800">
                            Lampiran Dokumen{' '}
                            {form.data.mode === 'ai'
                                ? '(Wajib untuk AI)'
                                : '(Opsional)'}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                            Format: PDF, JPG, JPEG, PNG · Maks {maxFileSizeMb}{' '}
                            MB · Maks {maxPdfPages} halaman PDF
                        </p>
                        <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            required={form.data.mode === 'ai'}
                            onChange={(e) =>
                                form.setData(
                                    'file',
                                    e.target.files?.[0] ?? null,
                                )
                            }
                            className="mt-3 text-xs text-slate-700"
                        />
                        {form.errors.file && (
                            <p className="mt-2 text-xs text-rose-600">
                                {form.errors.file}
                            </p>
                        )}
                    </div>

                    {form.data.mode === 'manual' && (
                        <>
                            <div className="grid gap-4 sm:grid-cols-3">
                                <div className="sm:col-span-1">
                                    <label className="mb-1 block text-xs font-medium text-slate-700">
                                        Nomor Surat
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
                                        Tanggal Surat
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={form.data.letter_date}
                                        onChange={(e) =>
                                            form.setData(
                                                'letter_date',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-slate-700">
                                        Tanggal Terima
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={form.data.received_date}
                                        onChange={(e) =>
                                            form.setData(
                                                'received_date',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    Asal / Pengirim Surat
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={form.data.sender}
                                    onChange={(e) =>
                                        form.setData('sender', e.target.value)
                                    }
                                    placeholder="Contoh: Kementerian PPN / Bappenas"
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
                                    Perihal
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
                            className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-800 disabled:opacity-60"
                        >
                            {form.processing
                                ? 'Memproses...'
                                : form.data.mode === 'ai'
                                  ? 'Unggah & Proses dengan AI'
                                  : 'Simpan Surat Masuk'}
                        </button>
                    </div>
                </div>
            </form>
        </AppLayout>
    );
}
