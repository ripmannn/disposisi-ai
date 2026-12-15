import { Head, Link, usePage } from '@inertiajs/react';
import {
    IconCalendar,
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
import AppLayout from '@/layouts/AppLayout';
import type { SharedPageProps } from '@/types';

type TrendPoint = {
    label: string;
    incoming: number;
    outgoing: number;
};

type EventSummary = {
    id: number;
    title: string;
    start_at: string;
    end_at: string;
    location: string | null;
    event_type: string;
    participants_count: number;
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
    stage: 'awaiting_secretary' | 'awaiting_team' | 'done';
    due_date: string | null;
    creator: string | null;
};

type TeamProgress = {
    division: string;
    awaiting_team: number;
    done: number;
};

type DashboardProps = {
    kpis: {
        total_incoming: number;
        total_outgoing: number;
        total_dispositions: number;
        pending_dispositions: number;
        incoming_today: number;
        outgoing_today: number;
        today_events_count: number;
        draft_incoming_count: number;
        awaiting_disposition_count: number;
        awaiting_chief_count: number;
        awaiting_forward_count: number;
        awaiting_team_count: number;
    };
    sees_every_disposition: boolean;
    my_tasks: MyTask[];
    team_progress: TeamProgress[];
    monthly_trend: TrendPoint[];
    today_events: EventSummary[];
    upcoming_events: EventSummary[];
    recent_incoming: RecentLetter[];
};

export default function DashboardIndex({
    kpis,
    sees_every_disposition,
    my_tasks,
    team_progress,
    monthly_trend,
    today_events,
    upcoming_events,
    recent_incoming,
}: DashboardProps) {
    const { auth } = usePage<SharedPageProps>().props;
    const maxTrend = Math.max(
        1,
        ...monthly_trend.flatMap((t) => [t.incoming, t.outgoing]),
    );

    return (
        <AppLayout
            title="Dashboard Analitik"
            subtitle="Ringkasan operasional persuratan, disposisi, dan agenda Sestama"
            actions={
                <Link
                    href="/ai-assistant"
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-800 sm:text-sm"
                >
                    <IconSparkles className="h-4 w-4" />
                    <span>Tanya AI</span>
                </Link>
            }
        >
            <Head title="Dashboard" />

            <div className="space-y-6">
                <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0C244B] via-[#143B78] to-blue-700 p-6 text-white shadow-sm">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div>
                            <p className="text-xs font-medium tracking-wider text-blue-200 uppercase">
                                Portal Kesekretariatan Sestama
                            </p>
                            <h2 className="mt-1 text-xl font-bold sm:text-2xl">
                                Selamat datang, {auth.user?.name}
                            </h2>
                            <p className="mt-1 text-sm text-blue-100">
                                {kpis.incoming_today} surat masuk hari ini ·{' '}
                                {kpis.outgoing_today} surat keluar hari ini ·{' '}
                                {kpis.today_events_count} agenda hari ini
                            </p>
                        </div>
                        {kpis.draft_incoming_count > 0 && (
                            <Link
                                href="/incoming-letters?status=draft"
                                className="inline-flex items-center gap-2 self-start rounded-xl bg-amber-400/20 px-4 py-2 text-xs font-semibold text-amber-100 ring-1 ring-amber-300/40 backdrop-blur transition hover:bg-amber-400/30"
                            >
                                {kpis.draft_incoming_count} Draft Menunggu
                                Verifikasi
                            </Link>
                        )}
                    </div>
                </section>

                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <KpiCard
                        title="Total Surat Masuk"
                        value={kpis.total_incoming}
                        hint={`${kpis.incoming_today} diterima hari ini`}
                        icon={<IconInbox className="h-5 w-5 text-blue-700" />}
                        accent="bg-blue-50"
                    />
                    <KpiCard
                        title="Total Surat Keluar"
                        value={kpis.total_outgoing}
                        hint={`${kpis.outgoing_today} diterbitkan hari ini`}
                        icon={<IconSend className="h-5 w-5 text-indigo-700" />}
                        accent="bg-indigo-50"
                    />
                    <KpiCard
                        title="Total Disposisi"
                        value={kpis.total_dispositions}
                        hint={`${kpis.pending_dispositions} masih pending`}
                        icon={
                            <IconFileCheck className="h-5 w-5 text-amber-700" />
                        }
                        accent="bg-amber-50"
                    />
                    <KpiCard
                        title="Agenda Hari Ini"
                        value={kpis.today_events_count}
                        hint={`${upcoming_events.length} agenda 7 hari ke depan`}
                        icon={
                            <IconCalendar className="h-5 w-5 text-emerald-700" />
                        }
                        accent="bg-emerald-50"
                    />
                </section>

                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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

                {sees_every_disposition ? (
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                        <div className="mb-3 flex items-center justify-between">
                            <h3 className="text-base font-semibold text-slate-900">
                                Progres Disposisi per Tim
                            </h3>
                            <Link
                                href="/dispositions"
                                className="text-xs font-semibold text-blue-700 hover:underline"
                            >
                                Lihat Semua
                            </Link>
                        </div>
                        {team_progress.length === 0 ? (
                            <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                                Belum ada disposisi yang diteruskan ke tim.
                            </p>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {team_progress.map((team) => (
                                    <div
                                        key={team.division}
                                        className="flex items-center justify-between gap-3 py-2.5"
                                    >
                                        <p className="min-w-0 truncate text-sm font-medium text-slate-800">
                                            {team.division}
                                        </p>
                                        <div className="flex shrink-0 items-center gap-2 text-xs">
                                            <Badge variant="blue">
                                                {team.awaiting_team} menunggu
                                                ACC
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
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                        <div className="mb-3 flex items-center justify-between">
                            <h3 className="text-base font-semibold text-slate-900">
                                Tugas Saya (Disposisi)
                            </h3>
                            <Link
                                href="/dispositions"
                                className="text-xs font-semibold text-blue-700 hover:underline"
                            >
                                Lihat Semua
                            </Link>
                        </div>
                        {my_tasks.length === 0 ? (
                            <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                                Tidak ada tugas disposisi aktif.
                            </p>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {my_tasks.map((task) => (
                                    <Link
                                        key={task.id}
                                        href={`/dispositions/${task.id}`}
                                        className="flex items-center justify-between gap-3 py-3 transition hover:bg-slate-50"
                                    >
                                        <div className="min-w-0">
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
                                        <DispositionStageBadge
                                            stage={task.stage}
                                        />
                                    </Link>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                <section className="grid gap-6 lg:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
                        <div className="mb-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-semibold text-slate-900">
                                    Tren Surat Masuk vs Surat Keluar (6 Bulan)
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Hanya menghitung surat masuk berstatus final
                                </p>
                            </div>
                            <div className="flex items-center gap-4 text-xs">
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
                            {monthly_trend.map((point) => {
                                const inHeight = Math.round(
                                    (point.incoming / maxTrend) * 140,
                                );
                                const outHeight = Math.round(
                                    (point.outgoing / maxTrend) * 140,
                                );

                                return (
                                    <div
                                        key={point.label}
                                        className="flex flex-col items-center gap-2"
                                    >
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
                                                    title={`Masuk: ${point.incoming}`}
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
                                                    title={`Keluar: ${point.outgoing}`}
                                                />
                                            </div>
                                        </div>
                                        <span className="text-[11px] font-medium text-slate-600">
                                            {point.label}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                        <div className="mb-3 flex items-center justify-between">
                            <h3 className="text-base font-semibold text-slate-900">
                                Agenda Hari Ini
                            </h3>
                            <Link
                                href="/events"
                                className="text-xs font-semibold text-blue-700 hover:underline"
                            >
                                Kalender
                            </Link>
                        </div>
                        {today_events.length === 0 ? (
                            <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                                Tidak ada agenda kegiatan terjadwal hari ini.
                            </p>
                        ) : (
                            <ul className="space-y-3">
                                {today_events.map((event) => (
                                    <li
                                        key={event.id}
                                        className="rounded-xl border border-slate-100 bg-slate-50 p-3"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <Badge variant="blue">
                                                {event.event_type}
                                            </Badge>
                                            <span className="text-[11px] font-medium text-slate-500">
                                                {event.start_at.slice(11, 16)}–
                                                {event.end_at.slice(11, 16)}
                                            </span>
                                        </div>
                                        <p className="mt-1.5 text-sm font-semibold text-slate-900">
                                            {event.title}
                                        </p>
                                        <p className="mt-0.5 text-xs text-slate-500">
                                            {event.location ??
                                                'Lokasi belum ditentukan'}{' '}
                                            · {event.participants_count} peserta
                                        </p>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </section>

                <section className="grid gap-6 lg:grid-cols-2">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                        <div className="mb-3 flex items-center justify-between">
                            <h3 className="text-base font-semibold text-slate-900">
                                Agenda 7 Hari Ke Depan
                            </h3>
                            <Link
                                href="/events"
                                className="text-xs font-semibold text-blue-700 hover:underline"
                            >
                                Lihat Semua
                            </Link>
                        </div>
                        {upcoming_events.length === 0 ? (
                            <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                                Belum ada agenda kegiatan dalam 7 hari ke depan.
                            </p>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {upcoming_events.map((event) => (
                                    <div
                                        key={event.id}
                                        className="flex items-start justify-between gap-3 py-3"
                                    >
                                        <div>
                                            <p className="text-sm font-medium text-slate-900">
                                                {event.title}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {event.start_at} ·{' '}
                                                {event.location ?? '-'}
                                            </p>
                                        </div>
                                        <Badge variant="slate">
                                            {event.event_type}
                                        </Badge>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                        <div className="mb-3 flex items-center justify-between">
                            <h3 className="text-base font-semibold text-slate-900">
                                Surat Masuk Terbaru
                            </h3>
                            <Link
                                href="/incoming-letters"
                                className="text-xs font-semibold text-blue-700 hover:underline"
                            >
                                Lihat Semua
                            </Link>
                        </div>
                        {recent_incoming.length === 0 ? (
                            <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                                Belum ada surat masuk terverifikasi.
                            </p>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {recent_incoming.map((letter) => (
                                    <Link
                                        key={letter.id}
                                        href={`/incoming-letters/${letter.id}`}
                                        className="flex items-start justify-between gap-3 py-3 transition hover:bg-slate-50"
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium text-slate-900">
                                                {letter.subject ??
                                                    '(Tanpa Perihal)'}
                                            </p>
                                            <p className="truncate text-xs text-slate-500">
                                                {letter.agenda_number} ·{' '}
                                                {letter.sender}
                                            </p>
                                        </div>
                                        <UrgencyBadge
                                            urgency={letter.urgency}
                                        />
                                    </Link>
                                ))}
                            </div>
                        )}
                    </div>
                </section>
            </div>
        </AppLayout>
    );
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
                {value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{hint}</p>
        </>
    );

    if (href) {
        return (
            <Link
                href={href}
                className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-300 hover:bg-blue-50/40"
            >
                {body}
            </Link>
        );
    }

    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            {body}
        </div>
    );
}
