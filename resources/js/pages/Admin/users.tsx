import { Head, router, useForm, usePage } from '@inertiajs/react';
import { perPageQuery } from '@/lib/pagination';
import { UnsavedGuard } from '@/lib/confirm';
import { ConfirmForm } from '@/components/ConfirmForm';
import { Pencil, Trash } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { Pagination } from '@/components/Pagination';
import { SearchMultiSelect } from '@/components/SearchMultiSelect';
import { SendersManager } from '@/components/SendersManager';
import { Badge } from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import { cn } from '@/lib/utils';
import type {
    Paginated,
    RoleSummary,
    Sender,
    SharedPageProps,
    User,
} from '@/types';

type RosterMember = {
    id: number;
    name: string | null;
    user_id: number | null;
    sort_order: number;
};

type RosterEntry = {
    id: number;
    division_name: string;
    sort_order: number;
    is_active: boolean;
    members: RosterMember[];
};

type RosterUserOption = {
    id: number;
    name: string;
    position: string | null;
    unit: string | null;
};

type Tab = 'users' | 'roster' | 'divisi';

export default function AdminUsers({
    users,
    roles,
    filters,
    roster,
    rosterUsers,
    senders,
}: {
    users: Paginated<User>;
    roles: RoleSummary[];
    filters: { search: string };
    roster: RosterEntry[];
    rosterUsers: RosterUserOption[];
    senders: Sender[];
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canManageMaster = auth.permissions.includes('master.manage');
    const [tab, setTab] = useState<Tab>('users');

    return (
        <AppLayout
            title="Manajemen Pengguna"
            subtitle="Kelola akun, role, daftar Diteruskan Kepada, dan divisi pada lembar disposisi"
        >
            <Head title="Manajemen Pengguna" />

            <div
                role="tablist"
                aria-label="Bagian manajemen pengguna"
                className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200"
            >
                <TabButton
                    active={tab === 'users'}
                    onClick={() => setTab('users')}
                >
                    Pengguna
                </TabButton>
                <TabButton
                    active={tab === 'roster'}
                    onClick={() => setTab('roster')}
                >
                    Diteruskan Kepada
                </TabButton>
                <TabButton
                    active={tab === 'divisi'}
                    onClick={() => setTab('divisi')}
                >
                    Divisi &amp; Singkatan
                </TabButton>
            </div>

            {tab === 'users' ? (
                <UsersTab users={users} roles={roles} filters={filters} />
            ) : tab === 'roster' ? (
                <RosterTab roster={roster} rosterUsers={rosterUsers} />
            ) : (
                <SendersManager senders={senders} canManage={canManageMaster} />
            )}
        </AppLayout>
    );
}

function TabButton({
    active,
    onClick,
    children,
}: {
    active: boolean;
    onClick: () => void;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            role="tab"
            aria-selected={active}
            onClick={onClick}
            className={cn(
                '-mb-px min-h-11 shrink-0 border-b-2 px-4 py-2 text-sm font-semibold whitespace-nowrap transition',
                active
                    ? 'border-blue-700 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-700',
            )}
        >
            {children}
        </button>
    );
}

function UsersTab({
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
        <>
            <UnsavedGuard dirty={form.isDirty} />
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
                                        { search, ...perPageQuery() },
                                        { preserveState: true },
                                    );
                                }
                            }}
                            placeholder="Cari nama, email, atau NIP..."
                            className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm sm:min-h-10"
                        />
                        <button
                            type="button"
                            onClick={() =>
                                router.get(
                                    '/admin/users',
                                    { search, ...perPageQuery() },
                                    { preserveState: true },
                                )
                            }
                            className="min-h-11 shrink-0 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 sm:min-h-10"
                        >
                            Cari
                        </button>
                    </div>

                    <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:block">
                        <div className="max-h-[70vh] overflow-auto">
                            <table className="table-sticky-actions min-w-full divide-y divide-slate-200 text-sm">
                                <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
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
                                            <td className="px-4 py-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            startEdit(u)
                                                        }
                                                        title="Ubah"
                                                        aria-label="Ubah"
                                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-800 transition hover:bg-amber-100 pointer-coarse:h-11 pointer-coarse:w-11"
                                                    >
                                                        <Pencil
                                                            className="h-4 w-4"
                                                            aria-hidden="true"
                                                        />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setDeleteTarget(u)
                                                        }
                                                        title="Hapus"
                                                        aria-label="Hapus"
                                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100 pointer-coarse:h-11 pointer-coarse:w-11"
                                                    >
                                                        <Trash
                                                            className="h-4 w-4"
                                                            aria-hidden="true"
                                                        />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <Pagination
                            links={users.links}
                            from={users.from}
                            to={users.to}
                            total={users.total}
                        />
                    </div>

                    <div className="space-y-3 md:hidden">
                        {users.data.map((u) => (
                            <div
                                key={`card-${u.id}`}
                                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold text-slate-900">
                                            {u.name}
                                        </p>
                                        <p className="truncate text-xs text-slate-500">
                                            {u.email}{' '}
                                            {u.employee_id
                                                ? `· ${u.employee_id}`
                                                : ''}
                                        </p>
                                    </div>
                                    <Badge
                                        variant={
                                            u.is_active ? 'emerald' : 'rose'
                                        }
                                    >
                                        {u.is_active ? 'Aktif' : 'Nonaktif'}
                                    </Badge>
                                </div>
                                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap gap-1">
                                        {u.roles.map((r) => (
                                            <Badge key={r.id} variant="blue">
                                                {r.name}
                                            </Badge>
                                        ))}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => startEdit(u)}
                                            aria-label={`Ubah ${u.name}`}
                                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-800 transition hover:bg-amber-100"
                                        >
                                            <Pencil
                                                className="h-4 w-4"
                                                aria-hidden="true"
                                            />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDeleteTarget(u)}
                                            aria-label={`Hapus ${u.name}`}
                                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100"
                                        >
                                            <Trash
                                                className="h-4 w-4"
                                                aria-hidden="true"
                                            />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                            <Pagination
                                links={users.links}
                                from={users.from}
                                to={users.to}
                                total={users.total}
                            />
                        </div>
                    </div>
                </div>

                <ConfirmForm
                    onConfirm={submit}
                    className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                    <h2 className="text-base font-semibold text-slate-900">
                        {editing
                            ? `Ubah Pengguna: ${editing.name}`
                            : 'Tambah Pengguna Baru'}
                    </h2>

                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                            Nama Lengkap{' '}
                            <span className="text-rose-500">*</span>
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
                            Email <span className="text-rose-500">*</span>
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
                                NIP / ID Pegawai{' '}
                                <span className="font-normal text-slate-400">
                                    (Opsional)
                                </span>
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
                                Telepon{' '}
                                <span className="font-normal text-slate-400">
                                    (Opsional)
                                </span>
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
                                Jabatan{' '}
                                <span className="font-normal text-slate-400">
                                    (Opsional)
                                </span>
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
                                Unit Kerja{' '}
                                <span className="font-normal text-slate-400">
                                    (Opsional)
                                </span>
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
                            Kata Sandi{' '}
                            {editing ? (
                                <span className="font-normal text-slate-400">
                                    (Opsional saat ubah)
                                </span>
                            ) : (
                                <span className="text-rose-500">*</span>
                            )}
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
                            Role Pengguna{' '}
                            <span className="text-rose-500">*</span>
                        </p>
                        <div className="space-y-1 rounded-xl border border-slate-200 p-2">
                            {roles.map((r) => (
                                <label
                                    key={r.id}
                                    className="flex min-h-10 items-center gap-2.5 rounded-lg px-2 py-1 text-sm text-slate-700 hover:bg-slate-50 sm:min-h-8"
                                >
                                    <input
                                        type="checkbox"
                                        className="h-4 w-4 shrink-0"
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

                    <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
                        <input
                            type="checkbox"
                            className="h-4 w-4"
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
                            className="min-h-11 flex-1 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 sm:min-h-10"
                        >
                            {editing ? 'Simpan Perubahan' : 'Buat Pengguna'}
                        </button>
                        {editing && (
                            <button
                                type="button"
                                onClick={cancelEdit}
                                className="min-h-11 rounded-xl border border-slate-300 px-3.5 py-2 text-sm hover:bg-slate-50 sm:min-h-10"
                            >
                                Batal
                            </button>
                        )}
                    </div>
                </ConfirmForm>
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
        </>
    );
}

function RosterTab({
    roster,
    rosterUsers,
}: {
    roster: RosterEntry[];
    rosterUsers: RosterUserOption[];
}) {
    const [editing, setEditing] = useState<RosterEntry | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<RosterEntry | null>(null);
    const [deleting, setDeleting] = useState(false);

    const form = useForm<{
        division_name: string;
        is_active: boolean;
        sort_order: string;
        member_user_ids: number[];
    }>({
        division_name: '',
        is_active: true,
        sort_order: '',
        member_user_ids: [],
    });

    function startEdit(entry: RosterEntry) {
        setEditing(entry);
        form.setData({
            division_name: entry.division_name,
            is_active: entry.is_active,
            sort_order: String(entry.sort_order),
            member_user_ids: entry.members
                .map((m) => m.user_id)
                .filter((id): id is number => id !== null),
        });
    }

    function cancelEdit() {
        setEditing(null);
        form.reset();
        form.setData('is_active', true);
    }

    function submit(e: React.FormEvent) {
        e.preventDefault();
        if (editing) {
            form.put(`/admin/roster/${editing.id}`, {
                onSuccess: () => cancelEdit(),
            });
            return;
        }
        form.post('/admin/roster', { onSuccess: () => cancelEdit() });
    }

    function move(entry: RosterEntry, direction: 'up' | 'down') {
        router.patch(
            `/admin/roster/${entry.id}/move`,
            { direction },
            { preserveScroll: true },
        );
    }

    const memberOptions = rosterUsers.map((u) => ({
        value: u.id,
        label: u.name,
        hint: [u.position, u.unit].filter(Boolean).join(' · ') || undefined,
    }));

    return (
        <div className="grid gap-6 lg:grid-cols-3">
            <UnsavedGuard dirty={form.isDirty} />
            <div className="lg:col-span-2">
                <p className="mb-3 text-sm text-slate-600">
                    Daftar ini tampil berurutan pada kolom{' '}
                    <strong>Diteruskan kepada</strong> di lembar disposisi.
                    Nomor mengikuti urutan baris di bawah.
                </p>

                <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:block">
                    <div className="max-h-[70vh] overflow-auto">
                        <table className="table-sticky-actions min-w-full divide-y divide-slate-200 text-sm">
                            <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
                                <tr>
                                    <th className="px-4 py-3">No</th>
                                    <th className="px-4 py-3">
                                        Divisi / Bidang
                                    </th>
                                    <th className="px-4 py-3">Nama Pegawai</th>
                                    <th className="px-4 py-3 text-right">
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {roster.map((entry, index) => (
                                    <tr
                                        key={entry.id}
                                        className={cn(
                                            !entry.is_active && 'opacity-50',
                                        )}
                                    >
                                        <td className="px-4 py-3 font-semibold text-slate-900">
                                            {entry.sort_order}
                                        </td>
                                        <td className="px-4 py-3 text-slate-800">
                                            {entry.division_name}
                                            {!entry.is_active && (
                                                <Badge variant="slate">
                                                    nonaktif
                                                </Badge>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-slate-600">
                                            {entry.members
                                                .map((m) => m.name)
                                                .filter(Boolean)
                                                .join(', ') || (
                                                <span className="text-slate-400">
                                                    -
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        move(entry, 'up')
                                                    }
                                                    disabled={index === 0}
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-30 pointer-coarse:h-11 pointer-coarse:w-11"
                                                    aria-label="Naikkan urutan"
                                                >
                                                    ↑
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        move(entry, 'down')
                                                    }
                                                    disabled={
                                                        index ===
                                                        roster.length - 1
                                                    }
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-30 pointer-coarse:h-11 pointer-coarse:w-11"
                                                    aria-label="Turunkan urutan"
                                                >
                                                    ↓
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        startEdit(entry)
                                                    }
                                                    title="Ubah"
                                                    aria-label="Ubah"
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-800 transition hover:bg-amber-100 pointer-coarse:h-11 pointer-coarse:w-11"
                                                >
                                                    <Pencil
                                                        className="h-4 w-4"
                                                        aria-hidden="true"
                                                    />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setDeleteTarget(entry)
                                                    }
                                                    title="Hapus"
                                                    aria-label="Hapus"
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100 pointer-coarse:h-11 pointer-coarse:w-11"
                                                >
                                                    <Trash
                                                        className="h-4 w-4"
                                                        aria-hidden="true"
                                                    />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {roster.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={4}
                                            className="px-4 py-8 text-center text-sm text-slate-500"
                                        >
                                            Belum ada baris. Tambahkan di panel
                                            sebelah.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="space-y-3 md:hidden">
                    {roster.map((entry, index) => (
                        <div
                            key={`card-${entry.id}`}
                            className={cn(
                                'rounded-2xl border border-slate-200 bg-white p-4 shadow-xs',
                                !entry.is_active && 'opacity-60',
                            )}
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-sm font-bold text-slate-900">
                                    #{entry.sort_order} · {entry.division_name}
                                </span>
                                {!entry.is_active && (
                                    <Badge variant="slate">nonaktif</Badge>
                                )}
                            </div>
                            <p className="mt-1.5 text-xs text-slate-600">
                                {entry.members
                                    .map((m) => m.name)
                                    .filter(Boolean)
                                    .join(', ') || 'Belum ada anggota'}
                            </p>
                            <div className="mt-3 flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => move(entry, 'up')}
                                    disabled={index === 0}
                                    aria-label={`Naikkan ${entry.division_name}`}
                                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-30"
                                >
                                    ↑
                                </button>
                                <button
                                    type="button"
                                    onClick={() => move(entry, 'down')}
                                    disabled={index === roster.length - 1}
                                    aria-label={`Turunkan ${entry.division_name}`}
                                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-30"
                                >
                                    ↓
                                </button>
                                <button
                                    type="button"
                                    onClick={() => startEdit(entry)}
                                    aria-label={`Ubah ${entry.division_name}`}
                                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-800 transition hover:bg-amber-100"
                                >
                                    <Pencil
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                    />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDeleteTarget(entry)}
                                    aria-label={`Hapus ${entry.division_name}`}
                                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100"
                                >
                                    <Trash
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                    />
                                </button>
                            </div>
                        </div>
                    ))}
                    {roster.length === 0 && (
                        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 shadow-xs">
                            Belum ada baris. Tambahkan pada formulir di bawah.
                        </div>
                    )}
                </div>
            </div>

            <ConfirmForm
                onConfirm={submit}
                className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
                <h2 className="text-base font-semibold text-slate-900">
                    {editing
                        ? `Ubah Baris: ${editing.division_name}`
                        : 'Tambah Baris Baru'}
                </h2>

                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                        Nomor Urut
                    </label>
                    <input
                        type="number"
                        min={1}
                        value={form.data.sort_order}
                        onChange={(e) =>
                            form.setData('sort_order', e.target.value)
                        }
                        placeholder="Kosong = otomatis (paling bawah)"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <p className="mt-1 text-xs text-slate-500">
                        Nomor ini tampil (dan dilingkari) di lembar disposisi.
                        Harus unik antar baris.
                    </p>
                    {form.errors.sort_order && (
                        <p className="mt-1 text-xs text-rose-600">
                            {form.errors.sort_order}
                        </p>
                    )}
                </div>

                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                        Divisi / Bidang
                    </label>
                    <input
                        type="text"
                        required
                        value={form.data.division_name}
                        onChange={(e) =>
                            form.setData('division_name', e.target.value)
                        }
                        placeholder="Contoh: Mutasi 1"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    {form.errors.division_name && (
                        <p className="mt-1 text-xs text-rose-600">
                            {form.errors.division_name}
                        </p>
                    )}
                </div>

                <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                        Nama Pegawai (bisa lebih dari satu)
                    </label>
                    <SearchMultiSelect
                        options={memberOptions}
                        selected={form.data.member_user_ids}
                        onChange={(ids) => form.setData('member_user_ids', ids)}
                        placeholder="Cari nama pegawai..."
                        emptyText="Tidak ada pengguna aktif."
                        error={form.errors.member_user_ids}
                    />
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
                    Tampilkan di lembar disposisi
                </label>

                <div className="flex gap-2 pt-2">
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="min-h-11 flex-1 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 sm:min-h-10"
                    >
                        {editing ? 'Simpan Perubahan' : 'Tambah Baris'}
                    </button>
                    {editing && (
                        <button
                            type="button"
                            onClick={cancelEdit}
                            className="min-h-11 rounded-xl border border-slate-300 px-3.5 py-2 text-sm hover:bg-slate-50 sm:min-h-10"
                        >
                            Batal
                        </button>
                    )}
                </div>
            </ConfirmForm>

            <ConfirmDeleteModal
                open={deleteTarget !== null}
                title="Hapus Baris Diteruskan Kepada"
                itemName={deleteTarget?.division_name ?? null}
                description="Baris ini akan dihapus dari daftar lembar disposisi. Disposisi lama tetap menyimpan nomor yang sudah dipilih."
                processing={deleting}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => {
                    if (!deleteTarget) {
                        return;
                    }
                    setDeleting(true);
                    router.delete(`/admin/roster/${deleteTarget.id}`, {
                        onFinish: () => {
                            setDeleting(false);
                            setDeleteTarget(null);
                        },
                    });
                }}
            />
        </div>
    );
}
