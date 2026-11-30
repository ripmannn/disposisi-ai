import { Link, usePage } from '@inertiajs/react';
import { useState } from 'react';
import {
    IconCalendar,
    IconDashboard,
    IconFileCheck,
    IconFolder,
    IconInbox,
    IconLogout,
    IconMenu,
    IconSend,
    IconSettings,
    IconShield,
    IconSparkles,
    IconUsers,
} from '@/components/Icons';
import { cn } from '@/lib/utils';
import type { SharedPageProps } from '@/types';

type NavItem = {
    label: string;
    href: string;
    permission?: string;
    icon: React.ComponentType<{ className?: string }>;
    matchPrefix: string;
};

type NavGroup = {
    title: string;
    items: NavItem[];
};

const navGroups: NavGroup[] = [
    {
        title: 'Utama',
        items: [
            {
                label: 'Dashboard',
                href: '/dashboard',
                permission: 'dashboard.view',
                icon: IconDashboard,
                matchPrefix: '/dashboard',
            },
        ],
    },
    {
        title: 'Arsip & Persuratan',
        items: [
            {
                label: 'Surat Masuk',
                href: '/incoming-letters',
                permission: 'incoming_letters.view',
                icon: IconInbox,
                matchPrefix: '/incoming-letters',
            },
            {
                label: 'Surat Keluar',
                href: '/outgoing-letters',
                permission: 'outgoing_letters.view',
                icon: IconSend,
                matchPrefix: '/outgoing-letters',
            },
            {
                label: 'Disposisi',
                href: '/dispositions',
                permission: 'dispositions.view',
                icon: IconFileCheck,
                matchPrefix: '/dispositions',
            },
        ],
    },
    {
        title: 'Master Data',
        items: [
            {
                label: 'Klasifikasi Arsip',
                href: '/master/classifications',
                permission: 'master.view',
                icon: IconFolder,
                matchPrefix: '/master/classifications',
            },
            {
                label: 'Jenis Naskah',
                href: '/master/manuscript-types',
                permission: 'master.view',
                icon: IconFolder,
                matchPrefix: '/master/manuscript-types',
            },
            {
                label: 'Tingkatan Surat',
                href: '/master/letter-levels',
                permission: 'master.view',
                icon: IconFolder,
                matchPrefix: '/master/letter-levels',
            },
            {
                label: 'Data Pegawai',
                href: '/master/employees',
                permission: 'master.view',
                icon: IconUsers,
                matchPrefix: '/master/employees',
            },
        ],
    },
    {
        title: 'Agenda & AI',
        items: [
            {
                label: 'Jadwal Kegiatan',
                href: '/events',
                permission: 'events.view',
                icon: IconCalendar,
                matchPrefix: '/events',
            },
            {
                label: 'Tanya AI',
                href: '/ai-assistant',
                permission: 'ai_assistant.use',
                icon: IconSparkles,
                matchPrefix: '/ai-assistant',
            },
        ],
    },
    {
        title: 'Administrator',
        items: [
            {
                label: 'Manajemen Pengguna',
                href: '/admin/users',
                permission: 'users.manage',
                icon: IconUsers,
                matchPrefix: '/admin/users',
            },
            {
                label: 'Role & Permission',
                href: '/admin/roles',
                permission: 'roles.manage',
                icon: IconShield,
                matchPrefix: '/admin/roles',
            },
            {
                label: 'Activity Log',
                href: '/admin/activity-logs',
                permission: 'activity_logs.view',
                icon: IconFileCheck,
                matchPrefix: '/admin/activity-logs',
            },
            {
                label: 'Konfigurasi Sistem',
                href: '/admin/settings',
                permission: 'settings.manage',
                icon: IconSettings,
                matchPrefix: '/admin/settings',
            },
        ],
    },
];

