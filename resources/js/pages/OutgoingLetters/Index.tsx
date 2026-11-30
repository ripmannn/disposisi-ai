import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Pagination } from '@/components/Pagination';
import { Badge } from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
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
    const canExport = auth.permissions.includes(
        'outgoing_letters.import_export',
    );
    const canDelete = auth.permissions.includes('outgoing_letters.delete');

    const [search, setSearch] = useState(filters.search);
    const [classificationId, setClassificationId] = useState(
        String(filters.classification_id),
    );
    const [manuscriptTypeId, setManuscriptTypeId] = useState(
        String(filters.manuscript_type_id),
    );

    function applyFilters() {
        router.get(
            '/outgoing-letters',
            {
                search,
                classification_id: classificationId,
                manuscript_type_id: manuscriptTypeId,
            },
            { preserveState: true },
        );
    }

    return (
        <AppLayout
            title="Surat Keluar"
            subtitle="Penomoran surat otomatis berbasis klasifikasi arsip dan pengarsipan surat keluar"
            actions={
                <div className="flex flex-wrap gap-2">
                    {canExport && (
                        <a
                            href="/api/outgoing-letters/export"
                            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                            Ekspor Excel
                        </a>
                    )}
                    {canCreate && (
                        <Link
                            href="/outgoing-letters/create"
                            className="rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 sm:text-sm"
                        >
                            + Ambil Nomor Baru
                        </Link>
                    )}
                </div>
            }
        >
            <Head title="Surat Keluar" />

            <div className="mb-4 grid gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-4">
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                    placeholder="Cari nomor surat, tujuan, perihal..."
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                    value={manuscriptTypeId}
                    onChange={(e) => setManuscriptTypeId(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                    <option value="">Semua Jenis Naskah</option>
                    {manuscriptTypes.map((m) => (
                        <option key={m.id} value={m.id}>
                            {m.code} - {m.name}
                        </option>
                    ))}
                </select>
                <select
                    value={classificationId}
                    onChange={(e) => setClassificationId(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                    <option value="">Semua Klasifikasi</option>
                    {classifications.map((c) => (
                        <option key={c.id} value={c.id}>
                            {c.code} - {c.name}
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
                                    <td
                                        colSpan={5}
                                        className="px-4 py-8 text-center text-sm text-slate-500"
                                    >
                                        Belum ada data surat keluar.
                                    </td>
                                </tr>
                            ) : (
                                letters.data.map((letter) => (
                                    <tr
                                        key={letter.id}
                                        className="hover:bg-slate-50"
                                    >
                                        <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap text-blue-800">
                                            {letter.letter_number}
                                        </td>
                                        <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600">
                                            {letter.letter_date}
                                        </td>
                                        <td className="px-4 py-3">
                                            <p className="font-medium text-slate-900">
                                                {letter.recipient}
                                            </p>
                                            <p className="text-xs text-slate-500">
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
                                        <td className="space-x-2 px-4 py-3 text-right whitespace-nowrap">
                                            <Link
                                                href={`/outgoing-letters/${letter.id}`}
                                                className="text-xs font-semibold text-blue-700 hover:underline"
                                            >
                                                Detail
                                            </Link>
                                            <Link
                                                href={`/outgoing-letters/${letter.id}/edit`}
                                                className="text-xs font-semibold text-slate-700 hover:underline"
                                            >
                                                Ubah
                                            </Link>
                                            {canDelete && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (
                                                            confirm(
                                                                `Hapus surat keluar ${letter.letter_number}?`,
                                                            )
                                                        ) {
                                                            router.delete(
                                                                `/outgoing-letters/${letter.id}`,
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
