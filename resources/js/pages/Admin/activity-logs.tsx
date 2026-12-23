import { Head, router } from '@inertiajs/react';
import { perPageQuery } from '@/lib/pagination';
import { formatDateTime } from '@/lib/format';
import { SelectMenu } from '@/components/SelectMenu';
import { useState } from 'react';
import { Pagination } from '@/components/Pagination';
import { Badge } from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import type { Paginated } from '@/types';

type ActivityItem = {
    id: number;
    action: string;
    module: string;
    record_id: number | null;
    description: string | null;
    ip_address: string | null;
    created_at: string;
    user?: { id: number; name: string; email: string } | null;
};

export default function ActivityLogs({
    logs,
    modules,
    actions,
    filters,
}: {
    logs: Paginated<ActivityItem>;
    modules: string[];
    actions: string[];
    filters: { module: string; action: string; search: string };
}) {
    const [search, setSearch] = useState(filters.search);
    const [moduleFilter, setModuleFilter] = useState(filters.module);
    const [actionFilter, setActionFilter] = useState(filters.action);

    function applyFilter() {
        router.get(
            '/admin/activity-logs',
            {
                search,
                module: moduleFilter,
                action: actionFilter,
                ...perPageQuery(),
            },
            { preserveState: true },
        );
    }

    return (
        <AppLayout
            title="Activity Log"
            subtitle="Audit trail seluruh aktivitas keamanan, persuratan, dan AI"
        >
            <Head title="Activity Log" />

            <div className="mb-4 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && applyFilter()}
                    placeholder="Cari deskripsi atau nama pengguna..."
                    className="min-h-11 min-w-0 flex-1 basis-full rounded-xl border border-slate-300 px-3 py-2 text-sm sm:min-h-10 sm:basis-auto"
                />
                <SelectMenu
                    value={moduleFilter}
                    onChange={setModuleFilter}
                    placeholder="Semua Modul"
                    className="w-full sm:w-44"
                    options={[
                        { value: '', label: 'Semua Modul' },
                        ...modules.map((m) => ({ value: m, label: m })),
                    ]}
                />
                <SelectMenu
                    value={actionFilter}
                    onChange={setActionFilter}
                    placeholder="Semua Aksi"
                    className="w-full sm:w-40"
                    options={[
                        { value: '', label: 'Semua Aksi' },
                        ...actions.map((a) => ({ value: a, label: a })),
                    ]}
                />
                <button
                    type="button"
                    onClick={applyFilter}
                    className="min-h-11 w-full rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 sm:min-h-10 sm:w-auto"
                >
                    Filter
                </button>
            </div>

            <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:block">
                <div className="max-h-[70vh] overflow-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
                            <tr>
                                <th className="px-4 py-3">Waktu</th>
                                <th className="px-4 py-3">Pengguna</th>
                                <th className="px-4 py-3">Modul / Aksi</th>
                                <th className="px-4 py-3">Keterangan</th>
                                <th className="px-4 py-3">IP</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {logs.data.map((log) => (
                                <tr key={log.id}>
                                    <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600">
                                        {formatDateTime(log.created_at)}
                                    </td>
                                    <td className="px-4 py-3">
                                        <p className="font-medium text-slate-900">
                                            {log.user?.name ?? 'Sistem'}
                                        </p>
                                        <p className="text-xs text-slate-500">
                                            {log.user?.email ?? '-'}
                                        </p>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex flex-wrap gap-1">
                                            <Badge variant="slate">
                                                {log.module}
                                            </Badge>
                                            <Badge
                                                variant={
                                                    log.action ===
                                                    'ai_extraction_skipped'
                                                        ? 'rose'
                                                        : 'blue'
                                                }
                                            >
                                                {log.action}
                                            </Badge>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-slate-700">
                                        {log.description ?? '-'}
                                    </td>
                                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                                        {log.ip_address ?? '-'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <Pagination
                    links={logs.links}
                    from={logs.from}
                    to={logs.to}
                    total={logs.total}
                />
            </div>

            <div className="space-y-3 md:hidden">
                {logs.data.map((log) => (
                    <div
                        key={`card-${log.id}`}
                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs text-slate-500">
                                {formatDateTime(log.created_at)}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500">
                                {log.ip_address ?? '-'}
                            </span>
                        </div>
                        <p className="mt-1.5 text-sm font-semibold text-slate-900">
                            {log.user?.name ?? 'Sistem'}
                        </p>
                        <p className="text-xs text-slate-500">
                            {log.user?.email ?? '-'}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1">
                            <Badge variant="slate">{log.module}</Badge>
                            <Badge
                                variant={
                                    log.action === 'ai_extraction_skipped'
                                        ? 'rose'
                                        : 'blue'
                                }
                            >
                                {log.action}
                            </Badge>
                        </div>
                        <p className="mt-2 text-xs break-words text-slate-700">
                            {log.description ?? '-'}
                        </p>
                    </div>
                ))}
                {logs.data.length === 0 && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 shadow-xs">
                        Belum ada log aktivitas.
                    </div>
                )}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                    <Pagination
                        links={logs.links}
                        from={logs.from}
                        to={logs.to}
                        total={logs.total}
                    />
                </div>
            </div>
        </AppLayout>
    );
}
