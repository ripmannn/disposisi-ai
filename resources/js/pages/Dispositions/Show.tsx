import {
    Head,
    Link,
    router,
    useForm,
    useHttp,
    usePage,
} from '@inertiajs/react';
import { DispositionStatusBadge, UrgencyBadge } from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import type { Disposition, SharedPageProps } from '@/types';

export default function DispositionsShow({
    disposition,
    statusOptions,
}: {
    disposition: Disposition;
    statusOptions: string[];
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canGenerate = auth.permissions.includes('dispositions.generate_docx');
    const canRespond =
        auth.permissions.includes('dispositions.respond') ||
        auth.permissions.includes('dispositions.update');

    const generateHttp = useHttp({});
    const statusForm = useForm({
        status: disposition.status,
        response_notes: '',
    });

    function generateDocx() {
        void generateHttp.post(`/api/dispositions/${disposition.id}/generate`, {
            onSuccess: () => router.reload({ only: ['disposition'] }),
        });
    }

    function submitStatus(e: React.FormEvent) {
        e.preventDefault();
        statusForm.patch(`/dispositions/${disposition.id}/status`, {
            onSuccess: () => statusForm.setData('response_notes', ''),
        });
    }

    return (
        <AppLayout
            title={`Lembar Disposisi ${disposition.disposition_number}`}
            subtitle={disposition.incoming_letter?.subject ?? ''}
            actions={
                <div className="flex flex-wrap gap-2">
                    {canGenerate && (
                        <>
                            <button
                                type="button"
                                onClick={generateDocx}
                                disabled={generateHttp.processing}
                                className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                            >
                                {generateHttp.processing
                                    ? 'Membuat DOCX...'
                                    : 'Generate DOCX'}
                            </button>
                            <a
                                href={`/api/dispositions/${disposition.id}/download`}
                                className="rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                            >
                                Unduh Lembar Disposisi (.docx)
                            </a>
                        </>
                    )}
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                    >
                        Cetak
                    </button>
                    <Link
                        href="/dispositions"
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                    >
                        Kembali
                    </Link>
                </div>
            }
        >
            <Head title={disposition.disposition_number} />

            <div className="grid gap-6 lg:grid-cols-3">
                <div className="space-y-6 lg:col-span-2">
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4">
                            <div>
                                <p className="text-xs font-semibold tracking-wider text-blue-700 uppercase">
                                    Lembar Disposisi Sekretariat Utama
                                </p>
                                <h2 className="mt-1 font-mono text-lg font-bold text-slate-900">
                                    {disposition.disposition_number}
                                </h2>
                            </div>
                            <DispositionStatusBadge
                                status={disposition.status}
                            />
                        </div>

                        <dl className="grid gap-4 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-xs text-slate-500">
                                    Nomor Agenda / Surat
                                </dt>
                                <dd className="font-medium text-slate-900">
                                    {disposition.incoming_letter?.agenda_number}{' '}
                                    ·{' '}
                                    {disposition.incoming_letter?.letter_number}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-slate-500">
                                    Urgensi
                                </dt>
                                <dd className="mt-0.5">
                                    {disposition.incoming_letter?.urgency && (
                                        <UrgencyBadge
                                            urgency={
                                                disposition.incoming_letter
                                                    .urgency
                                            }
                                        />
                                    )}
                                </dd>
                            </div>
                            <div className="sm:col-span-2">
                                <dt className="text-xs text-slate-500">
                                    Asal Surat
                                </dt>
                                <dd className="font-medium text-slate-900">
                                    {disposition.incoming_letter?.sender}
                                </dd>
                            </div>
                            <div className="sm:col-span-2">
                                <dt className="text-xs text-slate-500">
                                    Perihal
                                </dt>
                                <dd className="font-medium text-slate-900">
                                    {disposition.incoming_letter?.subject}
                                </dd>
                            </div>
                            <div className="rounded-xl bg-blue-50/60 p-4 sm:col-span-2">
                                <dt className="text-xs font-semibold text-blue-900">
                                    Instruksi / Arahan Pimpinan
                                </dt>
                                <dd className="mt-1 whitespace-pre-line text-slate-900">
                                    {disposition.instruction}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-slate-500">
                                    Batas Waktu
                                </dt>
                                <dd className="font-medium text-slate-900">
                                    {disposition.due_date ?? '-'}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-slate-500">
                                    Pemberi Disposisi
                                </dt>
                                <dd className="font-medium text-slate-900">
                                    {disposition.creator?.name ?? '-'}
                                </dd>
                            </div>
                        </dl>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                        <h3 className="mb-3 text-base font-semibold text-slate-900">
                            Penerima & Riwayat Tindak Lanjut
                        </h3>
                        <div className="space-y-3">
                            {disposition.recipients?.map((rec) => (
                                <div
                                    key={rec.id}
                                    className="rounded-xl border border-slate-200 p-3.5"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <div>
                                            <p className="font-semibold text-slate-900">
                                                {rec.user?.name}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {rec.user?.position ??
                                                    rec.user?.unit ??
                                                    '-'}
                                            </p>
                                        </div>
                                        <DispositionStatusBadge
                                            status={rec.status}
                                        />
                                    </div>
                                    {rec.response_notes && (
                                        <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">
                                            Catatan: {rec.response_notes}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {canRespond && (
                    <form
                        onSubmit={submitStatus}
                        className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                        <h3 className="text-base font-semibold text-slate-900">
                            Update Tindak Lanjut
                        </h3>
                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                                Status
                            </label>
                            <select
                                value={statusForm.data.status}
                                onChange={(e) =>
                                    statusForm.setData(
                                        'status',
                                        e.target.value as Disposition['status'],
                                    )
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
                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                                Catatan Tindak Lanjut
                            </label>
                            <textarea
                                rows={3}
                                value={statusForm.data.response_notes}
                                onChange={(e) =>
                                    statusForm.setData(
                                        'response_notes',
                                        e.target.value,
                                    )
                                }
                                placeholder="Tuliskan progres atau hasil tindak lanjut..."
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={statusForm.processing}
                            className="w-full rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                        >
                            {statusForm.processing
                                ? 'Menyimpan...'
                                : 'Simpan Tindak Lanjut'}
                        </button>
                    </form>
                )}
            </div>
        </AppLayout>
    );
}
