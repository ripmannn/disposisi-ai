import { Head, useForm, usePage } from '@inertiajs/react';
import { UnsavedGuard } from '@/lib/confirm';
import { ConfirmForm } from '@/components/ConfirmForm';
import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { Pagination } from '@/components/Pagination';
import { Badge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { SearchInput } from '@/components/SearchInput';
import AppLayout from '@/layouts/AppLayout';
import { useDebouncedSearch } from '@/lib/useDebouncedSearch';
import type { Paginated, SharedPageProps, User } from '@/types';

export default function Employees({
    employees,
    filters,
}: {
    employees: Paginated<User>;
    filters: { search: string };
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const actor = auth.user;
    const isSuperAdmin =
        actor?.roles.some((r) => r.slug === 'super_admin') ?? false;
    const isAdmin = actor?.roles.some((r) => r.slug === 'admin') ?? false;
    const canManage =
        (isSuperAdmin || isAdmin) && auth.permissions.includes('master.manage');

    const { search, onSearchChange, submitSearch, clearSearch } =
        useDebouncedSearch('/master/employees', filters.search);
    const emptyState = filters.search ? (
        <EmptyState filtered onResetFilters={clearSearch} />
    ) : (
        <EmptyState
            title="Belum ada data pegawai"
            description="Data pegawai akan tampil di sini setelah ditambahkan."
        />
    );
    const [editing, setEditing] = useState<User | null>(null);

    const form = useForm({
        name: '',
        email: '',
        employee_id: '',
        position: '',
        unit: '',
        phone: '',
        is_active: true,
    });

    function startEdit(emp: User) {
        setEditing(emp);
        form.clearErrors();
        form.setData({
            name: emp.name,
            email: emp.email,
            employee_id: emp.employee_id ?? '',
            position: emp.position ?? '',
            unit: emp.unit ?? '',
            phone: emp.phone ?? '',
            is_active: emp.is_active,
        });
    }

    function cancelEdit() {
        setEditing(null);
        form.clearErrors();
        form.reset();
    }

    function submit(e: React.FormEvent) {
        e.preventDefault();
        if (!editing) {
            return;
        }
        form.put(`/master/employees/${editing.id}`, {
            preserveScroll: true,
            onSuccess: () => cancelEdit(),
        });
    }

    return (
        <AppLayout
            title="Data Pegawai"
            subtitle="Daftar pegawai internal penerima disposisi dan peserta kegiatan"
        >
            <Head title="Data Pegawai" />
            <UnsavedGuard dirty={form.isDirty} />

            <SearchInput
                value={search}
                onChange={onSearchChange}
                onSubmit={submitSearch}
                onClear={clearSearch}
                placeholder="Cari nama, email, NIP, jabatan, atau unit..."
                className="mb-4 sm:max-w-md"
            />

            <div className="grid gap-6 lg:grid-cols-3">
                <div className={editing ? 'lg:col-span-2' : 'lg:col-span-3'}>
                    <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:block">
                        <div className="max-h-[70vh] overflow-auto">
                            <table className="table-sticky-actions min-w-full divide-y divide-slate-200 text-sm">
                                <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">NIP</th>
                                        <th className="px-4 py-3">
                                            Nama & Email
                                        </th>
                                        <th className="px-4 py-3">
                                            Jabatan / Unit
                                        </th>
                                        <th className="px-4 py-3">Role</th>
                                        <th className="px-4 py-3">Status</th>
                                        {canManage && (
                                            <th className="px-4 py-3 text-right">
                                                Aksi
                                            </th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {employees.data.length === 0 && (
                                        <tr>
                                            <td colSpan={canManage ? 6 : 5}>
                                                {emptyState}
                                            </td>
                                        </tr>
                                    )}
                                    {employees.data.map((emp) => {
                                        const targetIsSuperAdmin =
                                            emp.roles.some(
                                                (r) => r.slug === 'super_admin',
                                            );
                                        const canEditRow =
                                            canManage &&
                                            (isSuperAdmin ||
                                                !targetIsSuperAdmin);

                                        return (
                                            <tr
                                                key={emp.id}
                                                className={
                                                    editing?.id === emp.id
                                                        ? 'bg-blue-50/40'
                                                        : ''
                                                }
                                            >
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
                                                    {emp.phone && (
                                                        <p className="text-xs text-slate-400">
                                                            {emp.phone}
                                                        </p>
                                                    )}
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
                                                            <Badge
                                                                key={r.id}
                                                                variant="blue"
                                                            >
                                                                {r.name}
                                                            </Badge>
                                                        ))}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge
                                                        variant={
                                                            emp.is_active
                                                                ? 'emerald'
                                                                : 'rose'
                                                        }
                                                    >
                                                        {emp.is_active
                                                            ? 'Aktif'
                                                            : 'Nonaktif'}
                                                    </Badge>
                                                </td>
                                                {canManage && (
                                                    <td className="px-4 py-3 text-right">
                                                        {canEditRow ? (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    startEdit(
                                                                        emp,
                                                                    )
                                                                }
                                                                title="Ubah"
                                                                aria-label="Ubah"
                                                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-800 transition hover:bg-amber-100 pointer-coarse:h-11 pointer-coarse:w-11"
                                                            >
                                                                <Pencil className="h-4 w-4" />
                                                            </button>
                                                        ) : (
                                                            <span className="text-xs text-slate-400">
                                                                -
                                                            </span>
                                                        )}
                                                    </td>
                                                )}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <Pagination
                            links={employees.links}
                            from={employees.from}
                            to={employees.to}
                            total={employees.total}
                        />
                    </div>

                    <div className="space-y-3 md:hidden">
                        {employees.data.length === 0 && (
                            <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
                                {emptyState}
                            </div>
                        )}
                        {employees.data.map((emp) => {
                            const targetIsSuperAdmin = emp.roles.some(
                                (r) => r.slug === 'super_admin',
                            );
                            const canEditRow =
                                canManage &&
                                (isSuperAdmin || !targetIsSuperAdmin);

                            return (
                                <div
                                    key={`card-${emp.id}`}
                                    className={`rounded-2xl border bg-white p-4 shadow-xs ${
                                        editing?.id === emp.id
                                            ? 'border-blue-400 bg-blue-50/30'
                                            : 'border-slate-200'
                                    }`}
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-semibold text-slate-900">
                                                {emp.name}
                                            </p>
                                            <p className="truncate text-xs text-slate-500">
                                                {emp.email}
                                            </p>
                                        </div>
                                        <Badge
                                            variant={
                                                emp.is_active
                                                    ? 'emerald'
                                                    : 'rose'
                                            }
                                        >
                                            {emp.is_active
                                                ? 'Aktif'
                                                : 'Nonaktif'}
                                        </Badge>
                                    </div>
                                    <dl className="mt-2.5 space-y-1 text-xs">
                                        <div className="flex gap-2">
                                            <dt className="w-16 shrink-0 text-slate-400">
                                                NIP
                                            </dt>
                                            <dd className="font-mono text-slate-700">
                                                {emp.employee_id ?? '-'}
                                            </dd>
                                        </div>
                                        <div className="flex gap-2">
                                            <dt className="w-16 shrink-0 text-slate-400">
                                                Jabatan
                                            </dt>
                                            <dd className="text-slate-700">
                                                {emp.position ?? '-'}
                                                {emp.unit
                                                    ? ` · ${emp.unit}`
                                                    : ''}
                                            </dd>
                                        </div>
                                    </dl>
                                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex flex-wrap gap-1">
                                            {emp.roles.map((r) => (
                                                <Badge
                                                    key={r.id}
                                                    variant="blue"
                                                >
                                                    {r.name}
                                                </Badge>
                                            ))}
                                        </div>
                                        {canEditRow && (
                                            <button
                                                type="button"
                                                onClick={() => startEdit(emp)}
                                                aria-label={`Ubah ${emp.name}`}
                                                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-800 transition hover:bg-amber-100"
                                            >
                                                <Pencil
                                                    className="h-4 w-4"
                                                    aria-hidden="true"
                                                />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs empty:hidden">
                            <Pagination
                                links={employees.links}
                                from={employees.from}
                                to={employees.to}
                                total={employees.total}
                            />
                        </div>
                    </div>
                </div>

                {canManage && editing && (
                    <ConfirmForm
                        onConfirm={submit}
                        className="h-fit space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div>
                                <h2 className="text-base font-semibold text-slate-900">
                                    Ubah Data Pegawai
                                </h2>
                                <p className="text-xs text-slate-500">
                                    {editing.name}
                                </p>
                            </div>
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-600">
                                Nama Lengkap
                            </label>
                            <input
                                type="text"
                                required
                                value={form.data.name}
                                onChange={(e) =>
                                    form.setData('name', e.target.value)
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                            {form.errors.name && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {form.errors.name}
                                </p>
                            )}
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-600">
                                Email
                            </label>
                            <input
                                type="email"
                                required
                                value={form.data.email}
                                onChange={(e) =>
                                    form.setData('email', e.target.value)
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                            {form.errors.email && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {form.errors.email}
                                </p>
                            )}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-600">
                                    NIP / ID Pegawai
                                </label>
                                <input
                                    type="text"
                                    value={form.data.employee_id}
                                    onChange={(e) =>
                                        form.setData(
                                            'employee_id',
                                            e.target.value,
                                        )
                                    }
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
                                />
                                {form.errors.employee_id && (
                                    <p className="mt-1 text-xs text-rose-600">
                                        {form.errors.employee_id}
                                    </p>
                                )}
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-600">
                                    Telepon
                                </label>
                                <input
                                    type="text"
                                    value={form.data.phone}
                                    onChange={(e) =>
                                        form.setData('phone', e.target.value)
                                    }
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                                {form.errors.phone && (
                                    <p className="mt-1 text-xs text-rose-600">
                                        {form.errors.phone}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-600">
                                Jabatan
                            </label>
                            <input
                                type="text"
                                value={form.data.position}
                                onChange={(e) =>
                                    form.setData('position', e.target.value)
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                            {form.errors.position && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {form.errors.position}
                                </p>
                            )}
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-600">
                                Unit Kerja
                            </label>
                            <input
                                type="text"
                                value={form.data.unit}
                                onChange={(e) =>
                                    form.setData('unit', e.target.value)
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                            {form.errors.unit && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {form.errors.unit}
                                </p>
                            )}
                        </div>

                        <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
                            <input
                                type="checkbox"
                                className="h-4 w-4"
                                checked={form.data.is_active}
                                onChange={(e) =>
                                    form.setData('is_active', e.target.checked)
                                }
                            />
                            Pegawai Aktif
                        </label>
                        {form.errors.is_active && (
                            <p className="text-xs text-rose-600">
                                {form.errors.is_active}
                            </p>
                        )}

                        <div className="flex gap-2 pt-2">
                            <button
                                type="submit"
                                disabled={form.processing}
                                className="min-h-11 flex-1 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 sm:min-h-10"
                            >
                                {form.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan Perubahan'}
                            </button>
                            <button
                                type="button"
                                onClick={cancelEdit}
                                className="min-h-11 rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-50 sm:min-h-10"
                            >
                                Batal
                            </button>
                        </div>
                    </ConfirmForm>
                )}
            </div>
        </AppLayout>
    );
}
