const MONTHS_SHORT = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
];

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})/;
const DATETIME_RE = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/;

/** Tanggal ISO -> "17 Des 2026". Mengembalikan '-' bila kosong. */
export function formatDate(value?: string | null): string {
    if (!value) {
        return '-';
    }

    const match = DATE_RE.exec(value);
    if (!match) {
        return value;
    }

    const [, year, month, day] = match;

    return `${Number(day)} ${MONTHS_SHORT[Number(month) - 1]} ${year}`;
}

/** Tanggal+waktu ISO -> "17 Des 2026 14:30". */
export function formatDateTime(value?: string | null): string {
    if (!value) {
        return '-';
    }

    const match = DATETIME_RE.exec(value);
    if (!match) {
        return formatDate(value);
    }

    const [, year, month, day, hour, minute] = match;

    return `${Number(day)} ${MONTHS_SHORT[Number(month) - 1]} ${year} ${hour}:${minute}`;
}

/** Jam saja dari string jam "14:30:00" -> "14:30". */
export function formatTime(value?: string | null): string {
    if (!value) {
        return '-';
    }

    const parts = value.split(':');

    return parts.length >= 2 ? `${parts[0]}:${parts[1]}` : value;
}

/** Angka -> "1.234" (pemisah ribuan Indonesia). */
export function formatNumber(value?: number | null): string {
    if (value === null || value === undefined || Number.isNaN(value)) {
        return '0';
    }

    return new Intl.NumberFormat('id-ID').format(value);
}
