import { cn } from '@/lib/utils';

type BadgeVariant =
    | 'default'
    | 'blue'
    | 'emerald'
    | 'amber'
    | 'rose'
    | 'red'
    | 'slate'
    | 'indigo';

const variantStyles: Record<BadgeVariant, string> = {
    default: 'bg-slate-100 text-slate-700 ring-slate-200',
    blue: 'bg-blue-50 text-blue-700 ring-blue-200',
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    amber: 'bg-amber-50 text-amber-800 ring-amber-200',
    rose: 'bg-rose-50 text-rose-700 ring-rose-200',
    red: 'bg-red-100 text-red-800 ring-red-300',
    slate: 'bg-slate-100 text-slate-600 ring-slate-200',
    indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
};

export function Badge({
    children,
    variant = 'default',
    className,
}: {
    children: React.ReactNode;
    variant?: BadgeVariant;
    className?: string;
}) {
    return (
        <span
            className={cn(
                'inline-flex max-w-full items-center rounded-full px-2.5 py-0.5 text-left text-xs leading-snug font-medium ring-1 ring-inset',
                variantStyles[variant],
                className,
            )}
        >
            {children}
        </span>
    );
}

export function UrgencyBadge({ urgency }: { urgency: string }) {
    const variant: BadgeVariant =
        urgency === 'Sangat Rahasia'
            ? 'red'
            : urgency === 'Rahasia'
              ? 'rose'
              : urgency === 'Sangat Penting'
                ? 'amber'
                : urgency === 'Penting'
                  ? 'blue'
                  : 'slate';

    return <Badge variant={variant}>{urgency}</Badge>;
}

export function LetterStatusBadge({ status }: { status: string }) {
    if (status === 'final') {
        return <Badge variant="emerald">Final</Badge>;
    }
    if (status === 'archived') {
        return <Badge variant="slate">Diarsipkan</Badge>;
    }
    return <Badge variant="amber">Draft</Badge>;
}

export function ExtractionStatusBadge({ status }: { status: string }) {
    const map: Record<string, { label: string; variant: BadgeVariant }> = {
        pending: { label: 'Menunggu AI', variant: 'amber' },
        processing: { label: 'Memproses OCR/AI', variant: 'blue' },
        success: { label: 'AI Berhasil', variant: 'emerald' },
        failed: { label: 'AI Gagal', variant: 'rose' },
        skipped: { label: 'Manual / Dilewati', variant: 'slate' },
    };

    const item = map[status] ?? { label: status, variant: 'default' };
    return <Badge variant={item.variant}>{item.label}</Badge>;
}

export function DispositionStatusBadge({ status }: { status: string }) {
    const map: Record<string, { label: string; variant: BadgeVariant }> = {
        pending: { label: 'Menunggu', variant: 'amber' },
        in_progress: { label: 'Diproses', variant: 'blue' },
        completed: { label: 'Selesai', variant: 'emerald' },
    };

    const item = map[status] ?? { label: status, variant: 'default' };
    return <Badge variant={item.variant}>{item.label}</Badge>;
}

export function DispositionStageBadge({
    stage,
    progress,
}: {
    stage: string;
    /** Jumlah Ketua Tim yang sudah ACC; ditampilkan saat menunggu ACC. */
    progress?: { done: number; total: number };
}) {
    const map: Record<string, { label: string; variant: BadgeVariant }> = {
        awaiting_chief: { label: 'Menunggu ACC Kepala Biro', variant: 'rose' },
        awaiting_secretary: {
            label: 'Menunggu diteruskan Sekretaris',
            variant: 'amber',
        },
        awaiting_team: { label: 'Menunggu ACC Ketua Tim', variant: 'blue' },
        done: { label: 'Sudah di ACC Ketua Tim', variant: 'emerald' },
    };

    const item = map[stage] ?? { label: stage, variant: 'default' };
    const showProgress =
        stage === 'awaiting_team' &&
        progress !== undefined &&
        progress.total > 1;

    return (
        <Badge variant={item.variant}>
            {item.label}
            {showProgress && ` · ${progress.done}/${progress.total}`}
        </Badge>
    );
}
