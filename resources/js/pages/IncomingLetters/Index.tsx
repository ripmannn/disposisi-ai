import { Head, Link, router, useHttp, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Pagination } from '@/components/Pagination';
import {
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
    };
    urgencyOptions: string[];
    statusOptions: string[];
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canCreate = auth.permissions.includes('incoming_letters.create');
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

    const importHttp = useHttp<{ file: File | null }>({ file: null });

    function applyFilters() {
        router.get(
            '/incoming-letters',
            { search, urgency, status, date_from: dateFrom, date_to: dateTo },
            { preserveState: true },
        );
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

            {importMessage && (
                <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    {importMessage}
                </div>
            )}

            {showImport && (
                <form
                    onSubmit={submitImport}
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
                </form>
            )}

            <div className="mb-4 grid gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-6">
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                    placeholder="Cari no. agenda, no. surat, pengirim, perihal..."
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
                />
                <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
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
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                    <option value="">Semua Status</option>
                    {statusOptions.map((s) => (
                        <option key={s} value={s}>
                            {s}
                        </option>
                    ))}
                </select>
                <div className="flex gap-1.5">
                    <input
                        type="date"
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-2 py-2 text-xs"
                        title="Dari tanggal"
                    />
                    <input
                        type="date"
                        value={dateTo}
                        onChange={(e) => setDateTo(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-2 py-2 text-xs"
                        title="Sampai tanggal"
                    />
                </div>
                <button
                    type="button"
                    onClick={applyFilters}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                >
                    Terapkan Filter
                </button>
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
                                <th className="px-4 py-3">Status & AI</th>
                                <th className="px-4 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {letters.data.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={7}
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
                                        <td className="px-4 py-3">
                                            <p className="font-medium text-slate-900">
                                                {letter.sender ??
                                                    '(Belum diisi)'}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {letter.letter_number ?? '-'}
                                            </p>
                                        </td>
                                        <td className="max-w-xs px-4 py-3">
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
                                        <td className="space-x-2 px-4 py-3 text-right whitespace-nowrap">
                                            <Link
                                                href={`/incoming-letters/${letter.id}`}
                                                className="text-xs font-semibold text-blue-700 hover:underline"
                                            >
                                                Detail
                                            </Link>
                                            <Link
                                                href={`/incoming-letters/${letter.id}/edit`}
                                                className="text-xs font-semibold text-slate-700 hover:underline"
                                            >
                                                {letter.status === 'draft'
                                                    ? 'Review'
                                                    : 'Ubah'}
                                            </Link>
                                            {canDelete && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (
                                                            confirm(
                                                                `Hapus surat ${letter.agenda_number ?? letter.id}?`,
                                                            )
                                                        ) {
                                                            router.delete(
                                                                `/incoming-letters/${letter.id}`,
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
                    links={letters.links}
                    from={letters.from}
                    to={letters.to}
                    total={letters.total}
                />
            </div>
        </AppLayout>
    );
}
