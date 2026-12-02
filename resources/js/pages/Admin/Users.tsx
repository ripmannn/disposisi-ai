import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { Pagination } from '@/components/Pagination';
import { Badge } from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import type { Paginated, RoleSummary, User } from '@/types';

export default function AdminUsers({
    users,
    roles,
    filters,
}: {
    users: Paginated<User>;
    roles: RoleSummary[];
    filters: { search: string };
}) {
    const [search, setSearch] = useState(filters.search);
    const [editing, setEditing] = useState<User | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
    const [deleting, setDeleting] = useState(false);

    const form = useForm({
        name: '',
        email: '',
        employee_id: '',
        position: '',
        unit: '',
        phone: '',
        is_active: true,
        password: '',
        role_ids: [] as number[],
    });

    function startEdit(user: User) {
        setEditing(user);
        form.setData({
            name: user.name,
            email: user.email,
            employee_id: user.employee_id ?? '',
            position: user.position ?? '',
            unit: user.unit ?? '',
            phone: user.phone ?? '',
            is_active: user.is_active,
            password: '',
            role_ids: user.roles.map((r) => r.id),
        });
    }

    function cancelEdit() {
        setEditing(null);
        form.reset();
        form.setData('is_active', true);
    }

    function toggleRole(roleId: number) {
        const exists = form.data.role_ids.includes(roleId);
        form.setData(
            'role_ids',
            exists
                ? form.data.role_ids.filter((id) => id !== roleId)
                : [...form.data.role_ids, roleId],
        );
    }

    function submit(e: React.FormEvent) {
        e.preventDefault();
        if (editing) {
            form.put(`/admin/users/${editing.id}`, {
                onSuccess: () => cancelEdit(),
            });
            return;
        }
        form.post('/admin/users', { onSuccess: () => cancelEdit() });
    }

    return (
        <AppLayout
            title="Manajemen Pengguna"
            subtitle="Kelola akun pengguna, status aktif, dan penetapan role"
        >
            <Head title="Manajemen Pengguna" />

            <div className="grid gap-6 lg:grid-cols-3">
                <div className="lg:col-span-2">
                    <div className="mb-4 flex gap-2">
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    router.get(
                                        '/admin/users',
                                        { search },
                                        { preserveState: true },
                                    );
                                }
                            }}
                            placeholder="Cari nama, email, atau NIP..."
                            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                        />
                        <button
                            type="button"
                            onClick={() =>
                                router.get(
                                    '/admin/users',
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
                                    <th className="px-4 py-3">Pengguna</th>
                                    <th className="px-4 py-3">Role</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {users.data.map((u) => (
                                    <tr key={u.id}>
                                        <td className="px-4 py-3">
                                            <p className="font-medium text-slate-900">
                                                {u.name}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {u.email}{' '}
                                                {u.employee_id
                                                    ? `· ${u.employee_id}`
                                                    : ''}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap gap-1">
                                                {u.roles.map((r) => (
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
                                                    u.is_active
                                                        ? 'emerald'
                                                        : 'rose'
                                                }
                                            >
                                                {u.is_active
                                                    ? 'Aktif'
                                                    : 'Nonaktif'}
                                            </Badge>
                                        </td>
                                        <td className="space-x-2 px-4 py-3 text-right">
                                            <button
                                                type="button"
                                                onClick={() => startEdit(u)}
                                                className="text-xs font-semibold text-blue-700 hover:underline"
                                            >
                                                Ubah
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setDeleteTarget(u)
                                                }
                                                className="text-xs font-semibold text-rose-600 hover:underline"
                                            >
                                                Hapus
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <Pagination
                            links={users.links}
                            from={users.from}
                            to={users.to}
                            total={users.total}
                        />
                    </div>
                </div>

                <form
                    onSubmit={submit}
                    className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                    <h2 className="text-base font-semibold text-slate-900">
                        {editing
                            ? `Ubah Pengguna: ${editing.name}`
                            : 'Tambah Pengguna Baru'}
                    </h2>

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
                                    form.setData('employee_id', e.target.value)
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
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
                        </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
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
                        </div>
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                            Kata Sandi {editing ? '(opsional saat ubah)' : ''}
                        </label>
                        <input
                            type="password"
                            required={!editing}
                            value={form.data.password}
                            onChange={(e) =>
                                form.setData('password', e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                        {form.errors.password && (
                            <p className="mt-1 text-xs text-rose-600">
                                {form.errors.password}
                            </p>
                        )}
                    </div>

                    <div>
                        <p className="mb-1.5 text-xs font-medium text-slate-600">
                            Role Pengguna
                        </p>
                        <div className="space-y-1.5 rounded-xl border border-slate-200 p-2.5">
                            {roles.map((r) => (
                                <label
                                    key={r.id}
                                    className="flex items-center gap-2 text-sm text-slate-700"
                                >
                                    <input
                                        type="checkbox"
                                        checked={form.data.role_ids.includes(
                                            r.id,
                                        )}
                                        onChange={() => toggleRole(r.id)}
                                    />
                                    {r.name}
                                </label>
                            ))}
                        </div>
                        {form.errors.role_ids && (
                            <p className="mt-1 text-xs text-rose-600">
                                {form.errors.role_ids}
                            </p>
                        )}
                    </div>

                    <label className="flex items-center gap-2 text-sm text-slate-700">
                        <input
                            type="checkbox"
                            checked={form.data.is_active}
                            onChange={(e) =>
                                form.setData('is_active', e.target.checked)
                            }
                        />
                        Akun Aktif
                    </label>

                    <div className="flex gap-2 pt-2">
                        <button
                            type="submit"
                            disabled={form.processing}
                            className="flex-1 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                        >
                            {editing ? 'Simpan Perubahan' : 'Buat Pengguna'}
                        </button>
                        {editing && (
                            <button
                                type="button"
                                onClick={cancelEdit}
                                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            >
                                Batal
                            </button>
                        )}
                    </div>
                </form>
            </div>

            <ConfirmDeleteModal
                open={deleteTarget !== null}
                title="Hapus Pengguna"
                itemName={
                    deleteTarget
                        ? `${deleteTarget.name} (${deleteTarget.email})`
                        : null
                }
                description="Akun pengguna ini akan dihapus dari sistem dan tidak dapat masuk lagi."
                processing={deleting}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => {
                    if (!deleteTarget) {
                        return;
                    }
                    setDeleting(true);
                    router.delete(`/admin/users/${deleteTarget.id}`, {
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
