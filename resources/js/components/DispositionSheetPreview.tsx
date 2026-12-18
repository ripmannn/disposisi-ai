import { useEffect, useRef, useState } from 'react';

export type SheetAction = { number: number; label: string };

export type SheetRosterMember = { id: number; name: string };

export type SheetRosterEntry = {
    id: number;
    number: number;
    division_name: string;
    selected: boolean;
    members: SheetRosterMember[];
};

export type SheetHeader = {
    institution_name: string;
    unit_name: string;
    title: string;
};

export type SheetLetter = {
    agenda_number?: string | null;
    letter_number?: string | null;
    letter_date?: string | null;
    received_date?: string | null;
    sender?: string | null;
    sender_code?: string | null;
    subject?: string | null;
    urgency?: string | null;
    file_name?: string | null;
};

function formatIndonesianDate(value?: string | null): string {
    if (!value) {
        return '';
    }
    const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) {
        return value;
    }
    return parsed.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

function BpsEmblem() {
    return (
        <img
            src="/images/logo.png"
            alt="Logo Instansi"
            className="mx-auto h-11 w-auto object-contain"
        />
    );
}

/**
 * Renders the official "Lembar Disposisi" sheet. Used both as the read-only
 * document view and as the live preview while creating/editing a disposition.
 */
