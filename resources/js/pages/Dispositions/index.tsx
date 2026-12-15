import { Head, Link, router, usePage } from '@inertiajs/react';
import { Eye, Pencil, Trash, ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { Pagination } from '@/components/Pagination';
import {
    Badge,
    DispositionStageBadge,
    UrgencyBadge,
} from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import type { Disposition, Paginated, SharedPageProps } from '@/types';

type TeamOption = {
    id: number;
    division_name: string;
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
    dispositions_count?: number;
};

export default function DispositionsIndex({
    dispositions,
    filters,
    statusOptions,
    stageOptions,
    teamOptions,
    canSeeAll,
    teamSummary,
    disposableLetters,
}: {
    dispositions: Paginated<Disposition>;
    filters: { search: string; status: string; stage: string; team: string };
    statusOptions: string[];
    stageOptions: { value: string; label: string }[];
    teamOptions: TeamOption[];
    canSeeAll: boolean;
    teamSummary: TeamSummary[];
    disposableLetters: DisposableLetter[];
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canCreate = auth.permissions.includes('dispositions.create');
    const canEdit = auth.permissions.includes('dispositions.update');
    const canDelete = auth.permissions.includes('dispositions.delete');

    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [stage, setStage] = useState(filters.stage);
    const [team, setTeam] = useState(filters.team);
    const [deleteTarget, setDeleteTarget] = useState<Disposition | null>(null);
    const [deleting, setDeleting] = useState(false);

    const teamNameById = new Map(
        teamOptions.map((t) => [t.id, t.division_name] as const),
    );

    function applyFilters() {
        router.get(
            '/dispositions',
            { search, status, stage, team },
            { preserveState: true },
        );
    }

    function filterByTeam(id: number) {
        setTeam(String(id));
        router.get(
            '/dispositions',
            { search, status, stage, team: String(id) },
            { preserveState: true },
        );
    }

    return (
        <AppLayout
            title="Disposisi Surat"
            subtitle="Alur disposisi: Kepala Biro → Sekretaris → Ketua Tim, status tahap, dan lembar disposisi DOCX"
            actions={
                canCreate && (
                    <Link
                        href="/dispositions/create"
                        className="rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 sm:text-sm"
                    >
                        + Buat Disposisi
                    </Link>
                )
            }
        >
            <Head title="Disposisi" />

            <div className="mb-4 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                    placeholder="Cari nomor disposisi, perihal surat, pengirim..."
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                    <option value="">Semua Status</option>
                    {statusOptions.map((s) => (
                        <option key={s} value={s}>
                            {s}
                        </option>
                    ))}
                </select>
                <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                    <option value="">Semua Tahap</option>
                    {stageOptions.map((s) => (
                        <option key={s.value} value={s.value}>
                            {s.label}
                        </option>
                    ))}
                </select>
                {canSeeAll && (
                    <select
                        value={team}
                        onChange={(e) => setTeam(e.target.value)}
                        className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    >
                        <option value="">Semua Tim</option>
                        {teamOptions.map((t) => (
                            <option key={t.id} value={t.id}>
                                {t.division_name}
                            </option>
                        ))}
                    </select>
                )}
                <button
                    type="button"
                    onClick={applyFilters}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                >
                    Filter
                </button>
            </div>

            {disposableLetters.length > 0 && (
                <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">
                            Surat Siap Didisposisi
                        </h3>
                        <span className="text-xs text-slate-500">
                            Klik surat untuk langsung memberi disposisi
                        </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                        {disposableLetters.map((letter) =>
                            (letter.dispositions_count ?? 0) > 0 ? (
                                <div
                                    key={letter.id}
                                    className="flex items-center justify-between gap-3 py-2.5"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-slate-900">
                                            {letter.subject ??
                                                '(Tanpa perihal)'}
                                        </p>
                                        <p className="truncate text-xs text-slate-500">
                                            {letter.agenda_number} ·{' '}
                                            {letter.sender}
                                        </p>
                                    </div>
                                    <Badge variant="emerald">
                                        Sudah didisposisi
                                    </Badge>
                                </div>
                            ) : (
                                <Link
                                    key={letter.id}
                                    href={`/dispositions/create?incoming_letter_id=${letter.id}`}
                                    className="flex items-center justify-between gap-3 py-2.5 transition hover:bg-slate-50"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-slate-900">
                                            {letter.subject ??
                                                '(Tanpa perihal)'}
                                        </p>
                                        <p className="truncate text-xs text-slate-500">
                                            {letter.agenda_number} ·{' '}
                                            {letter.sender} ·{' '}
                                            {letter.letter_number}
                                        </p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2">
                                        <UrgencyBadge
                                            urgency={letter.urgency}
                                        />
                                        <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                                            Beri Disposisi
                                            <ArrowUpRight className="h-3.5 w-3.5" />
                                        </span>
                                    </div>
                                </Link>
                            ),
                        )}
                    </div>
                </div>
            )}

            {canSeeAll && team === '' && teamSummary.length > 0 && (
                <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="mb-2 flex items-center justify-between">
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
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50"
                            >
                                <span className="max-w-[18rem] truncate">
                                    {t.division}
                                </span>
                                <span className="rounded-full bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                                    {t.total}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
                            <tr>
                                <th className="px-4 py-3">No. Disposisi</th>
                                <th className="px-4 py-3">
                                    Surat Masuk Terkait
                                </th>
                                <th className="px-4 py-3">Penerima</th>
                                <th className="px-4 py-3">Tahap</th>
                                <th className="px-4 py-3">Tim</th>
                                <th className="px-4 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {dispositions.data.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={6}
                                        className="px-4 py-8 text-center text-sm text-slate-500"
                                    >
                                        Belum ada data disposisi.
                                    </td>
                                </tr>
                            ) : (
                                dispositions.data.map((disp) => (
                                    <tr
                                        key={disp.id}
                                        className="hover:bg-slate-50"
                                    >
                                        <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap text-blue-800">
                                            {disp.disposition_number}
                                        </td>
                                        <td className="px-4 py-3">
                                            <p className="font-medium text-slate-900">
                                                {disp.incoming_letter
                                                    ?.subject ?? '-'}
                                            </p>
                                            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                                                <span>
                                                    {
                                                        disp.incoming_letter
                                                            ?.letter_number
                                                    }
                                                </span>
                                                <span>·</span>
                                                <span>
                                                    {
                                                        disp.incoming_letter
                                                            ?.sender
                                                    }
                                                </span>
                                                {disp.incoming_letter
                                                    ?.urgency && (
                                                    <UrgencyBadge
                                                        urgency={
                                                            disp.incoming_letter
                                                                .urgency
                                                        }
                                                    />
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-xs text-slate-700">
                                            {disp.recipients
                                                ?.map((r) => r.user?.name)
                                                .filter(Boolean)
                                                .join(', ') || '-'}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <DispositionStageBadge
                                                stage={disp.stage}
                                            />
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
                                        <td className="px-4 py-3 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5">
                                                <Link
                                                    href={`/dispositions/${disp.id}`}
                                                    title="Detail / DOCX"
                                                    aria-label="Detail / DOCX"
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700 transition hover:bg-blue-100"
                                                >
                                                    <Eye className="h-4 w-4" />
                                                </Link>
                                                {canEdit && (
                                                    <Link
                                                        href={`/dispositions/${disp.id}/edit`}
                                                        title="Ubah"
                                                        aria-label="Ubah"
                                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-800 transition hover:bg-amber-100"
                                                    >
                                                        <Pencil className="h-4 w-4" />
                                                    </Link>
                                                )}
                                                {canDelete && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setDeleteTarget(
                                                                disp,
                                                            )
                                                        }
                                                        title="Hapus"
                                                        aria-label="Hapus"
                                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100"
                                                    >
                                                        <Trash className="h-4 w-4" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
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
