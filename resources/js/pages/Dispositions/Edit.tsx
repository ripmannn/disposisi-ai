import { Head, Link, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/AppLayout';
import type { IncomingLetter } from '@/types';

type EmployeeOption = {
    id: number;
    name: string;
    position: string | null;
    unit: string | null;
};

type DispositionActionOption = {
    number: number;
    label: string;
};

type EditableDisposition = {
    id: number;
    incoming_letter_id: number;
    disposition_number: string;
    instruction: string;
    actions: number[];
    notes: string | null;
    attachment_info: string | null;
    due_date: string | null;
    status: string;
    recipient_ids: number[];
};

export default function DispositionsEdit({
    disposition,
    incomingLetters,
    employees,
    statusOptions,
    dispositionActions,
}: {
    disposition: EditableDisposition;
    incomingLetters: IncomingLetter[];
    employees: EmployeeOption[];
    statusOptions: string[];
    dispositionActions: DispositionActionOption[];
}) {
    const form = useForm<{
        incoming_letter_id: string | number;
        instruction: string;
        actions: number[];
        notes: string;
        attachment_info: string;
        due_date: string;
        status: string;
        recipient_ids: number[];
    }>({
        incoming_letter_id: disposition.incoming_letter_id,
        instruction: disposition.instruction,
        actions: disposition.actions ?? [],
        notes: disposition.notes ?? '',
        attachment_info: disposition.attachment_info ?? '',
        due_date: disposition.due_date ?? '',
        status: disposition.status,
        recipient_ids: disposition.recipient_ids ?? [],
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

    function toggleAction(num: number) {
        const exists = form.data.actions.includes(num);
        form.setData(
            'actions',
            exists
                ? form.data.actions.filter((n) => n !== num)
                : [...form.data.actions, num],
        );
    }

    function submit(e: React.FormEvent) {
        e.preventDefault();
        form.put(`/dispositions/${disposition.id}`);
    }

    return (
        <AppLayout
            title={`Ubah Disposisi ${disposition.disposition_number}`}
            subtitle="Perbarui surat terkait, pilihan disposisi, penerima, atau catatan/arahan"
            backHref={`/dispositions/${disposition.id}`}
        >
            <Head title={`Ubah ${disposition.disposition_number}`} />

            <form
                onSubmit={submit}
                className="mx-auto max-w-4xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
                <div className="grid gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                            Surat Masuk (Final)
                        </label>
                        <select
                            required
                            value={form.data.incoming_letter_id}
                            onChange={(e) =>
                                form.setData(
                                    'incoming_letter_id',
                                    e.target.value,
                                )
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        >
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
                            Status Disposisi
                        </label>
                        <select
                            value={form.data.status}
                            onChange={(e) =>
                                form.setData('status', e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        >
                            {statusOptions.map((s) => (
                                <option key={s} value={s}>
                                    {s}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                        Pilihan Disposisi (1–20)
                    </label>
                    <div className="grid gap-1.5 rounded-xl border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-4">
                        {dispositionActions.map((act) => (
                            <label
                                key={act.number}
                                className="flex items-start gap-2 rounded-lg p-1 text-xs text-slate-700 hover:bg-slate-50"
                            >
                                <input
                                    type="checkbox"
                                    className="mt-0.5"
                                    checked={form.data.actions.includes(
                                        act.number,
                                    )}
                                    onChange={() => toggleAction(act.number)}
                                />
                                <span>
                                    <span className="font-semibold text-slate-900">
                                        {act.number}.
                                    </span>{' '}
                                    {act.label}
                                </span>
                            </label>
                        ))}
                    </div>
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
                        Catatan / Arahan Pimpinan
                    </label>
                    <textarea
                        rows={4}
                        required
                        value={form.data.instruction}
                        onChange={(e) =>
                            form.setData('instruction', e.target.value)
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    {form.errors.instruction && (
                        <p className="mt-1 text-xs text-rose-600">
                            {form.errors.instruction}
                        </p>
                    )}
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                            Tgl. Penyelesaian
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
                            Lampiran (Opsional)
                        </label>
                        <input
                            type="text"
                            value={form.data.attachment_info}
                            onChange={(e) =>
                                form.setData('attachment_info', e.target.value)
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

                <div className="flex justify-end gap-2">
                    <Link
                        href={`/dispositions/${disposition.id}`}
                        className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
                    >
                        Batal
                    </Link>
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                    >
                        {form.processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                    </button>
                </div>
            </form>
        </AppLayout>
    );
}
