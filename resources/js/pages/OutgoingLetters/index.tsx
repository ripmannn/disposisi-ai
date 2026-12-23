import { Head, Link, router, usePage } from '@inertiajs/react';
import { perPageQuery } from '@/lib/pagination';
import { formatDate } from '@/lib/format';
import { SelectMenu } from '@/components/SelectMenu';
import { Eye, Pencil, Trash } from 'lucide-react';
import { useState, useRef } from 'react';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { Pagination } from '@/components/Pagination';
import { Badge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { LoadingIndicator } from '@/components/Skeleton';
import AppLayout from '@/layouts/AppLayout';
import { cn } from '@/lib/utils';
import { useListLoading } from '@/lib/useListLoading';
import type {
    Classification,
    ManuscriptType,
    OutgoingLetter,
    Paginated,
    SharedPageProps,
} from '@/types';

export default function OutgoingLettersIndex({
    letters,
    filters,
    classifications,
    manuscriptTypes,
}: {
    letters: Paginated<OutgoingLetter>;
    filters: {
        search: string;
        classification_id: string | number;
        manuscript_type_id: string | number;
        date_from: string;
        date_to: string;
    };
    classifications: Classification[];
    manuscriptTypes: ManuscriptType[];
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canCreate = auth.permissions.includes('outgoing_letters.create');
    const canEdit = auth.permissions.includes('outgoing_letters.update');
    const canExport = auth.permissions.includes(
        'outgoing_letters.import_export',
    );
    const canDelete = auth.permissions.includes('outgoing_letters.delete');

    const [search, setSearch] = useState(filters.search);
    const loading = useListLoading('/outgoing-letters');
    const [classificationId, setClassificationId] = useState(
        String(filters.classification_id),
    );
    const [manuscriptTypeId, setManuscriptTypeId] = useState(
        String(filters.manuscript_type_id),
    );
    const [deleteTarget, setDeleteTarget] = useState<OutgoingLetter | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);

    function applyFilters() {
        router.get(
            '/outgoing-letters',
            {
                search,
                classification_id: classificationId,
                manuscript_type_id: manuscriptTypeId,
                ...perPageQuery(),
            },
            { preserveState: true },
        );
    }

    function resetFilters() {
        setSearch('');
        setClassificationId('');
        setManuscriptTypeId('');
        router.get(
            '/outgoing-letters',
            { ...perPageQuery() },
            { preserveState: true },
        );
    }

    const searchTimer = useRef<number | null>(null);

    function onSearchChange(value: string) {
        setSearch(value);

        if (searchTimer.current !== null) {
            window.clearTimeout(searchTimer.current);
        }

        searchTimer.current = window.setTimeout(() => {
            router.get(
                '/outgoing-letters',
                {
                    search: value,
                    classification_id: classificationId,
                    manuscript_type_id: manuscriptTypeId,
                    ...perPageQuery(),
                },
                { preserveState: true },
            );
        }, 400);
    }

    const hasActiveFilters = Boolean(
        filters.search ||
        filters.classification_id ||
        filters.manuscript_type_id ||
        filters.date_from ||
        filters.date_to,
    );

    const emptyState = hasActiveFilters ? (
        <EmptyState filtered onResetFilters={resetFilters} />
    ) : (
        <EmptyState
            title="Belum ada surat keluar"
            description="Buat surat keluar untuk mendapatkan nomor surat otomatis sesuai klasifikasi arsip."
            action={
                canCreate
                    ? {
                          label: '+ Buat Surat Keluar',
                          href: '/outgoing-letters/create',
                      }
                    : undefined
            }
        />
    );

    return (
        <AppLayout
            title="Surat Keluar"
            subtitle="Penomoran surat otomatis berbasis klasifikasi arsip dan pengarsipan surat keluar"
            actions={
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    {canExport && (
                        <a
                            href="/api/outgoing-letters/export"
                            className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:min-h-9"
                        >
                            Ekspor Excel
                        </a>
                    )}
                    {canCreate && (
                        <Link
                            href="/outgoing-letters/create"
                            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 sm:min-h-9 sm:flex-none sm:text-sm"
                        >
                            + Ambil Nomor Baru
                        </Link>
                    )}
                </div>
            }
        >
            <Head title="Surat Keluar" />

            <div className="mb-4 grid grid-cols-1 gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4">
                <input
                    type="text"
                    value={search}
                    onChange={(e) => onSearchChange(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                    placeholder="Cari nomor surat, tujuan, perihal..."
                    className="min-h-11 w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm sm:min-h-10"
                />
                <SelectMenu
                    value={manuscriptTypeId}
                    onChange={setManuscriptTypeId}
                    placeholder="Semua Jenis Naskah"
                    className="w-full min-w-0"
                    options={[
                        { value: '', label: 'Semua Jenis Naskah' },
                        ...manuscriptTypes.map((m) => ({
                            value: String(m.id),
                            label: `${m.code} - ${m.name}`,
                        })),
                    ]}
                />
                <SelectMenu
                    value={classificationId}
                    onChange={setClassificationId}
                    placeholder="Semua Klasifikasi"
                    className="w-full min-w-0"
                    options={[
                        { value: '', label: 'Semua Klasifikasi' },
                        ...classifications.map((c) => ({
                            value: String(c.id),
                            label: `${c.code} - ${c.name}`,
                        })),
                    ]}
                />
                <button
                    type="button"
                    onClick={applyFilters}
                    className="min-h-11 w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 sm:min-h-10"
                >
                    Filter
                </button>
                {(search || classificationId || manuscriptTypeId) && (
                    <button
                        type="button"
                        onClick={resetFilters}
                        className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:min-h-10"
                    >
                        Reset
                    </button>
                )}
            </div>

            <div className="mb-2 flex min-h-5 justify-end px-1">
                <LoadingIndicator show={loading} />
            </div>

            <div
                aria-busy={loading}
                className={cn(
                    'hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-opacity md:block',
                    loading && 'opacity-60',
                )}
            >
                <div className="max-h-[70vh] overflow-auto">
                    <table className="table-sticky-actions min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
                            <tr>
                                <th className="px-4 py-3">Nomor Surat</th>
                                <th className="px-4 py-3">Tanggal</th>
                                <th className="px-4 py-3">Tujuan & Perihal</th>
                                <th className="px-4 py-3">
                                    Jenis / Klasifikasi
                                </th>
                                <th className="px-4 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {letters.data.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>{emptyState}</td>
                                </tr>
                            ) : (
                                letters.data.map((letter) => (
                                    <tr
                                        key={letter.id}
                                        onClick={() =>
                                            router.visit(
                                                `/outgoing-letters/${letter.id}`,
                                            )
                                        }
                                        className="cursor-pointer hover:bg-slate-50"
                                    >
                                        <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap text-blue-800">
                                            {letter.letter_number}
                                        </td>
                                        <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600">
                                            {formatDate(letter.letter_date)}
                                        </td>
                                        <td className="max-w-[220px] px-4 py-3">
                                            <p className="truncate font-medium text-slate-900">
                                                {letter.recipient}
                                            </p>
                                            <p className="truncate text-xs text-slate-500">
                                                {letter.subject}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap gap-1">
                                                <Badge variant="blue">
                                                    {
                                                        letter.manuscript_type
                                                            ?.name
                                                    }
                                                </Badge>
                                                <Badge variant="slate">
                                                    {
                                                        letter.classification
                                                            ?.code
                                                    }
                                                </Badge>
                                            </div>
                                        </td>
                                        <td
                                            className="px-4 py-3 text-right whitespace-nowrap"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <div className="inline-flex items-center gap-1.5">
                                                <Link
                                                    href={`/outgoing-letters/${letter.id}`}
                                                    title="Detail"
                                                    aria-label="Detail"
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700 transition hover:bg-blue-100 pointer-coarse:h-11 pointer-coarse:w-11"
                                                >
                                                    <Eye className="h-4 w-4" />
                                                </Link>
                                                {canEdit && (
                                                    <Link
                                                        href={`/outgoing-letters/${letter.id}/edit`}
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
                                                            setDeleteTarget(
                                                                letter,
                                                            )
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
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                <Pagination
                    links={letters.links}
                    from={letters.from}
                    to={letters.to}
                    total={letters.total}
                />
            </div>

            <div
                aria-busy={loading}
                className={cn(
                    'space-y-3 transition-opacity md:hidden',
                    loading && 'opacity-60',
                )}
            >
                {letters.data.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
                        {emptyState}
                    </div>
                ) : (
                    letters.data.map((letter) => (
                        <div
                            key={`card-${letter.id}`}
                            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-mono text-xs font-semibold text-blue-800">
                                    {letter.letter_number}
                                </span>
                                <span className="text-xs text-slate-500">
                                    {letter.letter_date}
                                </span>
                            </div>
                            <p className="mt-2 text-sm font-semibold text-slate-900">
                                {letter.recipient}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600">
                                {letter.subject}
                            </p>
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                                <Badge variant="blue">
                                    {letter.manuscript_type?.name}
                                </Badge>
                                <Badge variant="slate">
                                    {letter.classification?.code}
                                </Badge>
                            </div>
                            <div className="mt-3 flex items-center justify-end gap-2">
                                <Link
                                    href={`/outgoing-letters/${letter.id}`}
                                    title="Detail"
                                    aria-label="Detail"
                                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-700 transition hover:bg-blue-100"
                                >
                                    <Eye
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                    />
                                </Link>
                                {canEdit && (
                                    <Link
                                        href={`/outgoing-letters/${letter.id}/edit`}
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
                                        onClick={() => setDeleteTarget(letter)}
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
                    ))
                )}

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                    <Pagination
                        links={letters.links}
                        from={letters.from}
                        to={letters.to}
                        total={letters.total}
                    />
                </div>
            </div>

            <ConfirmDeleteModal
                open={deleteTarget !== null}
                title="Hapus Surat Keluar"
                itemName={
                    deleteTarget
                        ? `${deleteTarget.letter_number} - ${deleteTarget.subject}`
                        : null
                }
                description="Surat keluar yang dihapus akan dipindahkan ke arsip terhapus (soft delete)."
                processing={deleting}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => {
                    if (!deleteTarget) {
                        return;
                    }
                    setDeleting(true);
                    router.delete(`/outgoing-letters/${deleteTarget.id}`, {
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
