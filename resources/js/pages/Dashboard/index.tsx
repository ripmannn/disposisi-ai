import { Deferred, Head, Link, usePage } from '@inertiajs/react';
import { formatNumber } from '@/lib/format';
import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import {
    IconFileCheck,
    IconInbox,
    IconSend,
    IconSparkles,
} from '@/components/Icons';
import {
    Badge,
    DispositionStageBadge,
    UrgencyBadge,
} from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { SkeletonChart, SkeletonListCard } from '@/components/Skeleton';
import AppLayout from '@/layouts/AppLayout';
import { isTanyaAiHidden } from '@/lib/menuPolicy';
import { cn } from '@/lib/utils';
import type { SharedPageProps } from '@/types';

type TrendPoint = {
    label: string;
    incoming: number;
    outgoing: number;
};

type RecentLetter = {
    id: number;
    agenda_number: string | null;
    letter_number: string | null;
    sender: string | null;
    subject: string | null;
    urgency: string;
    received_date: string | null;
};

type MyTask = {
    id: number;
    disposition_number: string;
    subject: string | null;
    sender: string | null;
    urgency: string | null;
    stage: 'awaiting_chief' | 'awaiting_secretary' | 'awaiting_team' | 'done';
    due_date: string | null;
    creator: string | null;
};

type TeamProgress = {
    division: string;
    awaiting_team: number;
    done: number;
};

type RecentDisposition = {
    id: number;
    disposition_number: string;
    subject: string | null;
    sender: string | null;
    stage: 'awaiting_chief' | 'awaiting_secretary' | 'awaiting_team' | 'done';
    due_date: string | null;
    creator: string | null;
    recipients: string[];
};

type DashboardProps = {
    kpis: {
        total_incoming: number;
        total_outgoing: number;
        total_dispositions: number;
        pending_dispositions: number;
        incoming_today: number;
        outgoing_today: number;
        draft_incoming_count: number;
        awaiting_disposition_count: number;
        awaiting_chief_count: number;
        awaiting_forward_count: number;
        awaiting_team_count: number;
    };
    sees_every_disposition: boolean;
    disposition_scope: 'all' | 'team' | 'own';
    // Deferred props: undefined sampai permintaan lanjutan selesai.
    my_tasks?: MyTask[];
    team_progress?: TeamProgress[];
    recent_dispositions?: RecentDisposition[];
    visibility: {
        letter_stats: boolean;
        disposition_overview: boolean;
    };
    monthly_trend?: TrendPoint[];
    recent_incoming?: RecentLetter[];
};

