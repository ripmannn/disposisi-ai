import { Head, Link, router, usePage } from '@inertiajs/react';
import { perPageQuery } from '@/lib/pagination';
import { Eye, Pencil, Trash, ArrowUpRight, BellRing } from 'lucide-react';
import { useState, useRef } from 'react';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { EmptyState } from '@/components/EmptyState';
import { LoadingIndicator } from '@/components/Skeleton';
import { Pagination } from '@/components/Pagination';
import { SelectMenu } from '@/components/SelectMenu';
import {
    Badge,
    DispositionStageBadge,
    UrgencyBadge,
} from '@/components/StatusBadge';
import { SearchInput } from '@/components/SearchInput';
import AppLayout from '@/layouts/AppLayout';
import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/format';
import { myRecipient, teamProgress } from '@/lib/dispositionProgress';
import { useListLoading } from '@/lib/useListLoading';
import type { Disposition, Paginated, SharedPageProps } from '@/types';

type TeamOption = {
    id: number;
    division_name: string;
    members: string[];
};

type TeamSummary = {
    id: number;
    division: string;
    total: number;
    awaiting_team: number;
    done: number;
};

type DisposableLetter = {
    id: number;
    agenda_number: string | null;
    letter_number: string | null;
    sender: string | null;
    subject: string | null;
    urgency: string;
    received_date: string | null;
};

