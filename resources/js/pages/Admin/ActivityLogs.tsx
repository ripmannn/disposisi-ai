import { Head, router } from '@inertiajs/react';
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
            { search, module: moduleFilter, action: actionFilter },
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
                    placeholder="Cari deskripsi atau nama pengguna..."
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                    value={moduleFilter}
                    onChange={(e) => setModuleFilter(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                    <option value="">Semua Modul</option>
                    {modules.map((m) => (
                        <option key={m} value={m}>
                            {m}
                        </option>
                    ))}
                </select>
                <select
                    value={actionFilter}
                    onChange={(e) => setActionFilter(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                    <option value="">Semua Aksi</option>
                    {actions.map((a) => (
                        <option key={a} value={a}>
                            {a}
                        </option>
                    ))}
                </select>
                <button
                    type="button"
                    onClick={applyFilter}
                    className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
                >
                    Filter
                </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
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
                                    {new Date(log.created_at).toLocaleString(
                                        'id-ID',
                                    )}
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
                <Pagination
                    links={logs.links}
                    from={logs.from}
                    to={logs.to}
                    total={logs.total}
                />
            </div>
        </AppLayout>
    );
}
