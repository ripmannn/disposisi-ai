import { Head, Link, router, useHttp, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { ConfirmModal } from '@/components/ConfirmModal';
import { toast } from '@/lib/toast';
import {
    DispositionSheetPreview,
    SheetPreviewFrame,
} from '@/components/DispositionSheetPreview';
import { DispositionTimeline } from '@/components/DispositionTimeline';
import { DispositionStatusBadge } from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import { myRecipient, teamProgress } from '@/lib/dispositionProgress';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type {
    Disposition,
    ForwardRosterOption,
    SharedPageProps,
} from '@/types';
import { notifyHttpError } from '@/lib/httpError';

type DispositionActionOption = {
    number: number;
    label: string;
};

type TemplateHeader = {
    institution_name: string;
    unit_name: string;
    title: string;
};

type DispositionAbilities = {
    submitToChief: boolean;
    approveByChief: boolean;
    forward: boolean;
    accept: boolean;
    revert: boolean;
};

export default function DispositionsShow({
    disposition,
    dispositionActions,
    forwardRoster,
    templateHeader,
    abilities,
    nextActionId,
}: {
    disposition: Disposition;
    dispositionActions: DispositionActionOption[];
    forwardRoster: ForwardRosterOption[];
    templateHeader: TemplateHeader;
    abilities: DispositionAbilities;
    nextActionId: number | null;
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canEdit = auth.permissions.includes('dispositions.update');
    const canGenerate = auth.permissions.includes('dispositions.generate_docx');

    const [busy, setBusy] = useState(false);
    const [notes, setNotes] = useState('');
    const [pendingAction, setPendingAction] = useState<string | null>(null);
    const generateHttp = useHttp({});

    const transitionLabels: Record<
        string,
        { title: string; description: string; confirmLabel: string }
    > = {
        ajukan: {
            title: 'Ajukan ke Kepala Biro',
            description:
                'Disposisi akan diajukan ke Kepala Biro untuk di-ACC. Lanjutkan?',
            confirmLabel: 'Ya, Ajukan',
        },
        acc_chief: {
            title: 'ACC sebagai Kepala Biro',
            description:
                'Setujui disposisi ini? Disposisi dikembalikan ke Sekretaris untuk diteruskan.',
            confirmLabel: 'Ya, ACC',
        },
        teruskan: {
            title: 'Teruskan ke Ketua Tim',
            description:
                'Disposisi akan diteruskan ke Ketua Tim terpilih dan mereka menerima notifikasi. Lanjutkan?',
            confirmLabel: 'Ya, Teruskan',
        },
        terima: {
            title: 'Terima (ACC Ketua Tim)',
            description:
                'Catat ACC Anda untuk disposisi ini? Disposisi selesai setelah semua Ketua Tim ACC.',
            confirmLabel: 'Ya, Terima',
        },
        batal: {
            title: 'Batalkan ACC',
            description:
                'Batalkan ACC Anda? ACC Ketua Tim lain tidak berubah, dan disposisi kembali menunggu ACC Anda.',
            confirmLabel: 'Ya, Batalkan',
        },
    };

    // Setiap aksi memunculkan konfirmasi sebelum dikirim.
    function transition(action: string) {
        setPendingAction(action);
    }

    function runTransition() {
        if (!pendingAction) {
            return;
        }
        const action = pendingAction;
        setPendingAction(null);
        setBusy(true);
        router.post(
            `/dispositions/${disposition.id}/transition`,
            { action, response_notes: notes },
            {
                onFinish: () => setBusy(false),
                onSuccess: () => setNotes(''),
            },
        );
    }

    function generateDocx() {
        void generateHttp
            .post(`/api/dispositions/${disposition.id}/generate`, {
                onSuccess: () => {
                    toast(
                        'Lembar disposisi (DOCX) berhasil dibuat.',
                        'success',
                    );
                    router.reload({ only: ['disposition'] });
                },
            })
            .catch(notifyHttpError);
    }

    const letter = disposition.incoming_letter;
    const progress = teamProgress(disposition);
    const mine = myRecipient(disposition, auth.user?.id);
    const myTurn =
        abilities.submitToChief ||
        abilities.approveByChief ||
        abilities.forward ||
        abilities.accept;
    const hasActions =
        abilities.submitToChief ||
        abilities.approveByChief ||
        abilities.forward ||
        abilities.accept ||
        abilities.revert ||
        mine?.status === 'completed';

    return (
        <AppLayout
            title={`Lembar Disposisi ${disposition.disposition_number}`}
            subtitle={letter?.subject ?? ''}
            backHref="/dispositions"
            actions={
                <div className="flex flex-wrap gap-2">
                    {canEdit && (
                        <Link
                            href={`/dispositions/${disposition.id}/edit`}
                            className="inline-flex min-h-11 items-center rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 sm:min-h-9"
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
                                className="inline-flex min-h-11 items-center rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 sm:min-h-9"
                            >
                                {generateHttp.processing
                                    ? 'Membuat DOCX...'
                                    : 'Generate DOCX'}
                            </button>
                            <a
                                href={`/api/dispositions/${disposition.id}/download`}
                                className="inline-flex min-h-11 items-center rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 sm:min-h-9"
                            >
                                Unduh DOCX
                            </a>
                        </>
                    )}
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:min-h-9"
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
                <div className="order-2 min-w-0 xl:order-1 xl:col-span-3 print:w-full">
                    <div className="print:hidden">
                        <SheetPreviewFrame
                            title="Lembar Disposisi"
                            defaultZoom={1}
                        >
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
                        </SheetPreviewFrame>
                    </div>
                    <div className="hidden print:block">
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
                </div>

                {/* Screen-only Tindak Lanjut & Status Sidebar (hidden on print) */}
                <div className="order-1 min-w-0 space-y-4 xl:order-2 print:hidden">
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-slate-900">
                                Status Disposisi
                            </h3>
                            <DispositionStatusBadge
                                status={disposition.status}
                            />
                        </div>
                        <p className="font-mono text-xs break-all text-slate-500">
                            {disposition.disposition_number}
                        </p>
                        <div className="mt-3 border-t border-slate-100 pt-3">
                            <DispositionTimeline
                                disposition={disposition}
                                myTurn={myTurn}
                            />
                        </div>
                    </div>

                    {!myTurn && nextActionId !== null && (
                        <Link
                            href={`/dispositions/${nextActionId}`}
                            prefetch
                            className="group flex min-h-11 items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 transition hover:border-amber-300 hover:bg-amber-100"
                        >
                            <span className="min-w-0 flex-1">
                                <span className="block font-semibold">
                                    Disposisi berikutnya menunggu Anda
                                </span>
                                <span className="text-amber-800">
                                    Lanjutkan tindak lanjut tanpa kembali ke
                                    daftar.
                                </span>
                            </span>
                            <ArrowRight
                                className="h-4 w-4 shrink-0 transition group-hover:translate-x-0.5"
                                aria-hidden="true"
                            />
                        </Link>
                    )}

                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                        <h3 className="mb-3 text-sm font-semibold text-slate-900">
                            Penerima & Tindak Lanjut
                        </h3>
                        <div className="space-y-2.5">
                            {(disposition.recipients?.length ?? 0) === 0 && (
                                <p className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500">
                                    Belum diteruskan ke Ketua Tim.
                                </p>
                            )}
                            {progress.total > 0 && (
                                <div>
                                    <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-500">
                                        <span>Progress ACC Ketua Tim</span>
                                        <span>
                                            {progress.done}/{progress.total}
                                        </span>
                                    </div>
                                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                                        <div
                                            className="h-full rounded-full bg-emerald-500 transition-all"
                                            style={{
                                                width: `${(progress.done / progress.total) * 100}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            )}
                            {disposition.recipients?.map((rec) => {
                                const isMe = rec.user_id === auth.user?.id;
                                const accepted = rec.status === 'completed';

                                return (
                                    <div
                                        key={rec.id}
                                        className={cn(
                                            'rounded-xl border p-3',
                                            isMe
                                                ? 'border-blue-300 bg-blue-50/40'
                                                : 'border-slate-200',
                                        )}
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <p className="min-w-0 text-xs font-semibold break-words text-slate-900">
                                                {rec.user?.name}
                                                {isMe && (
                                                    <span className="ml-1.5 font-normal text-blue-700">
                                                        (Anda)
                                                    </span>
                                                )}
                                            </p>
                                            {accepted ? (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 ring-inset">
                                                    <Check className="h-3 w-3" />
                                                    Sudah ACC
                                                </span>
                                            ) : (
                                                <DispositionStatusBadge
                                                    status={rec.status}
                                                />
                                            )}
                                        </div>
                                        {accepted && rec.completed_at && (
                                            <p className="mt-1 text-[11px] text-slate-500">
                                                {formatDateTime(
                                                    rec.completed_at,
                                                )}
                                            </p>
                                        )}
                                        {rec.response_notes && (
                                            <p className="mt-1.5 text-xs break-words text-slate-600">
                                                {rec.response_notes}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {hasActions && (
                        <div
                            className={cn(
                                'space-y-3 rounded-2xl border bg-white p-4 shadow-xs sm:p-5',
                                myTurn
                                    ? 'border-amber-300 ring-2 ring-amber-100'
                                    : 'border-slate-200',
                            )}
                        >
                            <h3 className="text-sm font-semibold text-slate-900">
                                Tindak Lanjut
                            </h3>

                            {abilities.submitToChief && (
                                <button
                                    type="button"
                                    onClick={() => transition('ajukan')}
                                    disabled={busy}
                                    className="min-h-11 w-full rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                                >
                                    Ajukan ke Kepala Biro
                                </button>
                            )}

                            {abilities.forward && (
                                <button
                                    type="button"
                                    onClick={() => transition('teruskan')}
                                    disabled={busy}
                                    className="min-h-11 w-full rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                                >
                                    Teruskan ke Ketua Tim
                                </button>
                            )}

                            {abilities.approveByChief && (
                                <button
                                    type="button"
                                    onClick={() => transition('acc_chief')}
                                    disabled={busy}
                                    className="min-h-11 w-full rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                                >
                                    ACC sebagai Kepala Biro
                                </button>
                            )}

                            {abilities.accept && (
                                <>
                                    <textarea
                                        rows={2}
                                        value={notes}
                                        onChange={(e) =>
                                            setNotes(e.target.value)
                                        }
                                        placeholder="Catatan tindak lanjut (Opsional)..."
                                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => transition('terima')}
                                        disabled={busy}
                                        className="min-h-11 w-full rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                                    >
                                        Terima (ACC Ketua Tim)
                                    </button>
                                </>
                            )}

                            {mine?.status === 'completed' && (
                                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                                    <Check className="mt-0.5 h-4 w-4 shrink-0" />
                                    <p>
                                        Anda sudah ACC
                                        {mine.completed_at &&
                                            ` pada ${formatDateTime(mine.completed_at)}`}
                                        .{' '}
                                        {progress.done < progress.total
                                            ? `Menunggu ${progress.total - progress.done} Ketua Tim lainnya.`
                                            : 'Semua Ketua Tim sudah ACC.'}
                                    </p>
                                </div>
                            )}

                            {abilities.revert && (
                                <button
                                    type="button"
                                    onClick={() => transition('batal')}
                                    disabled={busy}
                                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                                >
                                    Batalkan ACC saya
                                </button>
                            )}

                            <p className="text-[11px] leading-relaxed text-slate-400">
                                Aksi mengikuti alur: Sekretaris → Kepala Biro →
                                Sekretaris → Ketua Tim. Status tidak bisa
                                dipilih bebas.
                            </p>
                        </div>
                    )}
                </div>
            </div>

            <ConfirmModal
                open={pendingAction !== null}
                tone="primary"
                title={
                    (pendingAction && transitionLabels[pendingAction]?.title) ||
                    'Konfirmasi'
                }
                description={
                    (pendingAction &&
                        transitionLabels[pendingAction]?.description) ||
                    ''
                }
                confirmLabel={
                    (pendingAction &&
                        transitionLabels[pendingAction]?.confirmLabel) ||
                    'Ya, Lanjutkan'
                }
                processingLabel="Memproses..."
                icon={<Check className="h-5 w-5" />}
                onConfirm={runTransition}
                onClose={() => setPendingAction(null)}
            />
        </AppLayout>
    );
}
