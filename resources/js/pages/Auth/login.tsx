import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { ToastHost, toast } from '@/lib/toast';
import type { SharedPageProps } from '@/types';

export default function Login({ status }: { status?: string | null }) {
    const { auth, features, flash } = usePage<SharedPageProps>().props;

    // Umpan balik setelah logout (flash dari server).
    const handledFlash = useRef<unknown>(null);
    useEffect(() => {
        if (flash === handledFlash.current) {
            return;
        }
        handledFlash.current = flash;

        if (flash?.success) {
            toast(flash.success, 'success');
        }
    }, [flash]);
    const [showPassword, setShowPassword] = useState(false);

    useEffect(() => {
        if (auth?.user) {
            router.visit('/dashboard', { replace: true });
        }
    }, [auth?.user]);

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
            <ToastHost />
            <div className="flex min-h-dvh flex-col justify-center bg-gradient-to-br from-[#0C244B] via-[#103268] to-[#153E7E] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
                <div className="mx-auto w-full max-w-md">
                    <div className="mb-6 flex flex-col items-center text-center sm:mb-8">
                        <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-white p-2.5 shadow-lg ring-1 ring-white/20">
                            <img
                                src="/images/logo.png"
                                alt="Logo ARSIFY AI"
                                width={44}
                                height={44}
                                className="h-full w-full object-contain"
                            />
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight text-white">
                            ARSIFY AI
                        </h1>
                        <p className="mt-1 text-sm text-blue-100/80">
                            Portal Administrasi Kesekretariatan Berbasis AI,
                            Biro Sumber Daya Manusia
                        </p>
                    </div>

                    <div className="rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-black/5 sm:p-8">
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
                                        className="inline-flex min-h-8 items-center text-xs font-medium text-blue-700 hover:underline"
                                    >
                                        Lupa kata sandi?
                                    </Link>
                                </div>
                                <div className="relative">
                                    <input
                                        id="password"
                                        type={
                                            showPassword ? 'text' : 'password'
                                        }
                                        required
                                        value={data.password}
                                        onChange={(e) =>
                                            setData('password', e.target.value)
                                        }
                                        placeholder="********"
                                        className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-12 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setShowPassword(!showPassword)
                                        }
                                        aria-label={
                                            showPassword
                                                ? 'Sembunyikan kata sandi'
                                                : 'Tampilkan kata sandi'
                                        }
                                        aria-pressed={showPassword}
                                        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-slate-700"
                                    >
                                        <svg
                                            aria-hidden="true"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth={1.8}
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            className="h-5 w-5"
                                        >
                                            {showPassword ? (
                                                <>
                                                    <path d="M3 3l18 18" />
                                                    <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                                                    <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c5 0 8.3 4.5 9 7-.3 1-1 2.1-2 3.2" />
                                                    <path d="M6.2 6.2C3.9 7.7 2.4 10 2 12c.7 2.5 4 7 10 7a10.7 10.7 0 0 0 3-.4" />
                                                </>
                                            ) : (
                                                <>
                                                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
                                                    <circle
                                                        cx="12"
                                                        cy="12"
                                                        r="3"
                                                    />
                                                </>
                                            )}
                                        </svg>
                                    </button>
                                </div>
                                {errors.password && (
                                    <p className="mt-1 text-xs text-rose-600">
                                        {errors.password}
                                    </p>
                                )}
                            </div>

                            <label className="flex min-h-11 items-center gap-2.5 text-sm text-slate-600">
                                <input
                                    type="checkbox"
                                    checked={data.remember}
                                    onChange={(e) =>
                                        setData('remember', e.target.checked)
                                    }
                                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                />
                                Ingat sesi saya
                            </label>

                            <button
                                type="submit"
                                disabled={processing}
                                className="min-h-11 w-full rounded-xl bg-[#153E7E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0C244B] disabled:opacity-60"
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
                                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-800 transition hover:bg-blue-100"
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