export default function DispositionsIndex({
    dispositions,
    filters,
    actionCount,
    stageOptions,
    teamOptions,
    canSeeAll,
    tabMode,
    teamSummary,
    disposableLetters,
}: {
    dispositions: Paginated<Disposition>;
    filters: { search: string; stage: string; team: string; action: boolean };
    actionCount: number;
    stageOptions: { value: string; label: string }[];
    teamOptions: TeamOption[];
    canSeeAll: boolean;
    tabMode: 'disposisi' | 'acc';
    teamSummary: TeamSummary[];
    disposableLetters: DisposableLetter[];
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canEdit = auth.permissions.includes('dispositions.update');
    const canDelete = auth.permissions.includes('dispositions.delete');

    const [search, setSearch] = useState(filters.search);
    const [stage, setStage] = useState(filters.stage);
    const [team, setTeam] = useState(filters.team);
    const loading = useListLoading('/dispositions');
    const [tab, setTab] = useState<'all' | 'belum' | 'sudah'>('all');
    const [deleteTarget, setDeleteTarget] = useState<Disposition | null>(null);
    const [deleting, setDeleting] = useState(false);

    const isAccMode = tabMode === 'acc';
    const showAwaiting = !isAccMode && tab !== 'sudah';
    // Mode ACC (Ketua Tim): "sudah/belum" mengikuti ACC milik user sendiri,
    // bukan tahap disposisi (yang baru "done" setelah SEMUA Ketua Tim ACC).
    const iAccepted = (d: Disposition) =>
        myRecipient(d, auth.user?.id)?.status === 'completed';
    const dispositionsToShow = isAccMode
        ? dispositions.data.filter((d) =>
              tab === 'belum'
                  ? !iAccepted(d)
                  : tab === 'sudah'
                    ? iAccepted(d)
                    : true,
          )
        : tab === 'belum'
          ? []
          : dispositions.data;
    const tabs = isAccMode
        ? ([
              ['all', 'Semua'],
              ['belum', 'Belum ACC'],
              ['sudah', 'Sudah ACC'],
          ] as const)
        : ([
              ['all', 'Semua'],
              ['belum', 'Belum disposisi'],
              ['sudah', 'Sudah disposisi'],
          ] as const);

    const teamNameById = new Map(
        teamOptions.map((t) => [t.id, t.division_name] as const),
    );
    const teamMembersById = new Map(
        teamOptions.map((t) => [t.id, t.members] as const),
    );

    /**
     * Penerima disposisi: bila sudah diteruskan pakai daftar penerima aktual,
     * bila belum pakai anggota tim tujuan yang dipilih Kepala Biro.
     */
    function recipientNames(disp: Disposition): string[] {
        const actual = (disp.recipients ?? [])
            .map((r) => r.user?.name)
            .filter((name): name is string => Boolean(name));

        if (actual.length > 0) {
            return actual;
        }

        const planned = (disp.forward_entry_ids ?? []).flatMap(
            (id) => teamMembersById.get(id) ?? [],
        );

        return [...new Set(planned)];
    }

    function renderRecipients(disp: Disposition) {
        const actual = disp.recipients ?? [];

        // Sudah diteruskan: tampilkan status ACC tiap Ketua Tim.
        if (actual.length > 0) {
            return (
                <ul className="space-y-0.5">
                    {actual.map((r) => (
                        <li
                            key={r.id}
                            className={
                                r.status === 'completed'
                                    ? 'text-emerald-700'
                                    : 'text-slate-700'
                            }
                        >
                            {r.status === 'completed' ? '✓ ' : '○ '}
                            {r.user?.name ?? '-'}
                        </li>
                    ))}
                </ul>
            );
        }

        const names = recipientNames(disp);

        if (names.length === 0) {
            return '-';
        }

        return (
            <ul className="space-y-0.5">
                {names.map((name) => (
                    <li key={name}>{name}</li>
                ))}
            </ul>
        );
    }

    type Query = {
        search: string;
        stage: string;
        team: string;
        action: boolean;
    };

    function visit(overrides: Partial<Query> = {}) {
        const q: Query = {
            search,
            stage,
            team,
            action: filters.action,
            ...overrides,
        };

        router.get(
            '/dispositions',
            {
                search: q.search,
                stage: q.stage,
                team: q.team,
                ...(q.action ? { action: 1 } : {}),
                ...perPageQuery(),
            },
            { preserveState: true },
        );
    }

    function applyFilters() {
        visit();
    }

    const searchTimer = useRef<number | null>(null);

    function onSearchChange(value: string) {
        setSearch(value);

        if (searchTimer.current !== null) {
            window.clearTimeout(searchTimer.current);
        }

        searchTimer.current = window.setTimeout(() => {
            visit({ search: value });
        }, 400);
    }

    function filterByTeam(id: number) {
        setTeam(String(id));
        visit({ team: String(id) });
    }

    function resetFilters() {
        setSearch('');
        setStage('');
        setTeam('');
        setTab('all');
        visit({ search: '', stage: '', team: '', action: false });
    }

    const hasActiveFilters =
        filters.search !== '' ||
        filters.stage !== '' ||
        filters.team !== '' ||
        filters.action ||
        tab !== 'all';

    // Kepala Biro: surat yang belum didisposisi juga termasuk tugasnya.
    const pendingForMe = actionCount + disposableLetters.length;

    const emptyState = filters.action ? (
        <EmptyState
            title="Tidak ada yang menunggu tindakan Anda"
            description="Semua disposisi untuk Anda sudah ditindaklanjuti."
            action={{
                label: 'Tampilkan semua disposisi',
                onClick: () => visit({ action: false }),
            }}
        />
    ) : hasActiveFilters ? (
        <EmptyState filtered onResetFilters={resetFilters} />
    ) : (
        <EmptyState
            title="Belum ada disposisi"
            description={
                isAccMode
                    ? 'Disposisi yang diteruskan Sekretaris kepada Anda akan muncul di sini.'
                    : 'Disposisi dibuat Kepala Biro dari surat masuk yang sudah final.'
            }
        />
    );

    return (
        <AppLayout
            title="Disposisi Surat"
            subtitle="Alur disposisi: Kepala Biro → Sekretaris → Ketua Tim, status tahap, dan lembar disposisi DOCX"
        >
            <Head title="Disposisi" />

            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <SearchInput
                    value={search}
                    onChange={onSearchChange}
                    onSubmit={applyFilters}
                    onClear={() => onSearchChange('')}
                    placeholder="Cari nomor disposisi, perihal surat, pengirim..."
                    className="flex-1 basis-full sm:basis-auto"
                />
                <SelectMenu
                    value={stage}
                    onChange={setStage}
                    placeholder="Semua Tahap"
                    className="w-full sm:w-56"
                    options={stageOptions.map((s) => ({
                        value: s.value,
                        label: s.label,
                    }))}
                />
                {canSeeAll && (
                    <SelectMenu
                        value={team}
                        onChange={setTeam}
                        placeholder="Semua Tim"
                        className="w-full sm:w-72"
                        options={teamOptions.map((t) => ({
                            value: String(t.id),
                            label: t.division_name,
                        }))}
                    />
                )}
                <button
                    type="button"
                    onClick={applyFilters}
                    className="min-h-11 w-full shrink-0 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 sm:min-h-10 sm:w-auto"
                >
                    Terapkan Filter
                </button>
                {hasActiveFilters && (
                    <button
                        type="button"
                        onClick={resetFilters}
                        className="min-h-11 w-full shrink-0 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:min-h-10 sm:w-auto"
                    >
                        Reset
                    </button>
                )}
            </div>

            {(pendingForMe > 0 || filters.action) && (
                <button
                    type="button"
                    onClick={() => visit({ action: !filters.action })}
                    aria-pressed={filters.action}
                    className={cn(
                        'mb-4 flex min-h-11 w-full items-center gap-3 rounded-2xl border px-4 py-2.5 text-left text-sm transition',
                        filters.action
                            ? 'border-amber-400 bg-amber-100 text-amber-900'
                            : 'border-amber-200 bg-amber-50 text-amber-900 hover:border-amber-300 hover:bg-amber-100',
                    )}
                >
                    <BellRing
                        className="h-4 w-4 shrink-0 text-amber-700"
                        aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                        <span className="font-semibold">
                            {pendingForMe} menunggu tindakan Anda
                        </span>
                        <span className="hidden text-xs text-amber-800 sm:inline">
                            {' '}
                            ·{' '}
                            {filters.action
                                ? 'Hanya menampilkan yang perlu Anda tindak lanjuti'
                                : 'Klik untuk menampilkan hanya yang ini'}
                        </span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-amber-800 underline-offset-2 hover:underline">
                        {filters.action ? 'Tampilkan semua' : 'Tampilkan'}
                    </span>
                </button>
            )}

            {canSeeAll && team === '' && teamSummary.length > 0 && (
                <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
                        <h3 className="text-sm font-semibold text-slate-900">
                            Jumlah Disposisi per Tim
                        </h3>
                        <span className="text-xs text-slate-500">
                            Klik untuk memfilter
                        </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {teamSummary.map((t) => (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => filterByTeam(t.id)}
                                className="inline-flex min-h-10 max-w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50"
                            >
                                <span className="truncate">{t.division}</span>
                                <span className="shrink-0 rounded-full bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                                    {t.total}
                                </span>
                                {t.done + t.awaiting_team > 0 && (
                                    <span
                                        title="Disposisi yang sudah diteruskan dan sudah di-ACC Ketua Tim tim ini"
                                        className={cn(
                                            'shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold ring-1',
                                            t.awaiting_team === 0
                                                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                                : 'bg-blue-50 text-blue-700 ring-blue-200',
                                        )}
                                    >
                                        ACC {t.done}/{t.done + t.awaiting_team}
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <div className="mb-3 flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
                {tabs.map(([key, label]) => (
                    <button
                        key={key}
                        type="button"
                        onClick={() => setTab(key)}
                        aria-pressed={tab === key}
                        className={cn(
                            'min-h-11 flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition sm:min-h-9 sm:flex-none sm:py-1.5',
                            tab === key
                                ? 'bg-blue-700 text-white'
                                : 'text-slate-600 hover:bg-slate-100',
                        )}
                    >
                        {label}
                    </button>
                ))}
                <span className="ml-auto px-2">
                    <LoadingIndicator show={loading} />
                </span>
            </div>

            <div
                aria-busy={loading}
                className={cn(
                    'hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-opacity lg:block',
                    loading && 'opacity-60',
                )}
            >
                <div className="max-h-[70vh] overflow-auto">
                    <table className="table-sticky-actions min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
                            <tr>
                                <th className="px-4 py-3">No. Disposisi</th>
                                <th className="min-w-48 px-4 py-3">
                                    Surat Masuk Terkait
                                </th>
                                <th className="min-w-40 px-4 py-3">
                                    Dari / Diterima
                                </th>
                                <th className="px-4 py-3">Penerima</th>
                                <th className="min-w-40 px-4 py-3">Tahap</th>
                                <th className="px-4 py-3">Tim</th>
                                <th className="px-4 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {showAwaiting &&
                                disposableLetters.map((letter) => (
                                    <tr
                                        key={`letter-${letter.id}`}
                                        onClick={() =>
                                            router.visit(
                                                `/dispositions/create?incoming_letter_id=${letter.id}`,
                                            )
                                        }
                                        title="Klik untuk memberi disposisi"
                                        className="cursor-pointer hover:bg-emerald-50"
                                    >
                                        <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap text-amber-700">
                                            Belum
                                        </td>
                                        <td className="px-4 py-3">
                                            <p className="font-medium text-slate-900">
                                                {letter.subject ?? '-'}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3 text-xs text-slate-700">
                                            <p>{letter.sender ?? '-'}</p>
                                            <p className="text-slate-400">
                                                {letter.letter_number}
                                            </p>
                                            <p className="text-slate-500">
                                                Diterima{' '}
                                                {formatDate(
                                                    letter.received_date,
                                                )}
                                            </p>
                                            {letter.urgency && (
                                                <div className="mt-1">
                                                    <UrgencyBadge
                                                        urgency={letter.urgency}
                                                    />
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-xs text-slate-400">
                                            -
                                        </td>
                                        <td className="px-4 py-3">
                                            <Badge variant="amber">
                                                Belum didisposisi
                                            </Badge>
                                        </td>
                                        <td className="px-4 py-3 text-xs text-slate-400">
                                            -
                                        </td>
                                        <td
                                            className="px-4 py-3 text-right whitespace-nowrap"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <Link
                                                href={`/dispositions/create?incoming_letter_id=${letter.id}`}
                                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                                            >
                                                Beri Disposisi
                                                <ArrowUpRight className="h-3.5 w-3.5" />
                                            </Link>
                                        </td>
                                    </tr>
                                ))}
                            {dispositionsToShow.map((disp) => (
                                <tr
                                    key={disp.id}
                                    onClick={() =>
                                        router.visit(`/dispositions/${disp.id}`)
                                    }
                                    className={cn(
                                        'cursor-pointer hover:bg-slate-50',
                                        disp.needs_my_action &&
                                            'bg-amber-50 hover:bg-amber-100',
                                    )}
                                >
                                    <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap text-blue-800">
                                        {disp.disposition_number}
                                        {disp.needs_my_action && (
                                            <span className="mt-1 block">
                                                <NeedsActionBadge />
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3">
                                        <p className="font-medium text-slate-900">
                                            {disp.incoming_letter?.subject ??
                                                '-'}
                                        </p>
                                    </td>
                                    <td className="px-4 py-3 text-xs text-slate-700">
                                        <p>
                                            {disp.incoming_letter?.sender ??
                                                '-'}
                                        </p>
                                        <p className="text-slate-400">
                                            {
                                                disp.incoming_letter
                                                    ?.letter_number
                                            }
                                        </p>
                                        {disp.incoming_letter
                                            ?.received_date && (
                                            <p className="text-slate-500">
                                                Diterima{' '}
                                                {formatDate(
                                                    disp.incoming_letter
                                                        .received_date,
                                                )}
                                            </p>
                                        )}
                                        {disp.incoming_letter?.urgency && (
                                            <div className="mt-1">
                                                <UrgencyBadge
                                                    urgency={
                                                        disp.incoming_letter
                                                            .urgency
                                                    }
                                                />
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-slate-700">
                                        {renderRecipients(disp)}
                                    </td>
                                    <td className="px-4 py-3">
                                        <DispositionStageBadge
                                            stage={disp.stage}
                                            progress={teamProgress(disp)}
                                        />
                                        {disp.completed_at && (
                                            <p className="mt-1 text-xs text-slate-500">
                                                Selesai{' '}
                                                {formatDate(disp.completed_at)}
                                            </p>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-slate-700">
                                        {disp.forward_entry_ids &&
                                        disp.forward_entry_ids.length > 0
                                            ? disp.forward_entry_ids
                                                  .map((id) =>
                                                      teamNameById.get(id),
                                                  )
                                                  .filter(Boolean)
                                                  .join(', ')
                                            : '-'}
                                    </td>
                                    <td
                                        className="px-4 py-3 text-right whitespace-nowrap"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <div className="inline-flex items-center gap-1.5">
                                            <Link
                                                href={`/dispositions/${disp.id}`}
                                                prefetch
                                                title="Detail / DOCX"
                                                aria-label="Detail / DOCX"
                                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700 transition hover:bg-blue-100 pointer-coarse:h-11 pointer-coarse:w-11"
                                            >
                                                <Eye className="h-4 w-4" />
                                            </Link>
                                            {canEdit && (
                                                <Link
                                                    href={`/dispositions/${disp.id}/edit`}
                                                    title="Ubah"
                                                    aria-label="Ubah"
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-800 transition hover:bg-amber-100 pointer-coarse:h-11 pointer-coarse:w-11"
                                                >
                                                    <Pencil className="h-4 w-4" />
                                                </Link>
                                            )}
                                            {canDelete && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setDeleteTarget(disp)
                                                    }
                                                    title="Hapus"
                                                    aria-label="Hapus"
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100 pointer-coarse:h-11 pointer-coarse:w-11"
                                                >
                                                    <Trash className="h-4 w-4" />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {(showAwaiting ? disposableLetters.length : 0) ===
                                0 &&
                                dispositionsToShow.length === 0 && (
                                    <tr>
                                        <td colSpan={7}>{emptyState}</td>
                                    </tr>
                                )}
                        </tbody>
                    </table>
                </div>
                <Pagination
                    links={dispositions.links}
                    from={dispositions.from}
                    to={dispositions.to}
                    total={dispositions.total}
                />
            </div>

            {/* Tampilan kartu untuk layar kecil (hp) */}
            <div
                aria-busy={loading}
                className={cn(
                    'space-y-3 transition-opacity lg:hidden',
                    loading && 'opacity-60',
                )}
            >
                {showAwaiting &&
                    disposableLetters.map((letter) => (
                        <div
                            key={`letter-card-${letter.id}`}
                            onClick={() =>
                                router.visit(
                                    `/dispositions/create?incoming_letter_id=${letter.id}`,
                                )
                            }
                            className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition active:bg-slate-50"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <Badge variant="amber">Belum didisposisi</Badge>
                                {letter.urgency && (
                                    <UrgencyBadge urgency={letter.urgency} />
                                )}
                            </div>
                            <p className="mt-2 font-medium text-slate-900">
                                {letter.subject ?? '-'}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                                {letter.sender} · {letter.letter_number}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                                Tgl terima: {formatDate(letter.received_date)}
                            </p>
                            <Link
                                href={`/dispositions/create?incoming_letter_id=${letter.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                            >
                                Beri Disposisi
                                <ArrowUpRight
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                />
                            </Link>
                        </div>
                    ))}

                {dispositionsToShow.map((disp) => (
                    <div
                        key={`disp-card-${disp.id}`}
                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                    >
                        {disp.needs_my_action && (
                            <div className="mb-2">
                                <NeedsActionBadge />
                            </div>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-blue-800">
                                {disp.disposition_number}
                            </span>
                            <DispositionStageBadge
                                stage={disp.stage}
                                progress={teamProgress(disp)}
                            />
                        </div>
                        <p className="mt-2 text-sm font-medium text-slate-900">
                            {disp.incoming_letter?.subject ?? '-'}
                        </p>
                        <dl className="mt-2 space-y-1 text-xs">
                            <div className="flex gap-2">
                                <dt className="w-16 shrink-0 text-slate-400">
                                    Dari
                                </dt>
                                <dd className="text-slate-700">
                                    {disp.incoming_letter?.sender ?? '-'}
                                </dd>
                            </div>
                            <div className="flex gap-2">
                                <dt className="w-16 shrink-0 text-slate-400">
                                    Tgl Terima
                                </dt>
                                <dd className="text-slate-700">
                                    {formatDate(
                                        disp.incoming_letter?.received_date,
                                    )}
                                </dd>
                            </div>
                            <div className="flex gap-2">
                                <dt className="w-16 shrink-0 text-slate-400">
                                    Penerima
                                </dt>
                                <dd className="text-slate-700">
                                    {renderRecipients(disp)}
                                </dd>
                            </div>
                            <div className="flex gap-2">
                                <dt className="w-16 shrink-0 text-slate-400">
                                    Tim
                                </dt>
                                <dd className="text-slate-700">
                                    {disp.forward_entry_ids &&
                                    disp.forward_entry_ids.length > 0
                                        ? disp.forward_entry_ids
                                              .map((id) => teamNameById.get(id))
                                              .filter(Boolean)
                                              .join(', ')
                                        : '-'}
                                </dd>
                            </div>
                            <div className="flex gap-2">
                                <dt className="w-16 shrink-0 text-slate-400">
                                    Tgl Selesai
                                </dt>
                                <dd className="text-slate-700">
                                    {formatDate(disp.completed_at)}
                                </dd>
                            </div>
                        </dl>
                        <div className="mt-3 flex items-center justify-end gap-2">
                            <Link
                                href={`/dispositions/${disp.id}`}
                                prefetch
                                title="Detail / DOCX"
                                aria-label="Detail / DOCX"
                                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-700 transition hover:bg-blue-100"
                            >
                                <Eye className="h-4 w-4" aria-hidden="true" />
                            </Link>
                            {canEdit && (
                                <Link
                                    href={`/dispositions/${disp.id}/edit`}
                                    title="Ubah"
                                    aria-label="Ubah"
                                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-800 transition hover:bg-amber-100"
                                >
                                    <Pencil
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                    />
                                </Link>
                            )}
                            {canDelete && (
                                <button
                                    type="button"
                                    onClick={() => setDeleteTarget(disp)}
                                    title="Hapus"
                                    aria-label="Hapus"
                                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100"
                                >
                                    <Trash
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                    />
                                </button>
                            )}
                        </div>
                    </div>
                ))}

                {(showAwaiting ? disposableLetters.length : 0) === 0 &&
                    dispositionsToShow.length === 0 && (
                        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
                            {emptyState}
                        </div>
                    )}

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs empty:hidden">
                    <Pagination
                        links={dispositions.links}
                        from={dispositions.from}
                        to={dispositions.to}
                        total={dispositions.total}
                    />
                </div>
            </div>

            <ConfirmDeleteModal
                open={deleteTarget !== null}
                title="Hapus Disposisi"
                itemName={deleteTarget ? deleteTarget.disposition_number : null}
                description="Disposisi beserta daftar penerimanya akan dihapus."
                processing={deleting}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => {
                    if (!deleteTarget) {
                        return;
                    }
                    setDeleting(true);
                    router.delete(`/dispositions/${deleteTarget.id}`, {
                        onFinish: () => {
                            setDeleting(false);
                            setDeleteTarget(null);
                        },
                    });
                }}
            />
        </AppLayout>
    );
}

function NeedsActionBadge() {
    return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-sans text-[11px] font-semibold text-amber-800 ring-1 ring-amber-300 ring-inset">
            <BellRing className="h-3 w-3" aria-hidden="true" />
            Perlu aksi Anda
        </span>
    );
}
