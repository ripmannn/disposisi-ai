import { Head, Link, useForm, useHttp } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import AppLayout from '@/layouts/AppLayout';
import type { Classification, LetterLevel, ManuscriptType } from '@/types';

export default function OutgoingLettersCreate({
    classifications,
    manuscriptTypes,
    letterLevels,
}: {
    classifications: Classification[];
    manuscriptTypes: ManuscriptType[];
    letterLevels: LetterLevel[];
}) {
    const [previewNumber, setPreviewNumber] = useState<string>('');

    const form = useForm<{
        manuscript_type_id: string | number;
        letter_level_id: string | number;
        classification_id: string | number;
        letter_date: string;
        recipient: string;
        subject: string;
        notes: string;
        file: File | null;
    }>({
        manuscript_type_id: manuscriptTypes[0]?.id ?? '',
        letter_level_id: letterLevels[0]?.id ?? '',
        classification_id: classifications[0]?.id ?? '',
        letter_date: new Date().toISOString().slice(0, 10),
        recipient: '',
        subject: '',
        notes: '',
        file: null,
    });

    const previewHttp = useHttp({
        manuscript_type_id: form.data.manuscript_type_id,
        letter_level_id: form.data.letter_level_id,
        classification_id: form.data.classification_id,
        letter_date: form.data.letter_date,
    });

    useEffect(() => {
        if (
            !form.data.manuscript_type_id ||
            !form.data.letter_level_id ||
            !form.data.classification_id ||
            !form.data.letter_date
        ) {
            return;
        }

        previewHttp.setData({
            manuscript_type_id: form.data.manuscript_type_id,
            letter_level_id: form.data.letter_level_id,
            classification_id: form.data.classification_id,
            letter_date: form.data.letter_date,
        });
    }, [
        form.data.manuscript_type_id,
        form.data.letter_level_id,
        form.data.classification_id,
        form.data.letter_date,
    ]);

    function fetchPreview() {
        void previewHttp.post('/api/outgoing-letters/preview-number', {
            onSuccess: (response: unknown) => {
                const res = response as { data?: { letter_number?: string } };
                if (res.data?.letter_number) {
                    setPreviewNumber(res.data.letter_number);
                }
            },
        });
    }

    function submit(e: React.FormEvent) {
        e.preventDefault();
        form.post('/outgoing-letters', { forceFormData: true });
    }

    return (
        <AppLayout
            title="Buat Surat Keluar & Ambil Nomor"
            subtitle="Nomor surat digenerate otomatis dan dikunci secara atomik saat disimpan"
            actions={
                <Link
                    href="/outgoing-letters"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                >
                    Kembali
                </Link>
            }
        >
            <Head title="Buat Surat Keluar" />

            <form
                onSubmit={submit}
                className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <p className="text-xs font-semibold text-blue-900">
                                Pratinjau Nomor Surat Berikutnya
                            </p>
                            <p className="mt-1 font-mono text-base font-bold text-blue-800">
                                {previewNumber ||
                                    'Klik "Pratinjau Nomor" untuk melihat format nomor'}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={fetchPreview}
                            disabled={previewHttp.processing}
                            className="rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                            {previewHttp.processing
                                ? 'Memuat...'
                                : 'Pratinjau Nomor'}
                        </button>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                            Jenis Naskah
                        </label>
                        <select
                            required
                            value={form.data.manuscript_type_id}
                            onChange={(e) =>
                                form.setData(
                                    'manuscript_type_id',
                                    e.target.value,
                                )
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        >
                            {manuscriptTypes.map((m) => (
                                <option key={m.id} value={m.id}>
                                    {m.code} - {m.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                            Tingkatan Surat
                        </label>
                        <select
                            required
                            value={form.data.letter_level_id}
                            onChange={(e) =>
                                form.setData('letter_level_id', e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        >
                            {letterLevels.map((l) => (
                                <option key={l.id} value={l.id}>
                                    {l.code} - {l.name}
                                </option>
                            ))}
                        </select>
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
                                form.setData('letter_date', e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                    </div>
                </div>

                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                        Klasifikasi Kegiatan / Arsip
                    </label>
                    <select
                        required
                        value={form.data.classification_id}
                        onChange={(e) =>
                            form.setData('classification_id', e.target.value)
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    >
                        {classifications.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.code} - {c.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                        Tujuan Surat
                    </label>
                    <input
                        type="text"
                        required
                        value={form.data.recipient}
                        onChange={(e) =>
                            form.setData('recipient', e.target.value)
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    {form.errors.recipient && (
                        <p className="mt-1 text-xs text-rose-600">
                            {form.errors.recipient}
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

                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                        Catatan Tambahan
                    </label>
                    <textarea
                        rows={2}
                        value={form.data.notes}
                        onChange={(e) => form.setData('notes', e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                        Unggah File Surat (Opsional)
                    </label>
                    <input
                        type="file"
                        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                        onChange={(e) =>
                            form.setData('file', e.target.files?.[0] ?? null)
                        }
                        className="text-xs text-slate-700"
                    />
                </div>

                <div className="flex justify-end pt-2">
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                    >
                        {form.processing
                            ? 'Mengunci Nomor & Menyimpan...'
                            : 'Simpan & Generate Nomor Surat'}
                    </button>
                </div>
            </form>
        </AppLayout>
    );
}
