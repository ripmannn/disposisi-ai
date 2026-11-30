import { Head, Link, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/AppLayout';
import type { IncomingLetter } from '@/types';

type EmployeeOption = {
    id: number;
    name: string;
    position: string | null;
    unit: string | null;
};

export default function DispositionsCreate({
    incomingLetters,
    employees,
    selectedLetterId,
}: {
    incomingLetters: IncomingLetter[];
    employees: EmployeeOption[];
    selectedLetterId: number | null;
}) {
    const form = useForm<{
        incoming_letter_id: string | number;
        instruction: string;
        notes: string;
        due_date: string;
        recipient_ids: number[];
    }>({
        incoming_letter_id: selectedLetterId ?? incomingLetters[0]?.id ?? '',
        instruction: '',
        notes: '',
        due_date: '',
        recipient_ids: [],
    });

    function toggleRecipient(id: number) {
        const exists = form.data.recipient_ids.includes(id);
        form.setData(
            'recipient_ids',
            exists
                ? form.data.recipient_ids.filter((r) => r !== id)
                : [...form.data.recipient_ids, id],
        );
    }

    function submit(e: React.FormEvent) {
        e.preventDefault();
        form.post('/dispositions');
    }

    return (
        <AppLayout
            title="Buat Disposisi Baru"
            subtitle="Hanya surat masuk berstatus final yang dapat diteruskan melalui disposisi"
            actions={
                <Link
                    href="/dispositions"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                >
                    Kembali
                </Link>
            }
        >
            <Head title="Buat Disposisi" />

            <form
                onSubmit={submit}
                className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                        Surat Masuk (Final)
                    </label>
                    <select
                        required
                        value={form.data.incoming_letter_id}
                        onChange={(e) =>
                            form.setData('incoming_letter_id', e.target.value)
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    >
                        {incomingLetters.length === 0 && (
                            <option value="">
                                Tidak ada surat masuk final
                            </option>
                        )}
                        {incomingLetters.map((l) => (
                            <option key={l.id} value={l.id}>
                                [{l.agenda_number}] {l.letter_number} —{' '}
                                {l.sender} ({l.subject})
                            </option>
                        ))}
                    </select>
                    {form.errors.incoming_letter_id && (
                        <p className="mt-1 text-xs text-rose-600">
                            {form.errors.incoming_letter_id}
                        </p>
                    )}
                </div>

                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                        Diteruskan Kepada (Pilih Minimal 1)
                    </label>
                    <div className="grid max-h-52 gap-2 overflow-y-auto rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
                        {employees.map((emp) => (
                            <label
                                key={emp.id}
                                className="flex items-start gap-2 text-xs text-slate-700"
                            >
                                <input
                                    type="checkbox"
                                    className="mt-0.5"
                                    checked={form.data.recipient_ids.includes(
                                        emp.id,
                                    )}
                                    onChange={() => toggleRecipient(emp.id)}
                                />
                                <span>
                                    <strong className="text-slate-900">
                                        {emp.name}
                                    </strong>
                                    {emp.position && (
                                        <span className="block text-slate-500">
                                            {emp.position}
                                        </span>
                                    )}
                                </span>
                            </label>
                        ))}
                    </div>
                    {form.errors.recipient_ids && (
                        <p className="mt-1 text-xs text-rose-600">
                            {form.errors.recipient_ids}
                        </p>
                    )}
                </div>

                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                        Isi Disposisi / Arahan Pimpinan
                    </label>
                    <textarea
                        rows={4}
                        required
                        value={form.data.instruction}
                        onChange={(e) =>
                            form.setData('instruction', e.target.value)
                        }
                        placeholder="Tuliskan arahan tindak lanjut..."
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    {form.errors.instruction && (
                        <p className="mt-1 text-xs text-rose-600">
                            {form.errors.instruction}
                        </p>
                    )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                            Batas Waktu Tindak Lanjut
                        </label>
                        <input
                            type="date"
                            value={form.data.due_date}
                            onChange={(e) =>
                                form.setData('due_date', e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                            Catatan Tambahan
                        </label>
                        <input
                            type="text"
                            value={form.data.notes}
                            onChange={(e) =>
                                form.setData('notes', e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                    </div>
                </div>

                <div className="flex justify-end">
                    <button
                        type="submit"
                        disabled={
                            form.processing || incomingLetters.length === 0
                        }
                        className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                    >
                        {form.processing ? 'Menyimpan...' : 'Simpan Disposisi'}
                    </button>
                </div>
            </form>
        </AppLayout>
    );
}
