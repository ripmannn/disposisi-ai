import { Head, Link, router } from '@inertiajs/react';
import { Pagination } from '@/components/Pagination';
import AppLayout from '@/layouts/AppLayout';
import type { Paginated } from '@/types';

type NotificationItem = {
    id: string;
    type: string;
    data: {
        category?: string;
        title?: string;
        message?: string;
        url?: string | null;
    };
    read_at: string | null;
    created_at: string;
};

export default function Notifications({
    notifications,
    unreadCount,
}: {
    notifications: Paginated<NotificationItem>;
    unreadCount: number;
}) {
    function markAllAsRead() {
        router.post('/notifications/read-all');
    }

    function markAsRead(id: string) {
        router.post(`/notifications/${id}/read`, {}, { preserveScroll: true });
    }

    return (
        <AppLayout
            title="Notifikasi"
            subtitle="Pemberitahuan disposisi, tenggat, dan jadwal kegiatan"
            actions={
                <button
                    type="button"
                    onClick={markAllAsRead}
                    disabled={unreadCount === 0}
                    className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                    Tandai semua dibaca
                </button>
            }
        >
            <Head title="Notifikasi" />

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                {notifications.data.length === 0 ? (
                    <p className="px-4 py-10 text-center text-sm text-slate-500">
                        Belum ada notifikasi.
                    </p>
                ) : (
                    <ul className="divide-y divide-slate-100">
                        {notifications.data.map((item) => (
                            <li
                                key={item.id}
                                className={
                                    item.read_at
                                        ? 'flex items-start gap-3 px-4 py-4'
                                        : 'flex items-start gap-3 bg-blue-50/40 px-4 py-4'
                                }
                            >
                                <span
                                    className={
                                        item.read_at
                                            ? 'mt-1.5 h-2 w-2 shrink-0 rounded-full bg-slate-300'
                                            : 'mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-600'
                                    }
                                />
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-slate-900">
                                        {item.data.title ?? 'Notifikasi'}
                                    </p>
                                    <p className="mt-0.5 text-sm text-slate-600">
                                        {item.data.message}
                                    </p>
                                    <p className="mt-1 text-xs text-slate-400">
                                        {new Date(
                                            item.created_at,
                                        ).toLocaleString('id-ID')}
                                    </p>
                                </div>
                                <div className="flex shrink-0 flex-col items-end gap-2">
                                    {item.data.url && (
                                        <Link
                                            href={item.data.url}
                                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                        >
                                            Buka
                                        </Link>
                                    )}
                                    {!item.read_at && (
                                        <button
                                            type="button"
                                            onClick={() => markAsRead(item.id)}
                                            className="text-xs font-medium text-blue-700 hover:underline"
                                        >
                                            Tandai dibaca
                                        </button>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
                <Pagination
                    links={notifications.links}
                    from={notifications.from}
                    to={notifications.to}
                    total={notifications.total}
                />
            </div>
        </AppLayout>
    );
}
