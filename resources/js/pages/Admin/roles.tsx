import { Head, useForm } from '@inertiajs/react';
import { UnsavedGuard } from '@/lib/confirm';
import { ConfirmForm } from '@/components/ConfirmForm';
import { useState } from 'react';
import { Badge } from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';

type RoleItem = {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    users_count: number;
    permission_ids: number[];
};

type PermissionItem = {
    id: number;
    name: string;
    slug: string;
    module: string;
};

export default function AdminRoles({
    roles,
    permissions,
}: {
    roles: RoleItem[];
    permissions: PermissionItem[];
}) {
    const [selectedRole, setSelectedRole] = useState<RoleItem>(roles[0]);

    const form = useForm({
        name: roles[0]?.name ?? '',
        description: roles[0]?.description ?? '',
        permission_ids: roles[0]?.permission_ids ?? [],
    });

    function selectRole(role: RoleItem) {
        setSelectedRole(role);
        form.setData({
            name: role.name,
            description: role.description ?? '',
            permission_ids: role.permission_ids,
        });
    }

    function togglePermission(id: number) {
        const exists = form.data.permission_ids.includes(id);
        form.setData(
            'permission_ids',
            exists
                ? form.data.permission_ids.filter((pid) => pid !== id)
                : [...form.data.permission_ids, id],
        );
    }

    const grouped = permissions.reduce<Record<string, PermissionItem[]>>(
        (acc, perm) => {
            if (!acc[perm.module]) {
                acc[perm.module] = [];
            }
            acc[perm.module].push(perm);
            return acc;
        },
        {},
    );

    function submit(e: React.FormEvent) {
        e.preventDefault();
        if (!selectedRole) {
            return;
        }
        form.put(`/admin/roles/${selectedRole.id}`);
    }

    return (
        <AppLayout
            title="Role & Permission"
            subtitle="Atur matriks hak akses per peran pengguna"
        >
            <Head title="Role & Permission" />
            <UnsavedGuard dirty={form.isDirty} />

            <div className="grid gap-6 lg:grid-cols-3">
                <div className="space-y-2">
                    {roles.map((role) => (
                        <button
                            key={role.id}
                            type="button"
                            onClick={() => selectRole(role)}
                            className={`min-h-11 w-full rounded-2xl border p-4 text-left transition ${
                                selectedRole?.id === role.id
                                    ? 'border-blue-600 bg-blue-50/70 shadow-xs'
                                    : 'border-slate-200 bg-white hover:bg-slate-50'
                            }`}
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-slate-900">
                                    {role.name}
                                </span>
                                <Badge variant="blue">
                                    {role.users_count} user
                                </Badge>
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                                {role.description}
                            </p>
                        </button>
                    ))}
                </div>

                {selectedRole && (
                    <ConfirmForm
                        onConfirm={submit}
                        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 lg:col-span-2"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">
                                    {selectedRole.name}
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Slug: {selectedRole.slug}
                                </p>
                            </div>
                            <button
                                type="submit"
                                disabled={form.processing}
                                className="min-h-11 w-full rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 sm:min-h-10 sm:w-auto"
                            >
                                {form.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan Hak Akses'}
                            </button>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            {Object.entries(grouped).map(
                                ([moduleName, perms]) => (
                                    <div
                                        key={moduleName}
                                        className="rounded-xl border border-slate-200 p-4"
                                    >
                                        <p className="mb-2 text-xs font-bold tracking-wider text-slate-600 uppercase">
                                            {moduleName.replace('_', ' ')}
                                        </p>
                                        <div className="space-y-1">
                                            {perms.map((perm) => (
                                                <label
                                                    key={perm.id}
                                                    className="flex min-h-10 items-center gap-2.5 rounded-lg px-1.5 py-1 text-xs text-slate-700 hover:bg-slate-50 sm:min-h-8"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        className="h-4 w-4 shrink-0"
                                                        checked={form.data.permission_ids.includes(
                                                            perm.id,
                                                        )}
                                                        onChange={() =>
                                                            togglePermission(
                                                                perm.id,
                                                            )
                                                        }
                                                    />
                                                    <span>{perm.name}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                ),
                            )}
                        </div>
                    </ConfirmForm>
                )}
            </div>
        </AppLayout>
    );
}
