import { Head, useForm, useHttp } from '@inertiajs/react';
import { UnsavedGuard } from '@/lib/confirm';
import { SelectMenu } from '@/components/SelectMenu';
import { ConfirmForm } from '@/components/ConfirmForm';
import { useEffect, useState } from 'react';
import { DateField } from '@/components/DateField';
import AppLayout from '@/layouts/AppLayout';
import type { Classification, LetterLevel, ManuscriptType } from '@/types';
import { notifyHttpError } from '@/lib/httpError';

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
        letter_date: '',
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
        void previewHttp
            .post('/api/outgoing-letters/preview-number', {
                onSuccess: (response: unknown) => {
                    const res = response as {
                        data?: { letter_number?: string };
                    };
                    if (res.data?.letter_number) {
                        setPreviewNumber(res.data.letter_number);
                    }
                },
            })
            .catch(notifyHttpError);
    }

    function submit(e: React.FormEvent) {
        e.preventDefault();
        form.post('/outgoing-letters', { forceFormData: true });
    }

    return (
        <AppLayout
            title="Buat Surat Keluar & Ambil Nomor"
            subtitle="Nomor surat digenerate otomatis dan dikunci secara atomik saat disimpan"
            backHref="/outgoing-letters"
        >
            <Head title="Buat Surat Keluar" />
            <UnsavedGuard dirty={form.isDirty} />

            <ConfirmForm
                onConfirm={submit}
                className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
            >
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                        <div className="min-w-0">
                            <p className="text-xs font-semibold text-blue-900">
                                Pratinjau Nomor Surat Berikutnya
                            </p>
                            <p className="mt-1 font-mono text-base font-bold break-all text-blue-800">
                                {previewNumber ||
                                    'Klik "Pratinjau Nomor" untuk melihat format nomor'}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={fetchPreview}
                            disabled={previewHttp.processing}
                            className="min-h-11 w-full shrink-0 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 sm:min-h-10 sm:w-auto"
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
                            Jenis Naskah{' '}
                            <span className="text-rose-500">*</span>
                        </label>
                        <SelectMenu
                            value={String(form.data.manuscript_type_id ?? '')}
                            onChange={(value) =>
                                form.setData('manuscript_type_id', value)
                            }
                            placeholder="Pilih jenis naskah"
                            className="w-full"
                            options={manuscriptTypes.map((m) => ({
                                value: String(m.id),
                                label: `${m.code} - ${m.name}`,
                            }))}
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                            Tingkatan Surat{' '}
                            <span className="text-rose-500">*</span>
                        </label>
                        <SelectMenu
                            value={String(form.data.letter_level_id ?? '')}
                            onChange={(value) =>
                                form.setData('letter_level_id', value)
                            }
                            placeholder="Pilih tingkatan surat"
                            className="w-full"
                            options={letterLevels.map((l) => ({
                                value: String(l.id),
                                label: `${l.code} - ${l.name}`,
                            }))}
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                            Tanggal Surat{' '}
                            <span className="text-rose-500">*</span>
                        </label>
                        <DateField
                            required
                            value={form.data.letter_date}
                            onChange={(iso) => form.setData('letter_date', iso)}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                    </div>
                </div>

                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                        Klasifikasi Kegiatan / Arsip{' '}
                        <span className="text-rose-500">*</span>
                    </label>
                    <SelectMenu
                        value={String(form.data.classification_id ?? '')}
                        onChange={(value) =>
                            form.setData('classification_id', value)
                        }
                        placeholder="Pilih klasifikasi"
                        className="w-full"
                        options={classifications.map((c) => ({
                            value: String(c.id),
                            label: `${c.code} - ${c.name}`,
                        }))}
                    />
                </div>

                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                        Tujuan Surat <span className="text-rose-500">*</span>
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
                        Perihal <span className="text-rose-500">*</span>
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
                        Catatan Tambahan{' '}
                        <span className="font-normal text-slate-400">
                            (Opsional)
                        </span>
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
                        className="w-full max-w-full text-xs text-slate-700"
                    />
                </div>

                <div className="flex justify-end pt-2">
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="min-h-11 w-full rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 sm:w-auto"
                    >
                        {form.processing
                            ? 'Mengunci Nomor & Menyimpan...'
                            : 'Simpan & Generate Nomor Surat'}
                    </button>
                </div>
            </ConfirmForm>
        </AppLayout>
    );
}
