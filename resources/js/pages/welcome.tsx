import { Head } from '@inertiajs/react';

export default function Welcome() {
    return (
        <>
            <Head title="Welcome" />
            <div className="relative flex min-h-dvh items-center justify-center bg-gray-100 px-4 py-8 sm:px-6 lg:px-8 dark:bg-gray-900">
                <div className="mx-auto w-full max-w-2xl">
                    <div className="overflow-hidden rounded-2xl bg-white shadow-sm dark:bg-gray-800">
                        <div className="border-b border-gray-200 bg-white p-5 sm:p-6 dark:border-gray-600 dark:bg-gray-800">
                            <h1 className="text-xl font-bold text-gray-800 sm:text-2xl dark:text-white">
                                Welcome to Inertia
                            </h1>
                            <p className="mt-2 text-sm text-gray-600 sm:text-base dark:text-gray-300">
                                This is a simple welcome page for the Inertia.js
                                React integration.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
