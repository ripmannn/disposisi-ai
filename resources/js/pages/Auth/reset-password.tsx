import { Head, Link, useForm } from '@inertiajs/react';

export default function ResetPassword({
    token,
    email,
}: {
    token: string;
    email: string;
}) {
    const { data, setData, post, processing, errors } = useForm({
        token,
        email,
        password: '',
        password_confirmation: '',
    });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        post('/reset-password');
    }

    return (
        <>
            <Head title="Atur Ulang Kata Sandi - ARSIFY AI" />
            <div className="flex min-h-dvh flex-col justify-center bg-slate-50 px-4 py-8 sm:px-6 sm:py-12">
                <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
                    <h1 className="text-xl font-bold text-slate-900">
                        Atur Ulang Kata Sandi
                    </h1>
                    <form onSubmit={submit} className="mt-5 space-y-4">
                        <div>
                            <label
                                htmlFor="reset-email"
                                className="mb-1 block text-sm font-medium text-slate-700"
                            >
                                Email
                            </label>
                            <input
                                id="reset-email"
                                type="email"
                                required
                                value={data.email}
                                onChange={(e) =>
                                    setData('email', e.target.value)
                                }
                                className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                            />
                            {errors.email && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {errors.email}
                                </p>
                            )}
                        </div>
                        <div>
                            <label
                                htmlFor="reset-password"
                                className="mb-1 block text-sm font-medium text-slate-700"
                            >
                                Kata Sandi Baru
                            </label>
                            <input
                                id="reset-password"
                                type="password"
                                required
                                value={data.password}
                                onChange={(e) =>
                                    setData('password', e.target.value)
                                }
                                className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                            />
                            {errors.password && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {errors.password}
                                </p>
                            )}
                        </div>
                        <div>
                            <label
                                htmlFor="reset-password-confirm"
                                className="mb-1 block text-sm font-medium text-slate-700"
                            >
                                Konfirmasi Kata Sandi
                            </label>
                            <input
                                id="reset-password-confirm"
                                type="password"
                                required
                                value={data.password_confirmation}
                                onChange={(e) =>
                                    setData(
                                        'password_confirmation',
                                        e.target.value,
                                    )
                                }
                                className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={processing}
                            className="min-h-11 w-full rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                        >
                            {processing ? 'Menyimpan...' : 'Simpan Kata Sandi'}
                        </button>
                    </form>

                    <div className="mt-4 text-center">
                        <Link
                            href="/login"
                            className="inline-flex min-h-11 items-center text-sm font-medium text-blue-700 hover:underline"
                        >
                            Kembali ke halaman login
                        </Link>
                    </div>
                </div>
            </div>
        </>
    );
}
