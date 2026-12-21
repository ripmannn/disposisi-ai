export type RoleSummary = {
    id: number;
    name: string;
    slug: string;
};

export type User = {
    id: number;
    name: string;
    email: string;
    employee_id: string | null;
    position: string | null;
    unit: string | null;
    phone: string | null;
    is_active: boolean;
    roles: RoleSummary[];
    [key: string]: unknown;
};

export type ImpersonationRole = {
    id: number;
    name: string;
    slug: string;
};

export type Impersonation = {
    active: boolean;
    role: ImpersonationRole | null;
    roles: ImpersonationRole[];
};

export type Auth = {
    user: User | null;
    permissions: string[];
    impersonation: Impersonation;
};

export type FlashMessages = {
    success: string | null;
    error: string | null;
    open_notifications?: boolean;
};

export type SharedPageProps = {
    name: string;
    vapidPublicKey: string | null;
    auth: Auth;
    flash: FlashMessages;
    features: {
        bps_sso_enabled: boolean;
    };
    notifications: {
        unread_count: number;
        recent: {
            id: string;
            title: string;
            message: string;
            url: string | null;
            read: boolean;
            created_at: string | null;
        }[];
    };
    [key: string]: unknown;
};
