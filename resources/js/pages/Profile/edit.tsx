import { Head, useForm } from '@inertiajs/react';
import { UnsavedGuard } from '@/lib/confirm';
import { ConfirmForm } from '@/components/ConfirmForm';
import AppLayout from '@/layouts/AppLayout';

type ProfileData = {
    id: number;
    name: string;
    email: string;
    employee_id: string | null;
    position: string | null;
    unit: string | null;
    phone: string | null;
};

export default function ProfileEdit({ profile }: { profile: ProfileData }) {
    const profileForm = useForm({
        name: profile.name,
        email: profile.email,
        position: profile.position ?? '',
        unit: profile.unit ?? '',
        phone: profile.phone ?? '',
    });

    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    function saveProfile(e: React.FormEvent) {
        e.preventDefault();
        profileForm.patch('/profile');
    }

    function savePassword(e: React.FormEvent) {
        e.preventDefault();
        passwordForm.put('/profile/password', {
            onSuccess: () => passwordForm.reset(),
        });
    }

    return (
        <AppLayout
            title="Profil Pengguna"
            subtitle="Kelola informasi akun dan keamanan kata sandi Anda"
        >
            <Head title="Profil Pengguna" />
            <UnsavedGuard dirty={profileForm.isDirty} />
            <UnsavedGuard dirty={passwordForm.isDirty} />

            <div className="grid gap-6 lg:grid-cols-2">
                <ConfirmForm
                    onConfirm={saveProfile}
                    className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
                >
                    <h2 className="text-base font-semibold text-slate-900">
                        Informasi Pegawai
                    </h2>

                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                            NIP / ID Pegawai{' '}
                            <span className="font-normal text-slate-400">
                                (Opsional)
                            </span>
                        </label>
                        <input
                            type="text"
                            disabled
                            value={profile.employee_id ?? '-'}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                            Nama Lengkap{' '}
                            <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={profileForm.data.name}
                            onChange={(e) =>
                                profileForm.setData('name', e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                        {profileForm.errors.name && (
                            <p className="mt-1 text-xs text-rose-600">
                                {profileForm.errors.name}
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
                            value={profileForm.data.email}
                            onChange={(e) =>
                                profileForm.setData('email', e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                        {profileForm.errors.email && (
                            <p className="mt-1 text-xs text-rose-600">
                                {profileForm.errors.email}
                            </p>
                        )}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-600">
                                Jabatan{' '}
                                <span className="font-normal text-slate-400">
                                    (Opsional)
                                </span>
                            </label>
                            <input
                                type="text"
                                value={profileForm.data.position}
                                onChange={(e) =>
                                    profileForm.setData(
                                        'position',
                                        e.target.value,
                                    )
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
                                value={profileForm.data.unit}
                                onChange={(e) =>
                                    profileForm.setData('unit', e.target.value)
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                        </div>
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
                            value={profileForm.data.phone}
                            onChange={(e) =>
                                profileForm.setData('phone', e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={profileForm.processing}
                        className="min-h-11 w-full rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 sm:w-auto"
                    >
                        {profileForm.processing
                            ? 'Menyimpan...'
                            : 'Simpan Profil'}
                    </button>
                </ConfirmForm>

                <ConfirmForm
                    onConfirm={savePassword}
                    className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
                >
                    <h2 className="text-base font-semibold text-slate-900">
                        Ubah Kata Sandi
                    </h2>

                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                            Kata Sandi Saat Ini{' '}
                            <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="password"
                            required
                            value={passwordForm.data.current_password}
                            onChange={(e) =>
                                passwordForm.setData(
                                    'current_password',
                                    e.target.value,
                                )
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                        {passwordForm.errors.current_password && (
                            <p className="mt-1 text-xs text-rose-600">
                                {passwordForm.errors.current_password}
                            </p>
                        )}
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                            Kata Sandi Baru{' '}
                            <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="password"
                            required
                            value={passwordForm.data.password}
                            onChange={(e) =>
                                passwordForm.setData('password', e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                        {passwordForm.errors.password && (
                            <p className="mt-1 text-xs text-rose-600">
                                {passwordForm.errors.password}
                            </p>
                        )}
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                            Konfirmasi Kata Sandi Baru{' '}
                            <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="password"
                            required
                            value={passwordForm.data.password_confirmation}
                            onChange={(e) =>
                                passwordForm.setData(
                                    'password_confirmation',
                                    e.target.value,
                                )
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={passwordForm.processing}
                        className="min-h-11 w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 sm:w-auto"
                    >
                        {passwordForm.processing
                            ? 'Memperbarui...'
                            : 'Perbarui Kata Sandi'}
                    </button>
                </ConfirmForm>
            </div>
        </AppLayout>
    );
}
