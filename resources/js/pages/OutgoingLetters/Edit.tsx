import { Head, Link, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/AppLayout';
import type { OutgoingLetter } from '@/types';

export default function OutgoingLettersEdit({
    letter,
}: {
    letter: OutgoingLetter;
}) {
    const form = useForm<{
        letter_number: string;
        letter_date: string;
        recipient: string;
        subject: string;
        notes: string;
        file: File | null;
    }>({
        letter_number: letter.letter_number,
        letter_date: letter.letter_date,
        recipient: letter.recipient,
        subject: letter.subject,
        notes: letter.notes ?? '',
        file: null,
    });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        form.put(`/outgoing-letters/${letter.id}`, { forceFormData: true });
    }

    return (
        <AppLayout
            title={`Ubah Surat Keluar: ${letter.letter_number}`}
            actions={
                <Link
                    href={`/outgoing-letters/${letter.id}`}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                >
                    Kembali
                </Link>
            }
        >
            <Head title="Ubah Surat Keluar" />

            <form
                onSubmit={submit}
                className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                            Nomor Surat
                        </label>
                        <input
                            type="text"
                            required
                            value={form.data.letter_number}
                            onChange={(e) =>
                                form.setData('letter_number', e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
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
                                form.setData('letter_date', e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                    </div>
                </div>
                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                        Tujuan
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
                </div>
                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                        Catatan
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
                        Ganti Lampiran (Opsional)
                    </label>
                    <input
                        type="file"
                        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                        onChange={(e) =>
                            form.setData('file', e.target.files?.[0] ?? null)
                        }
                        className="text-xs"
                    />
                </div>
                <div className="flex justify-end">
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white"
                    >
                        Simpan Perubahan
                    </button>
                </div>
            </form>
        </AppLayout>
    );
}
