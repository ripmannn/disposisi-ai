/**
 * Helper Web Push: registrasi service worker, berlangganan & berhenti
 * berlangganan notifikasi perangkat.
 */

export type PushState =
    | 'unsupported' // browser tidak mendukung / bukan HTTPS
    | 'needs-install' // iPhone: harus dipasang ke Layar Utama dulu
    | 'denied' // pengguna memblokir izin
    | 'off'
    | 'on';

export function isIos(): boolean {
    return (
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
}

export function isStandalone(): boolean {
    return (
        window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true
    );
}

function supported(): boolean {
    return (
        window.isSecureContext &&
        'serviceWorker' in navigator &&
        'PushManager' in window &&
        'Notification' in window
    );
}

export function registerServiceWorker(): void {
    if (!window.isSecureContext || !('serviceWorker' in navigator)) {
        return;
    }

    void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}

async function currentSubscription(): Promise<PushSubscription | null> {
    const registration = await navigator.serviceWorker.ready;

    return registration.pushManager.getSubscription();
}

export async function getPushState(): Promise<PushState> {
    if (!supported()) {
        return isIos() && !isStandalone() ? 'needs-install' : 'unsupported';
    }

    if (Notification.permission === 'denied') {
        return 'denied';
    }

    const subscription = await currentSubscription();

    return subscription && Notification.permission === 'granted' ? 'on' : 'off';
}

function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);

    return match ? decodeURIComponent(match[1]) : '';
}

async function send(method: string, url: string, body?: unknown) {
    const response = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-XSRF-TOKEN': xsrfToken(),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (!response.ok) {
        let message = `Gagal (${response.status}).`;

        try {
            const data = (await response.json()) as { message?: string };
            message = data.message ?? message;
        } catch {
            // abaikan
        }

        throw new Error(message);
    }
}

function base64UrlToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
    const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
    const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
    const raw = atob(base64);
    const output = new Uint8Array(new ArrayBuffer(raw.length));

    for (let i = 0; i < raw.length; i++) {
        output[i] = raw.charCodeAt(i);
    }

    return output;
}

export async function enablePush(vapidPublicKey: string): Promise<PushState> {
    const permission = await Notification.requestPermission();

    if (permission !== 'granted') {
        return permission === 'denied' ? 'denied' : 'off';
    }

    const registration = await navigator.serviceWorker.ready;
    const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: base64UrlToUint8Array(vapidPublicKey),
        }));

    await send('POST', '/push-subscriptions', {
        ...subscription.toJSON(),
        contentEncoding: (
            PushManager.supportedContentEncodings ?? ['aes128gcm']
        ).includes('aes128gcm')
            ? 'aes128gcm'
            : 'aesgcm',
    });

    return 'on';
}

export async function disablePush(): Promise<PushState> {
    const subscription = await currentSubscription();

    if (subscription) {
        await send('DELETE', '/push-subscriptions', {
            endpoint: subscription.endpoint,
        });
        await subscription.unsubscribe();
    }

    return 'off';
}

export async function sendTestPush(): Promise<void> {
    await send('POST', '/push-subscriptions/test');
}
