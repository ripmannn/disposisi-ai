import { Check } from 'lucide-react';
import { teamProgress } from '@/lib/dispositionProgress';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Disposition } from '@/types';

type StepStatus = 'done' | 'current' | 'todo';

type Step = {
    title: string;
    status: StepStatus;
    detail?: string | null;
};

/**
 * Alur disposisi: Kepala Biro → Sekretaris (→ ACC Kepala Biro bila diajukan)
 * → ACC Ketua Tim → Selesai, beserta siapa yang sedang ditunggu.
 */
export function DispositionTimeline({
    disposition,
    myTurn,
}: {
    disposition: Disposition;
    myTurn: boolean;
}) {
    const { stage } = disposition;
    const progress = teamProgress(disposition);
    const forwarded = stage === 'awaiting_team' || stage === 'done';
    const waitingNames = (disposition.recipients ?? [])
        .filter((r) => r.status !== 'completed')
        .map((r) => r.user?.name)
        .filter((n): n is string => Boolean(n));

    const steps: Step[] = [
        {
            title: 'Disposisi Kepala Biro',
            status: 'done',
            detail: [
                disposition.creator?.name,
                formatDateTime(disposition.created_at),
            ]
                .filter(Boolean)
                .join(' · '),
        },
        stage === 'awaiting_chief'
            ? {
                  title: 'ACC Kepala Biro',
                  status: 'current',
                  detail: 'Diajukan Sekretaris, menunggu ACC Kepala Biro.',
              }
            : {
                  title: 'Diteruskan Sekretaris',
                  status: forwarded ? 'done' : 'current',
                  detail: forwarded
                      ? `Ke ${progress.total} Ketua Tim`
                      : 'Menunggu Sekretaris meneruskan ke Ketua Tim.',
              },
        {
            title:
                progress.total > 0
                    ? `ACC Ketua Tim (${progress.done}/${progress.total})`
                    : 'ACC Ketua Tim',
            status:
                stage === 'done'
                    ? 'done'
                    : stage === 'awaiting_team'
                      ? 'current'
                      : 'todo',
            detail:
                stage === 'awaiting_team' && waitingNames.length > 0
                    ? `Menunggu: ${waitingNames.join(', ')}`
                    : null,
        },
        {
            title: 'Selesai',
            status: stage === 'done' ? 'done' : 'todo',
            detail:
                stage === 'done' && disposition.completed_at
                    ? formatDateTime(disposition.completed_at)
                    : null,
        },
    ];

    return (
        <div>
            {myTurn && (
                <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 ring-1 ring-amber-200 ring-inset">
                    Giliran Anda: disposisi ini menunggu tindakan Anda.
                </p>
            )}
            <ol className="relative">
                {steps.map((step, i) => {
                    const last = i === steps.length - 1;

                    return (
                        <li
                            key={step.title}
                            aria-current={
                                step.status === 'current' ? 'step' : undefined
                            }
                            className="relative flex gap-3 pb-4 last:pb-0"
                        >
                            {!last && (
                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        'absolute top-6 left-[11px] h-[calc(100%-1.5rem)] w-0.5',
                                        step.status === 'done'
                                            ? 'bg-emerald-300'
                                            : 'bg-slate-200',
                                    )}
                                />
                            )}
                            <span
                                aria-hidden="true"
                                className={cn(
                                    'relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                                    step.status === 'done' &&
                                        'bg-emerald-500 text-white',
                                    step.status === 'current' &&
                                        'bg-blue-700 text-white ring-4 ring-blue-100',
                                    step.status === 'todo' &&
                                        'bg-slate-100 text-slate-400 ring-1 ring-slate-200',
                                )}
                            >
                                {step.status === 'done' ? (
                                    <Check className="h-3.5 w-3.5" />
                                ) : (
                                    i + 1
                                )}
                            </span>
                            <div className="min-w-0 pt-0.5">
                                <p
                                    className={cn(
                                        'text-xs font-semibold',
                                        step.status === 'todo'
                                            ? 'text-slate-400'
                                            : 'text-slate-900',
                                    )}
                                >
                                    {step.title}
                                    <span className="sr-only">
                                        {step.status === 'done'
                                            ? ' (selesai)'
                                            : step.status === 'current'
                                              ? ' (tahap saat ini)'
                                              : ' (belum)'}
                                    </span>
                                </p>
                                {step.detail && (
                                    <p
                                        className={cn(
                                            'mt-0.5 text-[11px] leading-snug break-words',
                                            step.status === 'current'
                                                ? 'text-blue-800'
                                                : 'text-slate-500',
                                        )}
                                    >
                                        {step.detail}
                                    </p>
                                )}
                            </div>
                        </li>
                    );
                })}
            </ol>
        </div>
    );
}
