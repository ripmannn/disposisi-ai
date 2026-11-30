import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Pagination } from '@/components/Pagination';
import { DispositionStatusBadge, UrgencyBadge } from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import type { Disposition, Paginated, SharedPageProps } from '@/types';

export default function DispositionsIndex({
    dispositions,
    filters,
    statusOptions,
}: {
    dispositions: Paginated<Disposition>;
    filters: { search: string; status: string };
    statusOptions: string[];
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canCreate = auth.permissions.includes('dispositions.create');
    const canDelete = auth.permissions.includes('dispositions.delete');

    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);

    function applyFilters() {
        router.get(
            '/dispositions',
            { search, status },
            { preserveState: true },
        );
    }

    return (
        <AppLayout
            title="Disposisi Surat"
            subtitle="Penerusan instruksi pimpinan, status tindak lanjut, dan generate lembar disposisi DOCX"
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
                                <th className="px-4 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {dispositions.data.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={5}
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
                                        <td className="space-x-2 px-4 py-3 text-right whitespace-nowrap">
                                            <Link
                                                href={`/dispositions/${disp.id}`}
                                                className="text-xs font-semibold text-blue-700 hover:underline"
                                            >
                                                Detail / DOCX
                                            </Link>
                                            {canDelete && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (
                                                            confirm(
                                                                `Hapus disposisi ${disp.disposition_number}?`,
                                                            )
                                                        ) {
                                                            router.delete(
                                                                `/dispositions/${disp.id}`,
                                                            );
                                                        }
                                                    }}
                                                    className="text-xs font-semibold text-rose-600 hover:underline"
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
        </AppLayout>
    );
}
