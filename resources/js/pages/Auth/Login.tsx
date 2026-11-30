import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { IconSparkles } from '@/components/Icons';
import type { SharedPageProps } from '@/types';

export default function Login({ status }: { status?: string | null }) {
    const { features } = usePage<SharedPageProps>().props;
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        post('/login');
    }

    return (
        <>
            <Head title="Masuk - ARSIFY AI" />
            <div className="flex min-h-screen flex-col justify-center bg-gradient-to-br from-slate-50 via-blue-50/60 to-slate-100 px-4 py-12 sm:px-6 lg:px-8">
                <div className="mx-auto w-full max-w-md">
                    <div className="mb-8 flex flex-col items-center text-center">
                        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0C244B] to-blue-600 text-white shadow-lg shadow-blue-900/20">
                            <IconSparkles className="h-7 w-7" />
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                            ARSIFY AI
                        </h1>
                        <p className="mt-1 text-sm text-slate-600">
                            Portal Administrasi Kesekretariatan Berbasis AI —
                            Sestama
                        </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                        {status && (
                            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                                {status}
                            </div>
                        )}

                        <form onSubmit={submit} className="space-y-4">
                            <div>
                                <label
                                    htmlFor="email"
                                    className="mb-1 block text-sm font-medium text-slate-700"
                                >
                                    Email Kedinasan
                                </label>
                                <input
                                    id="email"
                                    type="email"
                                    required
                                    autoFocus
                                    value={data.email}
                                    onChange={(e) =>
                                        setData('email', e.target.value)
                                    }
                                    placeholder="nama@arsify.go.id"
                                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                                />
                                {errors.email && (
                                    <p className="mt-1 text-xs text-rose-600">
                                        {errors.email}
                                    </p>
                                )}
                            </div>

                            <div>
                                <div className="mb-1 flex items-center justify-between">
                                    <label
                                        htmlFor="password"
                                        className="block text-sm font-medium text-slate-700"
                                    >
                                        Kata Sandi
                                    </label>
                                    <Link
                                        href="/forgot-password"
                                        className="text-xs font-medium text-blue-700 hover:underline"
                                    >
                                        Lupa kata sandi?
                                    </Link>
                                </div>
                                <input
                                    id="password"
                                    type="password"
                                    required
                                    value={data.password}
                                    onChange={(e) =>
                                        setData('password', e.target.value)
                                    }
                                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                                />
                                {errors.password && (
                                    <p className="mt-1 text-xs text-rose-600">
                                        {errors.password}
                                    </p>
                                )}
                            </div>

                            <label className="flex items-center gap-2 text-sm text-slate-600">
                                <input
                                    type="checkbox"
                                    checked={data.remember}
                                    onChange={(e) =>
                                        setData('remember', e.target.checked)
                                    }
                                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                />
                                Ingat sesi saya
                            </label>

                            <button
                                type="submit"
                                disabled={processing}
                                className="w-full rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-60"
                            >
                                {processing
                                    ? 'Memproses...'
                                    : 'Masuk ke Portal'}
                            </button>
                        </form>

                        {features?.bps_sso_enabled && (
                            <div className="mt-4 border-t border-slate-200 pt-4">
                                <a
                                    href="/auth/bps/redirect"
                                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-800 transition hover:bg-blue-100"
                                >
                                    Masuk dengan SSO BPS
                                </a>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}