export default function DashboardIndex({
    kpis,
    disposition_scope,
    my_tasks,
    team_progress,
    recent_dispositions,
    visibility,
    monthly_trend,
    recent_incoming,
}: DashboardProps) {
    const { auth } = usePage<SharedPageProps>().props;
    const effectiveRoleSlug =
        auth.impersonation?.role?.slug ?? auth.user?.roles?.[0]?.slug ?? '';
    const showTanyaAi = !isTanyaAiHidden(effectiveRoleSlug);

    return (
        <AppLayout
            title="Dashboard Analitik"
            subtitle="Ringkasan operasional persuratan, disposisi, dan tindak lanjut"
            actions={
                showTanyaAi ? (
                    <Link
                        href="/ai-assistant"
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-800 sm:min-h-10 sm:w-auto sm:text-sm"
                    >
                        <IconSparkles className="h-4 w-4" aria-hidden="true" />
                        <span>Tanya AI</span>
                    </Link>
                ) : undefined
            }
        >
            <Head title="Dashboard" />

            <div className="space-y-4 sm:space-y-6">
                <section className="relative overflow-hidden rounded-2xl bg-[#153E7E] p-4 text-white shadow-sm sm:p-6">
                    <p className="text-xs font-medium tracking-wider text-blue-200 uppercase">
                        Portal Kesekretariatan Sestama
                    </p>
                    <h2 className="mt-1 text-lg font-bold sm:text-2xl">
                        Selamat datang, {auth.user?.name}
                    </h2>
                </section>

                <section className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] sm:gap-4">
                    {visibility.letter_stats &&
                        kpis.draft_incoming_count > 0 && (
                            <KpiCard
                                title="Draft Menunggu Verifikasi"
                                value={kpis.draft_incoming_count}
                                hint="Klik untuk memverifikasi"
                                icon={
                                    <IconFileCheck className="h-5 w-5 text-emerald-700" />
                                }
                                accent="bg-emerald-50"
                                href="/incoming-letters?status=draft"
                            />
                        )}
                    {visibility.letter_stats && (
                        <>
                            <KpiCard
                                title="Total Surat Masuk"
                                value={kpis.total_incoming}
                                hint={`${kpis.incoming_today} diterima hari ini`}
                                icon={
                                    <IconInbox className="h-5 w-5 text-blue-700" />
                                }
                                accent="bg-blue-50"
                            />
                            <KpiCard
                                title="Total Surat Keluar"
                                value={kpis.total_outgoing}
                                hint={`${kpis.outgoing_today} diterbitkan hari ini`}
                                icon={
                                    <IconSend className="h-5 w-5 text-indigo-700" />
                                }
                                accent="bg-indigo-50"
                            />
                        </>
                    )}
                    <KpiCard
                        title="Total Disposisi"
                        value={kpis.total_dispositions}
                        hint={`${kpis.pending_dispositions} masih pending`}
                        icon={
                            <IconFileCheck className="h-5 w-5 text-amber-700" />
                        }
                        accent="bg-amber-50"
                    />
                    {visibility.disposition_overview && (
                        <>
                            <KpiCard
                                title="Surat Menunggu Disposisi"
                                value={kpis.awaiting_disposition_count}
                                hint="Klik untuk melihat daftar surat"
                                icon={
                                    <IconFileCheck className="h-5 w-5 text-slate-700" />
                                }
                                accent="bg-slate-100"
                                href="/incoming-letters?awaiting_disposition=1"
                            />
                            <KpiCard
                                title="Menunggu ACC Kepala Biro"
                                value={kpis.awaiting_chief_count}
                                hint="Diajukan Sekretaris ke Kepala Biro"
                                icon={
                                    <IconFileCheck className="h-5 w-5 text-rose-700" />
                                }
                                accent="bg-rose-50"
                                href="/dispositions?stage=awaiting_chief"
                            />
                            <KpiCard
                                title="Menunggu Diteruskan Sekretaris"
                                value={kpis.awaiting_forward_count}
                                hint="Disposisi siap diteruskan ke Ketua Tim"
                                icon={
                                    <IconFileCheck className="h-5 w-5 text-amber-700" />
                                }
                                accent="bg-amber-50"
                                href="/dispositions?stage=awaiting_secretary"
                            />
                        </>
                    )}
                    <KpiCard
                        title="Menunggu ACC Ketua Tim"
                        value={kpis.awaiting_team_count}
                        hint="Tugas berjalan di Ketua Tim"
                        icon={
                            <IconFileCheck className="h-5 w-5 text-blue-700" />
                        }
                        accent="bg-blue-50"
                        href="/dispositions?stage=awaiting_team"
                    />
                </section>

                <Deferred
                    data={
                        disposition_scope === 'all'
                            ? 'recent_dispositions'
                            : disposition_scope === 'team'
                              ? 'team_progress'
                              : 'my_tasks'
                    }
                    fallback={<SkeletonListCard />}
                >
                    {disposition_scope === 'all' ? (
                        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <h3 className="text-base font-semibold text-slate-900">
                                    Semua Disposisi
                                </h3>
                                <Link
                                    href="/dispositions"
                                    className="inline-flex min-h-9 items-center text-xs font-semibold text-blue-700 hover:underline"
                                >
                                    Lihat Semua
                                </Link>
                            </div>
                            {(recent_dispositions ?? []).length === 0 ? (
                                <EmptyState
                                    compact
                                    title="Belum ada disposisi"
                                    description="Disposisi yang Anda buat dari surat masuk akan muncul di sini."
                                    action={{
                                        label: 'Beri Disposisi',
                                        href: '/dispositions',
                                    }}
                                    className="rounded-xl bg-slate-50"
                                />
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {(recent_dispositions ?? []).map((disp) => (
                                        <Link
                                            key={disp.id}
                                            href={`/dispositions/${disp.id}`}
                                            className="flex flex-col items-start justify-between gap-2 py-3 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:gap-3"
                                        >
                                            <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                                                <p className="truncate text-sm font-medium text-slate-900">
                                                    {disp.subject ??
                                                        disp.disposition_number}
                                                </p>
                                                <p className="truncate text-xs text-slate-500">
                                                    {disp.disposition_number} ·{' '}
                                                    {disp.sender ?? '-'} ·{' '}
                                                    {disp.recipients.length > 0
                                                        ? disp.recipients.join(
                                                              ', ',
                                                          )
                                                        : 'belum diteruskan'}
                                                </p>
                                            </div>
                                            <div className="shrink-0">
                                                <DispositionStageBadge
                                                    stage={disp.stage}
                                                />
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </section>
                    ) : disposition_scope === 'team' ? (
                        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <h3 className="text-base font-semibold text-slate-900">
                                    Progres Disposisi per Tim
                                </h3>
                                <Link
                                    href="/dispositions"
                                    className="inline-flex min-h-9 items-center text-xs font-semibold text-blue-700 hover:underline"
                                >
                                    Lihat Semua
                                </Link>
                            </div>
                            {(team_progress ?? []).length === 0 ? (
                                <EmptyState
                                    compact
                                    title="Belum ada disposisi yang diteruskan ke tim"
                                    description="Disposisi yang menunggu diteruskan bisa dilihat di daftar disposisi."
                                    action={{
                                        label: 'Lihat yang perlu diteruskan',
                                        href: '/dispositions?stage=awaiting_secretary',
                                    }}
                                    className="rounded-xl bg-slate-50"
                                />
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {(team_progress ?? []).map((team) => (
                                        <div
                                            key={team.division}
                                            className="flex flex-col items-start justify-between gap-2 py-3 sm:flex-row sm:items-center sm:gap-3"
                                        >
                                            <p className="w-full min-w-0 truncate text-sm font-medium text-slate-800 sm:w-auto sm:flex-1">
                                                {team.division}
                                            </p>
                                            <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
                                                <Badge variant="blue">
                                                    {team.awaiting_team}{' '}
                                                    menunggu ACC
                                                </Badge>
                                                <Badge variant="emerald">
                                                    {team.done} selesai
                                                </Badge>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    ) : (
                        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <h3 className="text-base font-semibold text-slate-900">
                                    Tugas Saya (Disposisi)
                                </h3>
                                <Link
                                    href="/dispositions"
                                    className="inline-flex min-h-9 items-center text-xs font-semibold text-blue-700 hover:underline"
                                >
                                    Lihat Semua
                                </Link>
                            </div>
                            {(my_tasks ?? []).length === 0 ? (
                                <EmptyState
                                    compact
                                    title="Tidak ada tugas disposisi aktif"
                                    description="Semua disposisi untuk Anda sudah selesai. Disposisi baru akan muncul di sini dan di notifikasi."
                                    className="rounded-xl bg-slate-50"
                                />
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {(my_tasks ?? []).map((task) => (
                                        <Link
                                            key={task.id}
                                            href={`/dispositions/${task.id}`}
                                            className="flex flex-col items-start justify-between gap-2 py-3 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:gap-3"
                                        >
                                            <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                                                <p className="truncate text-sm font-medium text-slate-900">
                                                    {task.subject ??
                                                        task.disposition_number}
                                                </p>
                                                <p className="truncate text-xs text-slate-500">
                                                    {task.disposition_number} ·{' '}
                                                    {task.sender ?? '-'} · dari{' '}
                                                    {task.creator ?? '-'}
                                                </p>
                                            </div>
                                            <div className="shrink-0">
                                                <DispositionStageBadge
                                                    stage={task.stage}
                                                />
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}
                </Deferred>

                {visibility.letter_stats && (
                    <Deferred
                        data="recent_incoming"
                        fallback={<SkeletonListCard rows={5} />}
                    >
                        <section>
                            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-base font-semibold text-slate-900">
                                        Surat Masuk Terbaru
                                    </h3>
                                    <Link
                                        href="/incoming-letters"
                                        className="inline-flex min-h-9 items-center text-xs font-semibold text-blue-700 hover:underline"
                                    >
                                        Lihat Semua
                                    </Link>
                                </div>
                                {(recent_incoming ?? []).length === 0 ? (
                                    <EmptyState
                                        compact
                                        title="Belum ada surat masuk terverifikasi"
                                        description="Surat masuk berstatus final akan tampil di sini."
                                        action={{
                                            label: 'Catat Surat Masuk',
                                            href: '/incoming-letters/create',
                                        }}
                                        className="rounded-xl bg-slate-50"
                                    />
                                ) : (
                                    <div className="divide-y divide-slate-100">
                                        {(recent_incoming ?? []).map(
                                            (letter) => (
                                                <Link
                                                    key={letter.id}
                                                    href={`/incoming-letters/${letter.id}`}
                                                    className="flex flex-col items-start justify-between gap-2 py-3 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:gap-3"
                                                >
                                                    <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                                                        <p className="truncate text-sm font-medium text-slate-900">
                                                            {letter.subject ??
                                                                '(Tanpa Perihal)'}
                                                        </p>
                                                        <p className="truncate text-xs text-slate-500">
                                                            {
                                                                letter.agenda_number
                                                            }{' '}
                                                            · {letter.sender}
                                                        </p>
                                                    </div>
                                                    <div className="shrink-0">
                                                        <UrgencyBadge
                                                            urgency={
                                                                letter.urgency
                                                            }
                                                        />
                                                    </div>
                                                </Link>
                                            ),
                                        )}
                                    </div>
                                )}
                            </div>
                        </section>
                    </Deferred>
                )}

                {visibility.letter_stats && (
                    <Deferred data="monthly_trend" fallback={<SkeletonChart />}>
                        <TrendChart points={monthly_trend ?? []} />
                    </Deferred>
                )}
            </div>
        </AppLayout>
    );
}

function TrendChart({ points }: { points: TrendPoint[] }) {
    const [hoveredTrend, setHoveredTrend] = useState<number | null>(null);
    const monthly_trend = points;
    const maxTrend = Math.max(
        1,
        ...monthly_trend.flatMap((t) => [t.incoming, t.outgoing]),
    );

    return (
        <section>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h3 className="text-base font-semibold text-slate-900">
                            Tren Surat Masuk vs Surat Keluar (6 Bulan)
                        </h3>
                        <p className="text-xs text-slate-500">
                            Hanya menghitung surat masuk berstatus final
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                        <span className="flex items-center gap-1.5 text-slate-600">
                            <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" />
                            Surat Masuk
                        </span>
                        <span className="flex items-center gap-1.5 text-slate-600">
                            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                            Surat Keluar
                        </span>
                    </div>
                </div>

                <div
                    className="grid grid-cols-6 items-end gap-3 pt-4"
                    style={{ height: '210px' }}
                >
                    {monthly_trend.map((point, i) => {
                        const inHeight = Math.round(
                            (point.incoming / maxTrend) * 140,
                        );
                        const outHeight = Math.round(
                            (point.outgoing / maxTrend) * 140,
                        );
                        const prev = monthly_trend[i - 1];
                        const deltaIn = prev
                            ? point.incoming - prev.incoming
                            : 0;
                        const deltaOut = prev
                            ? point.outgoing - prev.outgoing
                            : 0;
                        const ratio =
                            point.incoming + point.outgoing === 0
                                ? 0
                                : Math.round(
                                      (point.incoming /
                                          (point.incoming + point.outgoing)) *
                                          100,
                                  );

                        return (
                            <div
                                key={point.label}
                                className="relative flex flex-col items-center gap-2"
                                onMouseEnter={() => setHoveredTrend(i)}
                                onMouseLeave={() => setHoveredTrend(null)}
                            >
                                {hoveredTrend === i && (
                                    <div
                                        className={cn(
                                            'pointer-events-none absolute bottom-full z-20 mb-2 w-48 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-lg',
                                            i === 0
                                                ? 'left-0'
                                                : i === monthly_trend.length - 1
                                                  ? 'right-0'
                                                  : 'left-1/2 -translate-x-1/2',
                                        )}
                                    >
                                        <p className="text-xs font-semibold text-slate-900">
                                            {point.label}
                                        </p>
                                        <div className="mt-1.5 space-y-1 text-[11px] text-slate-600">
                                            <p className="flex justify-between gap-3">
                                                <span>Surat Masuk</span>
                                                <span className="font-semibold text-blue-700">
                                                    {point.incoming}
                                                </span>
                                            </p>
                                            <p className="flex justify-between gap-3">
                                                <span>Surat Keluar</span>
                                                <span className="font-semibold text-emerald-600">
                                                    {point.outgoing}
                                                </span>
                                            </p>
                                            <p className="flex justify-between gap-3 border-t border-slate-100 pt-1 text-slate-500">
                                                <span>{ratio}% masuk</span>
                                                <span className="font-semibold text-slate-900">
                                                    {point.incoming +
                                                        point.outgoing}{' '}
                                                    total
                                                </span>
                                            </p>
                                        </div>
                                        <p className="mt-1.5 rounded-lg bg-slate-50 px-2 py-1 text-[10px] leading-snug text-slate-500">
                                            {prev
                                                ? `Insight: masuk ${formatDelta(deltaIn)}, keluar ${formatDelta(deltaOut)} vs bulan lalu`
                                                : 'Insight: bulan pertama pada periode ini'}
                                        </p>
                                    </div>
                                )}
                                <div className="flex h-40 items-end gap-1.5">
                                    <div className="flex flex-col items-center gap-1">
                                        <span className="text-[10px] font-medium text-slate-500">
                                            {point.incoming}
                                        </span>
                                        <div
                                            className="w-5 rounded-t-md bg-blue-600 transition-all sm:w-7"
                                            style={{
                                                height: `${Math.max(4, inHeight)}px`,
                                            }}
                                        />
                                    </div>
                                    <div className="flex flex-col items-center gap-1">
                                        <span className="text-[10px] font-medium text-slate-500">
                                            {point.outgoing}
                                        </span>
                                        <div
                                            className="w-5 rounded-t-md bg-emerald-500 transition-all sm:w-7"
                                            style={{
                                                height: `${Math.max(4, outHeight)}px`,
                                            }}
                                        />
                                    </div>
                                </div>
                                <span className="text-center text-[11px] font-medium text-slate-600">
                                    {point.label}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}

function formatDelta(delta: number): string {
    if (delta > 0) {
        return `↑${delta}`;
    }
    if (delta < 0) {
        return `↓${Math.abs(delta)}`;
    }
    return 'stabil';
}

function KpiCard({
    title,
    value,
    hint,
    icon,
    accent,
    href,
}: {
    title: string;
    value: number;
    hint: string;
    icon: React.ReactNode;
    accent: string;
    href?: string;
}) {
    const body = (
        <>
            <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">{title}</p>
                <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${accent}`}
                >
                    {icon}
                </div>
            </div>
            <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                {formatNumber(value)}
            </p>
            <p className="mt-1 text-xs text-slate-500">{hint}</p>
            {href && (
                <div className="mt-2 flex justify-end">
                    <ArrowUpRight
                        className="h-4 w-4 text-blue-700 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden="true"
                    />
                </div>
            )}
        </>
    );

    if (href) {
        return (
            <Link
                href={href}
                className="group block rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-blue-300 hover:bg-blue-50/40 sm:p-5"
            >
                {body}
            </Link>
        );
    }

    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            {body}
        </div>
    );
}
