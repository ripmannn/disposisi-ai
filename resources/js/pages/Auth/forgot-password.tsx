import { Head, Link, useForm } from '@inertiajs/react';

export default function ForgotPassword({ status }: { status?: string | null }) {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
    });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        post('/forgot-password');
    }

    return (
        <>
            <Head title="Lupa Kata Sandi - ARSIFY AI" />
            <div className="flex min-h-dvh flex-col justify-center bg-slate-50 px-4 py-8 sm:px-6 sm:py-12">
                <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
                    <h1 className="text-xl font-bold text-slate-900">
                        Lupa Kata Sandi
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                        Masukkan email kedinasan Anda untuk menerima tautan atur
                        ulang kata sandi.
                    </p>

                    {status && (
                        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                            {status}
                        </div>
                    )}

                    <form onSubmit={submit} className="mt-5 space-y-4">
                        <div>
                            <label
                                htmlFor="email"
                                className="mb-1 block text-sm font-medium text-slate-700"
                            >
                                Email
                            </label>
                            <input
                                id="email"
                                type="email"
                                required
                                value={data.email}
                                onChange={(e) =>
                                    setData('email', e.target.value)
                                }
                                className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                            />
                            {errors.email && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {errors.email}
                                </p>
                            )}
                        </div>

                        <button
                            type="submit"
                            disabled={processing}
                            className="min-h-11 w-full rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                        >
                            {processing ? 'Mengirim...' : 'Kirim Tautan Reset'}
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
