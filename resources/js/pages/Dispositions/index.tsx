import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { Pagination } from '@/components/Pagination';
import {
    DispositionStageBadge,
    DispositionStatusBadge,
    UrgencyBadge,
} from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import type { Disposition, Paginated, SharedPageProps } from '@/types';

export default function DispositionsIndex({
    dispositions,
    filters,
    statusOptions,
    stageOptions,
}: {
    dispositions: Paginated<Disposition>;
    filters: { search: string; status: string; stage: string };
    statusOptions: string[];
    stageOptions: { value: string; label: string }[];
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canCreate = auth.permissions.includes('dispositions.create');
    const canEdit = auth.permissions.includes('dispositions.update');
    const canDelete = auth.permissions.includes('dispositions.delete');

    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [stage, setStage] = useState(filters.stage);
    const [deleteTarget, setDeleteTarget] = useState<Disposition | null>(null);
    const [deleting, setDeleting] = useState(false);

    function applyFilters() {
        router.get(
            '/dispositions',
            { search, status, stage },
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
                <button
                    type="button"
                    onClick={applyFilters}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                >
                    Filter
                </button>
            </div>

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
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Tahap</th>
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
                                            <DispositionStatusBadge
                                                status={disp.status}
                                            />
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <DispositionStageBadge
                                                stage={disp.stage}
                                            />
                                        </td>
                                        <td className="space-x-1.5 px-4 py-3 text-right whitespace-nowrap">
                                            <Link
                                                href={`/dispositions/${disp.id}`}
                                                className="inline-flex rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                                            >
                                                Detail / DOCX
                                            </Link>
                                            {canEdit && (
                                                <Link
                                                    href={`/dispositions/${disp.id}/edit`}
                                                    className="inline-flex rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                                                >
                                                    Ubah
                                                </Link>
                                            )}
                                            {canDelete && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setDeleteTarget(disp)
                                                    }
                                                    className="inline-flex rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                                                >
                                                    Hapus
                                                </button>
                                            )}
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
