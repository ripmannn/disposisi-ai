import { Head, Link, router, useHttp, usePage } from '@inertiajs/react';
import { ConfirmForm } from '@/components/ConfirmForm';
import { Eye, Pencil, Trash } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { Pagination } from '@/components/Pagination';
import {
    Badge,
    ExtractionStatusBadge,
    LetterStatusBadge,
    UrgencyBadge,
} from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import type { IncomingLetter, Paginated, SharedPageProps } from '@/types';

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
            { search, urgency, status, date_from: dateFrom, date_to: dateTo },
            { preserveState: true },
        );
    }

    function resetFilters() {
        setSearch('');
        setUrgency('');
        setStatus('');
        setDateFrom('');
        setDateTo('');
        router.get('/incoming-letters', {}, { preserveState: true });
    }

    function submitImport(e: React.FormEvent) {
        e.preventDefault();
        setImportMessage(null);
        void importHttp.post('/api/incoming-letters/import', {
            onSuccess: (response: unknown) => {
                const res = response as { message?: string };
                setImportMessage(res.message ?? 'Impor berhasil.');
                setShowImport(false);
                router.reload();
            },
        });
    }

    return (
        <AppLayout
            title="Surat Masuk"
            subtitle="Pencatatan, ekstraksi dokumen AI, verifikasi draft, dan arsip surat masuk"
            actions={
                <div className="flex flex-wrap items-center gap-2">
                    {canImportExport && (
                        <>
                            <button
                                type="button"
                                onClick={() => setShowImport((v) => !v)}
                                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Impor Excel/CSV
                            </button>
                            <a
                                href="/api/incoming-letters/export"
                                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Ekspor Excel
                            </a>
                        </>
                    )}
                    {canCreate && (
                        <Link
                            href="/incoming-letters/create"
                            className="rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 sm:text-sm"
                        >
                            + Tambah Surat Masuk
                        </Link>
                    )}
                </div>
            }
        >
            <Head title="Surat Masuk" />

            {filters.awaiting_disposition && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    <span>
                        Menampilkan{' '}
                        <strong>surat final yang menunggu disposisi</strong>.
                    </span>
                    <Link
                        href="/incoming-letters"
                        className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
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
                    className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50/60 p-4"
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
                        className="text-xs text-slate-700"
                    />
                    <span className="text-xs text-slate-500">
                        Kolom: nomor_surat, tanggal_surat, tanggal_terima,
                        asal_surat, perihal, urgensi
                    </span>
                    <button
                        type="submit"
                        disabled={importHttp.processing}
                        className="rounded-xl bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                        {importHttp.processing
                            ? 'Mengimpor...'
                            : 'Unggah & Impor'}
                    </button>
                </ConfirmForm>
            )}

            <div className="mb-4 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-12">
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                    placeholder="Cari no. agenda, no. surat, pengirim, perihal..."
                    className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2 lg:col-span-6"
                />
                <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value)}
                    className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm lg:col-span-3"
                >
                    <option value="">Semua Urgensi</option>
                    {urgencyOptions.map((u) => (
                        <option key={u} value={u}>
                            {u}
                        </option>
                    ))}
                </select>
                <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm lg:col-span-3"
                >
                    <option value="">Semua Status</option>
                    {statusOptions.map((s) => (
                        <option key={s} value={s}>
                            {s}
                        </option>
                    ))}
                </select>
                <div className="flex min-w-0 items-center gap-2 lg:col-span-4">
                    <span className="shrink-0 text-xs font-medium text-slate-500">
                        Dari
                    </span>
                    <input
                        type="date"
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                        className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                        title="Dari tanggal"
                        aria-label="Dari tanggal"
                    />
                </div>
                <div className="flex min-w-0 items-center gap-2 lg:col-span-4">
                    <span className="shrink-0 text-xs font-medium text-slate-500">
                        Sampai
                    </span>
                    <input
                        type="date"
                        value={dateTo}
                        onChange={(e) => setDateTo(e.target.value)}
                        className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                        title="Sampai tanggal"
                        aria-label="Sampai tanggal"
                    />
                </div>
                <div className="flex min-w-0 items-center justify-end gap-2 sm:col-span-2 lg:col-span-4">
                    {(search || urgency || status || dateFrom || dateTo) && (
                        <button
                            type="button"
                            onClick={resetFilters}
                            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                        >
                            Reset
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={applyFilters}
                        className="w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 sm:w-auto lg:flex-1"
                    >
                        Terapkan Filter
                    </button>
                </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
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
                                    <td
                                        colSpan={8}
                                        className="px-4 py-8 text-center text-sm text-slate-500"
                                    >
                                        Belum ada data surat masuk yang sesuai
                                        filter.
                                    </td>
                                </tr>
                            ) : (
                                letters.data.map((letter) => (
                                    <tr
                                        key={letter.id}
                                        className="hover:bg-slate-50"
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
                                            {letter.letter_date ?? '-'}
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
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap gap-1">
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
                                        <td className="px-4 py-3 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5">
                                                <Link
                                                    href={`/incoming-letters/${letter.id}`}
                                                    title="Detail"
                                                    aria-label="Detail"
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700 transition hover:bg-blue-100"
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
                                                                letter,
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
                    links={letters.links}
                    from={letters.from}
                    to={letters.to}
                    total={letters.total}
                />
            </div>

            <ConfirmDeleteModal
                open={deleteTarget !== null}
                title="Hapus Surat Masuk"
                itemName={
                    deleteTarget
                        ? `${deleteTarget.agenda_number ?? `#${deleteTarget.id}`} — ${deleteTarget.subject ?? '(Tanpa Perihal)'}`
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