export function DispositionSheetPreview({
    header,
    letter,
    actions,
    selectedActions,
    roster,
    instruction,
    notes,
    attachment,
    dueDate,
    creatorName,
}: {
    header: SheetHeader;
    letter: SheetLetter | null;
    actions: SheetAction[];
    selectedActions: number[];
    roster: SheetRosterEntry[];
    instruction?: string | null;
    notes?: string | null;
    attachment?: string | null;
    dueDate?: string | null;
    creatorName?: string | null;
}) {
    const selectedActionSet = new Set(selectedActions.map(Number));

    const urgencyCode =
        letter?.urgency === 'Sangat Rahasia'
            ? 'S'
            : letter?.urgency === 'Rahasia'
              ? 'R'
              : letter?.urgency === 'Biasa'
                ? 'B'
                : null;

    const letterDateDisplay = formatIndonesianDate(letter?.letter_date);
    const receivedDateDisplay = formatIndonesianDate(letter?.received_date);
    const dueDateDisplay = formatIndonesianDate(dueDate);

    const paperClass =
        'mx-auto w-[820px] rounded-2xl border border-slate-200 bg-white p-6 shadow-xs print:max-w-none print:rounded-none print:border-none print:p-0 print:shadow-none';

    return (
        <div className={paperClass}>
            <div className="font-serif text-[12px] leading-tight text-black">
                <div className="mb-2 text-center">
                    <BpsEmblem />
                    <p className="mt-1 text-[13px] font-bold tracking-wide uppercase">
                        {header.institution_name}
                    </p>
                    <p className="text-[12px] font-bold uppercase">
                        {header.unit_name}
                    </p>
                </div>

                <div className="border border-black">
                    <div className="border-b border-black py-1 text-center text-[13px] font-bold tracking-wide uppercase">
                        {header.title}
                    </div>

                    <div className="grid grid-cols-2 border-b border-black">
                        <div className="border-r border-black px-2 py-1">
                            <span className="inline-block w-36">
                                No. Agenda/Registrasi
                            </span>
                            <span>: </span>
                            <span className="font-bold">
                                {letter?.agenda_number ?? '-'}
                            </span>
                        </div>
                        <div className="px-2 py-1">
                            <span className="inline-block w-28">
                                Tkt. Surat*
                            </span>
                            <span>: </span>
                            {(['S', 'R', 'B'] as const).map((code, idx) => (
                                <span key={code}>
                                    {idx > 0 && ' / '}
                                    <span
                                        className={
                                            urgencyCode === code
                                                ? 'inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-blue-800 font-bold text-blue-900'
                                                : ''
                                        }
                                    >
                                        {code}
                                    </span>
                                </span>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 border-b border-black">
                        <div className="border-r border-black px-2 py-1">
                            <span className="inline-block w-36">
                                Tgl. Penerimaan
                            </span>
                            <span>: </span>
                            <span>{receivedDateDisplay || '-'}</span>
                        </div>
                        <div className="px-2 py-1">
                            <span className="inline-block w-28">
                                Tgl. Penyelesaian
                            </span>
                            <span>: </span>
                            <span>{dueDateDisplay}</span>
                        </div>
                    </div>

                    <div className="space-y-0.5 border-b border-black px-2 py-1.5">
                        <div className="flex">
                            <span className="w-32 shrink-0">
                                Tgl. dan No. Surat
                            </span>
                            <span className="mr-1">:</span>
                            <span>
                                {letterDateDisplay || '-'} dan{' '}
                                {letter?.letter_number ?? '-'}
                            </span>
                        </div>
                        <div className="flex">
                            <span className="w-32 shrink-0">Dari</span>
                            <span className="mr-1">:</span>
                            <span>
                                {letter?.sender_code || letter?.sender || '-'}
                            </span>
                        </div>
                        <div className="flex">
                            <span className="w-32 shrink-0">Ringkasan isi</span>
                            <span className="mr-1">:</span>
                            <span>{letter?.subject ?? '-'}</span>
                        </div>
                        <div className="flex">
                            <span className="w-32 shrink-0">Lampiran</span>
                            <span className="mr-1">:</span>
                            <span>{attachment ?? letter?.file_name ?? ''}</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-12 border-b border-black text-center font-bold">
                        <div className="col-span-3 border-r border-black py-1">
                            Disposisi
                        </div>
                        <div className="col-span-5 border-r border-black py-1">
                            Diteruskan kepada:
                        </div>
                        <div className="col-span-4 py-1">Catatan/Arahan</div>
                    </div>

                    <div className="grid grid-cols-12">
                        <div className="col-span-3 space-y-1 border-r border-black p-2 text-[11px]">
                            {actions.map((act) => {
                                const active = selectedActionSet.has(
                                    act.number,
                                );
                                return (
                                    <div
                                        key={act.number}
                                        className="flex items-start gap-1.5"
                                    >
                                        <span
                                            className={
                                                active
                                                    ? 'inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full border-2 border-blue-800 px-0.5 text-[10px] font-bold text-blue-900'
                                                    : 'inline-block w-4.5 shrink-0 text-right'
                                            }
                                        >
                                            {active
                                                ? act.number
                                                : `${act.number}.`}
                                        </span>
                                        <span
                                            className={
                                                active
                                                    ? 'font-bold text-blue-950'
                                                    : ''
                                            }
                                        >
                                            {act.label}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="col-span-5 space-y-1 border-r border-black p-2 text-[11px]">
                            {roster.map((entry) => (
                                <div
                                    key={entry.id}
                                    className="flex items-start gap-1.5"
                                >
                                    <span
                                        className={
                                            entry.selected
                                                ? 'inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full border-2 border-blue-800 px-0.5 text-[10px] font-bold text-blue-900'
                                                : 'inline-block w-4.5 shrink-0 text-right'
                                        }
                                    >
                                        {entry.selected
                                            ? entry.number
                                            : `${entry.number}.`}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <span className="font-semibold">
                                            {entry.division_name} :
                                        </span>
                                        {entry.members.length === 0 && (
                                            <div className="pl-3">
                                                -
                                                _______________________________
                                            </div>
                                        )}
                                        {entry.members.map((member) => (
                                            <div
                                                key={member.id}
                                                className="pl-3"
                                            >
                                                - {member.name}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="col-span-4 flex flex-col justify-between">
                            <div className="min-h-64 p-2.5 text-[11px] whitespace-pre-line">
                                <p>{instruction}</p>
                                {notes && (
                                    <p className="mt-3 text-slate-700">
                                        Catatan: {notes}
                                    </p>
                                )}
                            </div>

                            <div>
                                <div className="border-y border-black py-1 text-center font-bold">
                                    Paraf
                                </div>
                                <div className="flex h-36 flex-col items-center justify-end p-2 text-center text-[10px]">
                                    <span className="text-slate-600">
                                        {creatorName ?? ''}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

const SHEET_WIDTH = 820;

/**
 * PDF-like preview frame with ResizeObserver auto-fit and manual zoom controls.
 */
export function SheetPreviewFrame({
    title = 'Pratinjau Lembar Disposisi',
    defaultZoom = 0.56,
    children,
}: {
    title?: string;
    defaultZoom?: number;
    children: React.ReactNode;
}) {
    const viewportRef = useRef<HTMLDivElement>(null);
    const sheetRef = useRef<HTMLDivElement>(null);
    const [fitZoom, setFitZoom] = useState(defaultZoom);
    const [zoom, setZoom] = useState(defaultZoom);
    const [manualZoom, setManualZoom] = useState(false);
    const [sheetHeight, setSheetHeight] = useState(960);

    useEffect(() => {
        const viewport = viewportRef.current;
        const sheet = sheetRef.current;
        if (!viewport || !sheet) {
            return;
        }

        function measure() {
            if (!viewport || !sheet) {
                return;
            }
            const available = Math.max(240, viewport.clientWidth - 24);
            const nextFit = Math.min(
                defaultZoom,
                Math.max(
                    0.3,
                    Math.floor((available / SHEET_WIDTH) * 100) / 100,
                ),
            );
            setFitZoom(nextFit);
            if (!manualZoom) {
                setZoom(nextFit);
            }
            if (sheet.offsetHeight > 0) {
                setSheetHeight(sheet.offsetHeight);
            }
        }

        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(viewport);
        observer.observe(sheet);
        return () => observer.disconnect();
    }, [defaultZoom, manualZoom]);

    const change = (delta: number) => {
        setManualZoom(true);
        setZoom((current) =>
            Math.min(
                1.5,
                Math.max(0.3, Math.round((current + delta) * 100) / 100),
            ),
        );
    };

    const resetZoom = () => {
        setManualZoom(false);
        setZoom(fitZoom);
    };

    return (
        <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100/70">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2">
                <span className="text-xs font-semibold text-slate-600">
                    {title}
                </span>
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => change(-0.1)}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 sm:h-8 sm:w-8"
                        aria-label="Perkecil"
                    >
                        −
                    </button>
                    <span className="w-12 text-center text-xs font-medium text-slate-600 tabular-nums">
                        {Math.round(zoom * 100)}%
                    </span>
                    <button
                        type="button"
                        onClick={() => change(0.1)}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 sm:h-8 sm:w-8"
                        aria-label="Perbesar"
                    >
                        +
                    </button>
                    <button
                        type="button"
                        onClick={resetZoom}
                        className="min-h-10 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 sm:min-h-8"
                    >
                        Reset
                    </button>
                </div>
            </div>
            <div
                ref={viewportRef}
                className="max-h-[60dvh] overflow-auto p-3 sm:p-4 xl:max-h-[80vh]"
            >
                <div
                    className="mx-auto"
                    style={{
                        width: `${Math.round(SHEET_WIDTH * zoom)}px`,
                        height: `${Math.round(sheetHeight * zoom)}px`,
                    }}
                >
                    <div
                        ref={sheetRef}
                        style={{
                            width: `${SHEET_WIDTH}px`,
                            transform: `scale(${zoom})`,
                            transformOrigin: 'top left',
                        }}
                    >
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
}
