import { Head } from '@inertiajs/react';

export default function Welcome() {
    return (
        <>
            <Head title="Welcome" />
            <div className="items-top relative flex min-h-screen justify-center bg-gray-100 py-4 sm:items-center sm:pt-0 dark:bg-gray-900">
                <div className="mx-auto max-w-7xl sm:px-6 lg:px-8">
                    <div className="overflow-hidden bg-white shadow-sm sm:rounded-lg dark:bg-gray-800">
                        <div className="border-b border-gray-200 bg-white p-6 dark:border-gray-600 dark:bg-gray-800">
                            <h1 className="text-2xl font-bold text-gray-800 dark:text-white">
                                Welcome to Inertia
                            </h1>
                            <p className="mt-2 text-gray-600 dark:text-gray-300">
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
