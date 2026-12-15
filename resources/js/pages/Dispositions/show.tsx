import {
    Head,
    Link,
    router,
    useForm,
    useHttp,
    usePage,
} from '@inertiajs/react';
import { useState } from 'react';
import { DispositionSheetPreview } from '@/components/DispositionSheetPreview';
import {
    DispositionStageBadge,
    DispositionStatusBadge,
} from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import type {
    Disposition,
    ForwardRosterOption,
    SharedPageProps,
} from '@/types';

type DispositionActionOption = {
    number: number;
    label: string;
};

type TemplateHeader = {
    institution_name: string;
    unit_name: string;
    title: string;
};

export default function DispositionsShow({
    disposition,
    statusOptions,
    dispositionActions,
    forwardRoster,
    templateHeader,
    canForward,
}: {
    disposition: Disposition;
    statusOptions: string[];
    dispositionActions: DispositionActionOption[];
    forwardRoster: ForwardRosterOption[];
    templateHeader: TemplateHeader;
    canForward: boolean;
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canEdit = auth.permissions.includes('dispositions.update');
    const canGenerate = auth.permissions.includes('dispositions.generate_docx');
    const canRespond = auth.permissions.includes('dispositions.respond');

    const [forwarding, setForwarding] = useState(false);
    const generateHttp = useHttp({});
    const statusForm = useForm({
        status: disposition.status,
        response_notes: '',
    });

    function forwardDisposition() {
        setForwarding(true);
        router.post(
            `/dispositions/${disposition.id}/forward`,
            {},
            { onFinish: () => setForwarding(false) },
        );
    }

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

    const letter = disposition.incoming_letter;

    return (
        <AppLayout
            title={`Lembar Disposisi ${disposition.disposition_number}`}
            subtitle={letter?.subject ?? ''}
            backHref="/dispositions"
            actions={
                <div className="flex flex-wrap gap-2">
                    {canForward && (
                        <button
                            type="button"
                            onClick={forwardDisposition}
                            disabled={forwarding}
                            className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                            {forwarding
                                ? 'Meneruskan...'
                                : 'Teruskan ke Ketua Tim'}
                        </button>
                    )}
                    {canEdit && (
                        <Link
                            href={`/dispositions/${disposition.id}/edit`}
                            className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                        >
                            Ubah Disposisi
                        </Link>
                    )}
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
                                Unduh DOCX
                            </a>
                        </>
                    )}
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        Cetak Lembar Disposisi
                    </button>
                </div>
            }
        >
            <Head
                title={`Lembar Disposisi ${disposition.disposition_number}`}
            />

            <div className="grid gap-6 xl:grid-cols-4 print:block">
                <div className="xl:col-span-3 print:w-full">
                    <DispositionSheetPreview
                        header={templateHeader}
                        letter={letter ?? null}
                        actions={dispositionActions}
                        selectedActions={disposition.actions ?? []}
                        roster={forwardRoster}
                        instruction={disposition.instruction}
                        notes={disposition.notes}
                        attachment={
                            disposition.attachment_info ??
                            letter?.file_name ??
                            null
                        }
                        dueDate={disposition.due_date}
                        creatorName={disposition.creator?.name ?? null}
                    />
                </div>

                {/* Screen-only Tindak Lanjut & Status Sidebar (hidden on print) */}
                <div className="space-y-4 print:hidden">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                        <div className="mb-3 flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-slate-900">
                                Status Disposisi
                            </h3>
                            <DispositionStatusBadge
                                status={disposition.status}
                            />
                        </div>
                        <p className="font-mono text-xs text-slate-500">
                            {disposition.disposition_number}
                        </p>
                        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                            <span className="text-xs font-medium text-slate-500">
                                Tahap
                            </span>
                            <DispositionStageBadge stage={disposition.stage} />
                        </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                        <h3 className="mb-3 text-sm font-semibold text-slate-900">
                            Penerima & Tindak Lanjut
                        </h3>
                        <div className="space-y-2.5">
                            {(disposition.recipients?.length ?? 0) === 0 && (
                                <p className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500">
                                    Belum diteruskan ke Ketua Tim.
                                </p>
                            )}
                            {disposition.recipients?.map((rec) => (
                                <div
                                    key={rec.id}
                                    className="rounded-xl border border-slate-200 p-3"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="text-xs font-semibold text-slate-900">
                                            {rec.user?.name}
                                        </p>
                                        <DispositionStatusBadge
                                            status={rec.status}
                                        />
                                    </div>
                                    {rec.response_notes && (
                                        <p className="mt-1.5 text-xs text-slate-600">
                                            {rec.response_notes}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {canRespond && (
                        <form
                            onSubmit={submitStatus}
                            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                        >
                            <h3 className="text-sm font-semibold text-slate-900">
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
                                            e.target
                                                .value as Disposition['status'],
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
            </div>
        </AppLayout>
    );
}