export default function AppLayout({
    title,
    subtitle,
    actions,
    children,
}: {
    title: string;
    subtitle?: string;
    actions?: React.ReactNode;
    children: React.ReactNode;
}) {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const { url, props } = usePage<SharedPageProps>();
    const { auth, flash } = props;
    const permissions = new Set(auth.permissions ?? []);
    const user = auth.user;

    const can = (permission?: string): boolean => {
        if (!permission) {
            return true;
        }
        return permissions.has(permission);
    };

    const primaryRole = user?.roles?.[0]?.name ?? 'Pengguna';

    return (
        <div className="flex min-h-screen bg-slate-50 text-slate-900">
            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            <aside
                className={cn(
                    'fixed inset-y-0 left-0 z-40 flex w-68 flex-col bg-gradient-to-b from-[#0C244B] via-[#103268] to-[#153E7E] text-white shadow-xl transition-transform duration-200 lg:static lg:translate-x-0',
                    sidebarOpen ? 'translate-x-0' : '-translate-x-full',
                )}
            >
                <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/25 ring-1 ring-blue-300/30">
                        <IconSparkles className="h-5 w-5 text-blue-200" />
                    </div>
                    <div className="min-w-0">
                        <p className="text-base font-bold tracking-tight text-white">
                            ARSIFY AI
                        </p>
                        <p className="truncate text-[11px] text-blue-200/80">
                            Sekretariat Utama
                        </p>
                    </div>
                </div>

                <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
                    {navGroups.map((group) => {
                        const visibleItems = group.items.filter((item) =>
                            can(item.permission),
                        );
                        if (visibleItems.length === 0) {
                            return null;
                        }

                        return (
                            <div key={group.title}>
                                <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-blue-200/60 uppercase">
                                    {group.title}
                                </p>
                                <div className="space-y-1">
                                    {visibleItems.map((item) => {
                                        const Icon = item.icon;
                                        const active =
                                            url === item.matchPrefix ||
                                            url.startsWith(
                                                item.matchPrefix + '/',
                                            ) ||
                                            url.startsWith(
                                                item.matchPrefix + '?',
                                            );

                                        return (
                                            <Link
                                                key={item.href}
                                                href={item.href}
                                                onClick={() =>
                                                    setSidebarOpen(false)
                                                }
                                                className={cn(
                                                    'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition',
                                                    active
                                                        ? 'bg-white/15 text-white shadow-sm ring-1 ring-white/20'
                                                        : 'text-blue-100/80 hover:bg-white/10 hover:text-white',
                                                )}
                                            >
                                                <Icon className="h-4 w-4 shrink-0" />
                                                <span className="truncate">
                                                    {item.label}
                                                </span>
                                            </Link>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </nav>

                {user && (
                    <div className="border-t border-white/10 p-3">
                        <Link
                            href="/profile"
                            className="flex items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-white/10"
                        >
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-400/20 text-xs font-bold text-blue-100 ring-1 ring-white/20">
                                {user.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-white">
                                    {user.name}
                                </p>
                                <p className="truncate text-[11px] text-blue-200/80">
                                    {primaryRole}
                                </p>
                            </div>
                        </Link>
                        <Link
                            href="/logout"
                            method="post"
                            as="button"
                            className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-blue-200 transition hover:bg-rose-500/20 hover:text-white"
                        >
                            <IconLogout className="h-4 w-4" />
                            <span>Keluar</span>
                        </Link>
                    </div>
                )}
            </aside>

            <div className="flex min-w-0 flex-1 flex-col">
                <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 py-3.5 backdrop-blur sm:px-6">
                    <div className="flex min-w-0 items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
                            aria-label="Buka menu navigasi"
                        >
                            <IconMenu className="h-5 w-5" />
                        </button>
                        <div className="min-w-0">
                            <h1 className="truncate text-lg font-bold text-slate-900 sm:text-xl">
                                {title}
                            </h1>
                            {subtitle && (
                                <p className="truncate text-xs text-slate-500 sm:text-sm">
                                    {subtitle}
                                </p>
                            )}
                        </div>
                    </div>
                    {actions && (
                        <div className="flex shrink-0 items-center gap-2">
                            {actions}
                        </div>
                    )}
                </header>

                <main className="flex-1 p-4 sm:p-6">
                    {flash?.success && (
                        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
                            {flash.success}
                        </div>
                    )}
                    {flash?.error && (
                        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                            {flash.error}
                        </div>
                    )}

                    {children}
                </main>
            </div>
        </div>
    );
}
