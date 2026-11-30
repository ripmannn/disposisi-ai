import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import { Pagination } from '@/components/Pagination';
import { Badge } from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import type { Paginated, User } from '@/types';

export default function Employees({
    employees,
    filters,
}: {
    employees: Paginated<User>;
    filters: { search: string };
}) {
    const [search, setSearch] = useState(filters.search);

    return (
        <AppLayout
            title="Data Pegawai"
            subtitle="Daftar pegawai internal penerima disposisi dan peserta kegiatan"
        >
            <Head title="Data Pegawai" />

            <div className="mb-4 flex gap-2">
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            router.get(
                                '/master/employees',
                                { search },
                                { preserveState: true },
                            );
                        }
                    }}
                    placeholder="Cari nama, NIP, jabatan, atau unit..."
                    className="w-full max-w-md rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                />
                <button
                    type="button"
                    onClick={() =>
                        router.get(
                            '/master/employees',
                            { search },
                            { preserveState: true },
                        )
                    }
                    className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white"
                >
                    Cari
                </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
                        <tr>
                            <th className="px-4 py-3">NIP</th>
                            <th className="px-4 py-3">Nama & Email</th>
                            <th className="px-4 py-3">Jabatan / Unit</th>
                            <th className="px-4 py-3">Role</th>
                            <th className="px-4 py-3">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {employees.data.map((emp) => (
                            <tr key={emp.id}>
                                <td className="px-4 py-3 font-mono text-xs text-slate-700">
                                    {emp.employee_id ?? '-'}
                                </td>
                                <td className="px-4 py-3">
                                    <p className="font-medium text-slate-900">
                                        {emp.name}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        {emp.email}
                                    </p>
                                </td>
                                <td className="px-4 py-3">
                                    <p className="text-slate-800">
                                        {emp.position ?? '-'}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        {emp.unit ?? '-'}
                                    </p>
                                </td>
                                <td className="px-4 py-3">
                                    <div className="flex flex-wrap gap-1">
                                        {emp.roles.map((r) => (
                                            <Badge key={r.id} variant="blue">
                                                {r.name}
                                            </Badge>
                                        ))}
                                    </div>
                                </td>
                                <td className="px-4 py-3">
                                    <Badge
                                        variant={
                                            emp.is_active ? 'emerald' : 'rose'
                                        }
                                    >
                                        {emp.is_active ? 'Aktif' : 'Nonaktif'}
                                    </Badge>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <Pagination
                    links={employees.links}
                    from={employees.from}
                    to={employees.to}
                    total={employees.total}
                />
            </div>
        </AppLayout>
    );
}
