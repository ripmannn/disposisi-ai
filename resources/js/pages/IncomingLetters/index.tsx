import { Head, Link, router, useHttp, usePage } from '@inertiajs/react';
import { perPageQuery } from '@/lib/pagination';
import { formatDate } from '@/lib/format';
import { SelectMenu } from '@/components/SelectMenu';
import { ConfirmForm } from '@/components/ConfirmForm';
import { Eye, Pencil, Trash } from 'lucide-react';
import { useState, useRef } from 'react';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { Pagination } from '@/components/Pagination';
import {
    Badge,
    ExtractionStatusBadge,
    LetterStatusBadge,
    UrgencyBadge,
} from '@/components/StatusBadge';
import { DateField } from '@/components/DateField';
import { EmptyState } from '@/components/EmptyState';
import { LoadingIndicator } from '@/components/Skeleton';
import { SearchInput } from '@/components/SearchInput';
import AppLayout from '@/layouts/AppLayout';
import { cn } from '@/lib/utils';
import { useListLoading } from '@/lib/useListLoading';
import type { IncomingLetter, Paginated, SharedPageProps } from '@/types';
import { notifyHttpError } from '@/lib/httpError';

export default function IncomingLettersIndex({
    letters,
    filters,
    urgencyOptions,
    statusOptions,
}: {
    letters: Paginated<IncomingLetter>;
    filters: {
        search: string;
        urgency: string;
        status: string;
        date_from: string;
        date_to: string;
        sender: string;
        awaiting_disposition?: boolean;
    };
    urgencyOptions: string[];
    statusOptions: string[];
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canCreate = auth.permissions.includes('incoming_letters.create');
    const canEdit = auth.permissions.includes('incoming_letters.update');
    const canImportExport = auth.permissions.includes(
        'incoming_letters.import_export',
    );
    const canDelete = auth.permissions.includes('incoming_letters.delete');

    const [search, setSearch] = useState(filters.search);
    const loading = useListLoading('/incoming-letters');
    const [urgency, setUrgency] = useState(filters.urgency);
    const [status, setStatus] = useState(filters.status);
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);
    const [showImport, setShowImport] = useState(false);
    const [importMessage, setImportMessage] = useState<string | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<IncomingLetter | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);

    const importHttp = useHttp<{ file: File | null }>({ file: null });

    function applyFilters() {
        router.get(
            '/incoming-letters',
            {
                search,
                urgency,
                status,
                date_from: dateFrom,
                date_to: dateTo,
                ...perPageQuery(),
            },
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
                '/incoming-letters',
                {
                    search: value,
                    urgency,
                    status,
                    date_from: dateFrom,
                    date_to: dateTo,
                    ...perPageQuery(),
                },
                { preserveState: true },
            );
        }, 400);
    }

    function resetFilters() {
        setSearch('');
        setUrgency('');
        setStatus('');
        setDateFrom('');
        setDateTo('');
        router.get(
            '/incoming-letters',
            { ...perPageQuery() },
            { preserveState: true },
        );
    }

    function submitImport(e: React.FormEvent) {
        e.preventDefault();
        setImportMessage(null);
        void importHttp
            .post('/api/incoming-letters/import', {
                onSuccess: (response: unknown) => {
                    const res = response as { message?: string };
                    setImportMessage(res.message ?? 'Impor berhasil.');
                    setShowImport(false);
                    router.reload();
                },
            })
            .catch(notifyHttpError);
    }

    const hasActiveFilters = Boolean(
        filters.search ||
        filters.urgency ||
        filters.status ||
        filters.date_from ||
        filters.date_to ||
        filters.sender ||
        filters.awaiting_disposition,
    );

    const emptyState = hasActiveFilters ? (
        <EmptyState filtered onResetFilters={resetFilters} />
    ) : (
        <EmptyState
            title="Belum ada surat masuk"
            description="Catat surat masuk baru, atau impor dari Excel. Gunakan unggah dokumen agar data diisi otomatis oleh AI."
            action={
                canCreate
                    ? {
                          label: '+ Tambah Surat Masuk',
                          href: '/incoming-letters/create',
                      }
                    : undefined
            }
        />
    );

    return (
        <AppLayout
            title="Surat Masuk"
            subtitle="Pencatatan, ekstraksi dokumen AI, verifikasi draft, dan arsip surat masuk"
            actions={
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    {canImportExport && (
                        <>
                            <button
                                type="button"
                                onClick={() => setShowImport((v) => !v)}
                                className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:min-h-9"
                            >
                                Impor Excel/CSV
                            </button>
                            <a
                                href="/api/incoming-letters/export"
                                className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:min-h-9"
                            >
                                Ekspor Excel
                            </a>
                        </>
                    )}
                    {canCreate && (
                        <Link
                            href="/incoming-letters/create"
                            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 sm:min-h-9 sm:flex-none sm:text-sm"
                        >
                            + Tambah Surat Masuk
                        </Link>
                    )}
                </div>
            }
        >
            <Head title="Surat Masuk" />

            {filters.awaiting_disposition && (
                <div className="mb-4 flex flex-col items-stretch justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center">
                    <span>
                        Menampilkan{' '}
                        <strong>surat final yang menunggu disposisi</strong>.
                    </span>
                    <Link
                        href="/incoming-letters"
                        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-amber-400 bg-white px-3.5 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 sm:min-h-9"
                    >
                        Tampilkan semua surat
                    </Link>
                </div>
            )}

            {importMessage && (
                <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    {importMessage}
                </div>
            )}

            {showImport && (
                <ConfirmForm
                    onConfirm={submitImport}
                    className="mb-4 flex flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50/60 p-4 sm:flex-row sm:flex-wrap sm:items-center"
                >
                    <input
                        type="file"
                        accept=".xlsx,.csv"
                        required
                        onChange={(e) =>
                            importHttp.setData(
                                'file',
                                e.target.files?.[0] ?? null,
                            )
                        }
                        className="w-full max-w-full text-xs text-slate-700 sm:w-auto"
                    />
                    <span className="text-xs text-slate-500">
                        Kolom: nomor_surat, tanggal_surat, tanggal_terima,
                        asal_surat, perihal, urgensi
                    </span>
                    <button
                        type="submit"
                        disabled={importHttp.processing}
                        className="min-h-11 w-full rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white sm:min-h-9 sm:w-auto"
                    >
                        {importHttp.processing
                            ? 'Mengimpor...'
                            : 'Unggah & Impor'}
                    </button>
                </ConfirmForm>
            )}

            <div className="mb-4 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-12">
                <SearchInput
                    value={search}
                    onChange={onSearchChange}
                    onSubmit={applyFilters}
                    onClear={() => onSearchChange('')}
                    placeholder="Cari no. agenda, no. surat, pengirim, perihal..."
                    className="w-full sm:col-span-2 lg:col-span-6"
                />
                <SelectMenu
                    value={urgency}
                    onChange={setUrgency}
                    placeholder="Semua Urgensi"
                    className="w-full min-w-0 lg:col-span-3"
                    options={[
                        { value: '', label: 'Semua Urgensi' },
                        ...urgencyOptions.map((u) => ({
                            value: u,
                            label: u,
                        })),
                    ]}
                />
                <SelectMenu
                    value={status}
                    onChange={setStatus}
                    placeholder="Semua Status"
                    className="w-full min-w-0 lg:col-span-3"
                    options={[
                        { value: '', label: 'Semua Status' },
                        ...statusOptions.map((s) => ({ value: s, label: s })),
                    ]}
                />
                <div className="flex min-w-0 items-center gap-2 lg:col-span-4">
                    <span className="w-12 shrink-0 text-xs font-medium text-slate-500 sm:w-auto">
                        Dari
                    </span>
                    <DateField
                        value={dateFrom}
                        onChange={setDateFrom}
                        ariaLabel="Dari tanggal"
                        containerClassName="w-full min-w-0"
                        className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                </div>
                <div className="flex min-w-0 items-center gap-2 lg:col-span-4">
                    <span className="w-12 shrink-0 text-xs font-medium text-slate-500 sm:w-auto">
                        Sampai
                    </span>
                    <DateField
                        value={dateTo}
                        onChange={setDateTo}
                        ariaLabel="Sampai tanggal"
                        containerClassName="w-full min-w-0"
                        className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                </div>
                <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 sm:col-span-2 lg:col-span-4">
                    {(search || urgency || status || dateFrom || dateTo) && (
                        <button
                            type="button"
                            onClick={resetFilters}
                            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:min-h-10"
                        >
                            Reset
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={applyFilters}
                        className="min-h-11 flex-1 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 sm:min-h-10 sm:flex-none lg:flex-1"
                    >
                        Terapkan Filter
                    </button>
                </div>
            </div>

            <div className="mb-2 flex min-h-5 justify-end px-1">
                <LoadingIndicator show={loading} />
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
                                <th className="px-4 py-3">No. Agenda</th>
                                <th className="px-4 py-3">
                                    Pengirim & No. Surat
                                </th>
                                <th className="px-4 py-3">Perihal</th>
                                <th className="px-4 py-3">Tgl Surat</th>
                                <th className="px-4 py-3">Urgensi</th>
                                <th className="px-4 py-3">Disposisi</th>
                                <th className="px-4 py-3">Status & AI</th>
                                <th className="px-4 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {letters.data.length === 0 ? (
                                <tr>
                                    <td colSpan={8}>{emptyState}</td>
                                </tr>
                            ) : (
                                letters.data.map((letter) => (
                                    <tr
                                        key={letter.id}
                                        onClick={() =>
                                            router.visit(
                                                `/incoming-letters/${letter.id}`,
                                            )
                                        }
                                        className="cursor-pointer hover:bg-slate-50"
                                    >
                                        <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap text-blue-800">
                                            {letter.agenda_number ?? '-'}
                                        </td>
                                        <td className="max-w-[180px] px-4 py-3">
                                            <p className="truncate font-medium text-slate-900">
                                                {letter.sender ??
                                                    '(Belum diisi)'}
                                            </p>
                                            <p className="truncate text-xs text-slate-500">
                                                {letter.letter_number ?? '-'}
                                            </p>
                                        </td>
                                        <td className="max-w-[200px] px-4 py-3">
                                            <p className="truncate font-medium text-slate-800">
                                                {letter.subject ??
                                                    '(Menunggu review draft)'}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600">
                                            {formatDate(letter.letter_date)}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <UrgencyBadge
                                                urgency={letter.urgency}
                                            />
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            {letter.status === 'draft' ? (
                                                <span className="text-xs text-slate-400">
                                                    -
                                                </span>
                                            ) : (letter.dispositions_count ??
                                                  0) > 0 ? (
                                                <Badge variant="emerald">
                                                    Sudah didisposisi
                                                </Badge>
                                            ) : (
                                                <Badge variant="amber">
                                                    Belum didisposisi
                                                </Badge>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <div className="flex flex-col items-start gap-1">
                                                <LetterStatusBadge
                                                    status={letter.status}
                                                />
                                                <ExtractionStatusBadge
                                                    status={
                                                        letter.extraction_status
                                                    }
                                                />
                                            </div>
                                        </td>
                                        <td
                                            className="px-4 py-3 text-right whitespace-nowrap"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <div className="inline-flex items-center gap-1.5">
                                                <Link
                                                    href={`/incoming-letters/${letter.id}`}
                                                    title="Detail"
                                                    aria-label="Detail"
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700 transition hover:bg-blue-100 pointer-coarse:h-11 pointer-coarse:w-11"
                                                >
                                                    <Eye className="h-4 w-4" />
                                                </Link>
                                                {canEdit && (
                                                    <Link
                                                        href={`/incoming-letters/${letter.id}/edit`}
                                                        title={
                                                            letter.status ===
                                                            'draft'
                                                                ? 'Review'
                                                                : 'Ubah'
                                                        }
                                                        aria-label={
                                                            letter.status ===
                                                            'draft'
                                                                ? 'Review'
                                                                : 'Ubah'
                                                        }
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
                    'space-y-3 transition-opacity lg:hidden',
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
                                    {letter.agenda_number ?? '-'}
                                </span>
                                <UrgencyBadge urgency={letter.urgency} />
                            </div>
                            <p className="mt-2 text-sm font-semibold break-words text-slate-900">
                                {letter.subject ?? '(Menunggu review draft)'}
                            </p>
                            <p className="mt-0.5 text-xs break-words text-slate-600">
                                {letter.sender ?? '(Belum diisi)'} ·{' '}
                                {letter.letter_number ?? '-'}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                                Tgl Surat: {letter.letter_date ?? '-'}
                            </p>
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                                <LetterStatusBadge status={letter.status} />
                                <ExtractionStatusBadge
                                    status={letter.extraction_status}
                                />
                                {letter.status !== 'draft' &&
                                    ((letter.dispositions_count ?? 0) > 0 ? (
                                        <Badge variant="emerald">
                                            Sudah didisposisi
                                        </Badge>
                                    ) : (
                                        <Badge variant="amber">
                                            Belum didisposisi
                                        </Badge>
                                    ))}
                            </div>
                            <div className="mt-3 flex items-center justify-end gap-2">
                                <Link
                                    href={`/incoming-letters/${letter.id}`}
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
                                        href={`/incoming-letters/${letter.id}/edit`}
                                        title={
                                            letter.status === 'draft'
                                                ? 'Review'
                                                : 'Ubah'
                                        }
                                        aria-label={
                                            letter.status === 'draft'
                                                ? 'Review'
                                                : 'Ubah'
                                        }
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

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs empty:hidden">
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
                title="Hapus Surat Masuk"
                itemName={
                    deleteTarget
                        ? `${deleteTarget.agenda_number ?? `#${deleteTarget.id}`} - ${deleteTarget.subject ?? '(Tanpa Perihal)'}`
                        : null
                }
                description="Surat masuk yang dihapus akan dipindahkan ke arsip terhapus (soft delete)."
                processing={deleting}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => {
                    if (!deleteTarget) {
                        return;
                    }
                    setDeleting(true);
                    router.delete(`/incoming-letters/${deleteTarget.id}`, {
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
