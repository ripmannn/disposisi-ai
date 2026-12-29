import { Head, Link, router } from '@inertiajs/react';
import { Bell } from 'lucide-react';
import { formatDateTime } from '@/lib/format';
import { Pagination } from '@/components/Pagination';
import { EmptyState } from '@/components/EmptyState';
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
                    className="min-h-11 w-full rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300 sm:min-h-9 sm:w-auto"
                >
                    Tandai semua dibaca
                </button>
            }
        >
            <Head title="Notifikasi" />

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                {notifications.data.length === 0 ? (
                    <EmptyState
                        icon={<Bell className="h-5 w-5" aria-hidden="true" />}
                        title="Belum ada notifikasi"
                        description="Pemberitahuan disposisi, tenggat, dan jadwal kegiatan akan muncul di sini."
                    />
                ) : (
                    <ul className="divide-y divide-slate-100">
                        {notifications.data.map((item) => (
                            <li
                                key={item.id}
                                className={
                                    item.read_at
                                        ? 'flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start'
                                        : 'flex flex-col gap-3 bg-blue-50/40 px-4 py-4 sm:flex-row sm:items-start'
                                }
                            >
                                <div className="flex min-w-0 flex-1 items-start gap-3">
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
                                        <p className="mt-0.5 text-sm break-words text-slate-600">
                                            {item.data.message}
                                        </p>
                                        <p className="mt-1 text-xs text-slate-400">
                                            {formatDateTime(item.created_at)}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 pl-5 sm:shrink-0 sm:flex-col sm:items-end sm:pl-0">
                                    {item.data.url && (
                                        <Link
                                            href={item.data.url}
                                            className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:min-h-9"
                                        >
                                            Buka
                                        </Link>
                                    )}
                                    {!item.read_at && (
                                        <button
                                            type="button"
                                            onClick={() => markAsRead(item.id)}
                                            className="inline-flex min-h-11 items-center rounded-xl px-2 text-xs font-medium text-blue-700 hover:underline sm:min-h-9"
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
