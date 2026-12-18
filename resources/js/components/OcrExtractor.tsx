import { useRef, useState } from 'react';

export type OcrFieldKey =
    | 'letter_number'
    | 'letter_date'
    | 'sender'
    | 'subject'
    | 'urgency';

type ExtractFields = Record<OcrFieldKey, string[]>;

type Rect = { x: number; y: number; w: number; h: number };

const FIELD_ORDER: OcrFieldKey[] = [
    'letter_number',
    'letter_date',
    'sender',
    'subject',
    'urgency',
];

const FIELD_LABEL: Record<OcrFieldKey, string> = {
    letter_number: 'Nomor Surat',
    letter_date: 'Tanggal Surat',
    sender: 'Asal / Pengirim',
    subject: 'Perihal',
    urgency: 'Tingkat Urgensi',
};

function topCandidates(
    fields: ExtractFields,
): Partial<Record<OcrFieldKey, string>> {
    const result: Partial<Record<OcrFieldKey, string>> = {};

    for (const field of FIELD_ORDER) {
        const first = fields[field]?.[0];
        if (first) {
            result[field] = first;
        }
    }

    return result;
}

const FULL: Rect = { x: 0, y: 0, w: 100, h: 100 };

function clamp(value: number): number {
    return Math.min(100, Math.max(0, value));
}

function normalizeRect(
    a: { x: number; y: number },
    b: { x: number; y: number },
): Rect {
    return {
        x: Math.min(a.x, b.x),
        y: Math.min(a.y, b.y),
        w: Math.abs(a.x - b.x),
        h: Math.abs(a.y - b.y),
    };
}

function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const result = reader.result;
            resolve(
                typeof result === 'string' ? (result.split(',')[1] ?? '') : '',
            );
        };
        reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
        reader.readAsDataURL(file);
    });
}

async function postJson(
    url: string,
    body: unknown,
): Promise<{
    success: boolean;
    message: string;
    data: Record<string, unknown>;
}> {
    const token =
        document
            .querySelector('meta[name="csrf-token"]')
            ?.getAttribute('content') ?? '';

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-CSRF-TOKEN': token,
        },
        body: JSON.stringify(body),
    });
    const json = await response.json();

    if (!response.ok || !json.success) {
        throw new Error(json.message ?? 'Permintaan gagal.');
    }

    return json;
}

function cropToBase64(image: HTMLImageElement, area: Rect): string {
    const canvas = document.createElement('canvas');
    const sx = (area.x / 100) * image.naturalWidth;
    const sy = (area.y / 100) * image.naturalHeight;
    const sw = Math.max(1, (area.w / 100) * image.naturalWidth);
    const sh = Math.max(1, (area.h / 100) * image.naturalHeight);
    canvas.width = Math.round(sw);
    canvas.height = Math.round(sh);

    const context = canvas.getContext('2d');
    if (!context) {
        throw new Error('Canvas tidak tersedia di peramban ini.');
    }
    context.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL('image/png').split(',')[1] ?? '';
}

export function OcrExtractor({
    onApply,
    onFile,
    onAutoFill,
}: {
    onApply: (field: OcrFieldKey, value: string) => void;
    onFile?: (file: File | null) => void;
    onAutoFill?: (values: Partial<Record<OcrFieldKey, string>>) => void;
}) {
    const [file, setFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [isPdf, setIsPdf] = useState(false);
    const [page, setPage] = useState(1);
    const [rects, setRects] = useState<Rect[]>([]);
    const [drawing, setDrawing] = useState<Rect | null>(null);
    const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(
        null,
    );
    const [loadingPreview, setLoadingPreview] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [fields, setFields] = useState<ExtractFields | null>(null);
    const [text, setText] = useState('');
    const imageRef = useRef<HTMLImageElement>(null);
    const wrapRef = useRef<HTMLDivElement>(null);

    function reset() {
        setFile(null);
        setPreviewUrl((current) => {
            if (current?.startsWith('blob:')) {
                URL.revokeObjectURL(current);
            }

            return null;
        });
        setIsPdf(false);
        setPage(1);
        setRects([]);
        setDrawing(null);
        setFields(null);
        setText('');
        setError(null);
        onFile?.(null);
    }

    async function renderPdf(pdfFile: File, pageNumber: number) {
        setLoadingPreview(true);
        setError(null);

        try {
            const base64 = await fileToBase64(pdfFile);
            const json = await postJson('/api/ocr/render', {
                file: base64,
                mime: 'application/pdf',
                page: pageNumber,
            });
            const data = json.data as { image: string; mime: string };
            setPreviewUrl(`data:${data.mime};base64,${data.image}`);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : 'Gagal merender PDF.',
            );
        } finally {
            setLoadingPreview(false);
        }
    }

    async function selectFile(next: File | null) {
        if (!next) {
            reset();

            return;
        }

        setFile(next);
        setRects([]);
        setDrawing(null);
        setFields(null);
        setText('');
        setError(null);
        onFile?.(next);

        const isPdfFile =
            next.type === 'application/pdf' ||
            next.name.toLowerCase().endsWith('.pdf');

        if (isPdfFile) {
            setIsPdf(true);
            setPage(1);
            await renderPdf(next, 1);

            return;
        }

        setIsPdf(false);
        setPreviewUrl((current) => {
            if (current?.startsWith('blob:')) {
                URL.revokeObjectURL(current);
            }

            return URL.createObjectURL(next);
        });
    }

    function pointerPosition(event: React.PointerEvent): {
        x: number;
        y: number;
    } {
        const box = wrapRef.current?.getBoundingClientRect();
        if (!box) {
            return { x: 0, y: 0 };
        }

        return {
            x: clamp(((event.clientX - box.left) / box.width) * 100),
            y: clamp(((event.clientY - box.top) / box.height) * 100),
        };
    }

    function handleDown(event: React.PointerEvent) {
        if (!previewUrl) {
            return;
        }
        wrapRef.current?.setPointerCapture(event.pointerId);
        const point = pointerPosition(event);
        setDragStart(point);
        setDrawing({ x: point.x, y: point.y, w: 0, h: 0 });
    }

    function handleMove(event: React.PointerEvent) {
        if (!dragStart) {
            return;
        }
        setDrawing(normalizeRect(dragStart, pointerPosition(event)));
    }

    function handleUp(event: React.PointerEvent) {
        if (!dragStart) {
            return;
        }
        const box = normalizeRect(dragStart, pointerPosition(event));
        setDragStart(null);
        setDrawing(null);

        if (box.w >= 2 && box.h >= 2) {
            setRects((current) => [...current, box]);
        }
    }

    function removeRect(index: number) {
        setRects((current) => current.filter((_, i) => i !== index));
    }

    async function extract() {
        const image = imageRef.current;
        if (!file || !image) {
            return;
        }

        setLoading(true);
        setError(null);
        setFields(null);
        setText('');

        try {
            const areas = rects.length > 0 ? rects : [FULL];
            const images = areas.map((area) => cropToBase64(image, area));
            const json = await postJson('/api/ocr/extract', {
                images,
                mime: 'image/png',
            });

            const data = json.data as { fields: ExtractFields; text: string };
            setFields(data.fields);
            setText(data.text ?? '');
            onAutoFill?.(topCandidates(data.fields));
        } catch (err) {
            setError(
                err instanceof Error ? err.message : 'OCR gagal dijalankan.',
            );
        } finally {
            setLoading(false);
        }
    }

    const hasCandidate =
        fields !== null &&
        FIELD_ORDER.some((field) => (fields[field] ?? []).length > 0);

    return (
        <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 shadow-xs">
                Mode <strong>OCR lokal</strong> (tanpa AI/Gemini): teks dibaca
                dengan Tesseract di server. Unggah{' '}
                <strong>satu gambar atau file</strong>, lalu tarik{' '}
                <strong>satu atau lebih kotak</strong> pada pratinjau untuk
                fokus ke beberapa bagian (mis. kotak atas untuk
                nomor/tanggal/perihal, kotak bawah untuk pengirim). Tanpa kotak
                = seluruh halaman. Hasil terbaik otomatis mengisi field surat
                (nomor, tanggal, pengirim, perihal, urgensi); klik hasil lain
                untuk menggantinya; berkas yang diunggah otomatis menjadi
                lampiran.
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex flex-wrap gap-2">
                    <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:min-h-10">
                        Pilih Gambar / File
                        <input
                            type="file"
                            accept="image/*,application/pdf"
                            className="hidden"
                            onChange={(e) =>
                                void selectFile(e.target.files?.[0] ?? null)
                            }
                        />
                    </label>
                    <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 sm:min-h-10">
                        Ambil dari Kamera
                        <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={(e) =>
                                void selectFile(e.target.files?.[0] ?? null)
                            }
                        />
                    </label>
                    {file && (
                        <button
                            type="button"
                            onClick={reset}
                            className="min-h-11 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 sm:min-h-10"
                        >
                            Hapus
                        </button>
                    )}
                </div>

                {file && (
                    <p className="text-xs break-words text-slate-500">
                        Berkas: <strong>{file.name}</strong>
                        {isPdf &&
                            ' (PDF: pratinjau halaman dirender jadi gambar)'}
                    </p>
                )}

                {isPdf && (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <label htmlFor="ocr-pdf-page">Halaman:</label>
                        <input
                            id="ocr-pdf-page"
                            type="number"
                            min={1}
                            value={page}
                            onChange={(e) =>
                                setPage(Number(e.target.value) || 1)
                            }
                            className="min-h-10 w-20 rounded-lg border border-slate-300 px-2.5 py-1.5"
                        />
                        <button
                            type="button"
                            disabled={loadingPreview}
                            onClick={() => file && renderPdf(file, page)}
                            className="min-h-10 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                            {loadingPreview ? 'Memuat...' : 'Muat Halaman'}
                        </button>
                    </div>
                )}

                {previewUrl && (
                    <div>
                        <p className="mb-1 text-xs text-slate-500">
                            Tarik kotak untuk menentukan area fokus. Boleh lebih
                            dari satu kotak.
                        </p>
                        <div
                            ref={wrapRef}
                            className="relative touch-none overflow-hidden rounded-xl border border-slate-200 select-none"
                            onPointerDown={handleDown}
                            onPointerMove={handleMove}
                            onPointerUp={handleUp}
                        >
                            <img
                                ref={imageRef}
                                src={previewUrl}
                                alt="Pratinjau OCR"
                                draggable={false}
                                className="block w-full"
                            />
                            {rects.map((rect, index) => (
                                <div
                                    key={index}
                                    className="pointer-events-none absolute border-2 border-blue-600 bg-blue-500/10"
                                    style={{
                                        left: `${rect.x}%`,
                                        top: `${rect.y}%`,
                                        width: `${rect.w}%`,
                                        height: `${rect.h}%`,
                                    }}
                                >
                                    <span className="absolute -top-2 -left-2 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-[9px] font-bold text-white">
                                        {index + 1}
                                    </span>
                                </div>
                            ))}
                            {drawing && (
                                <div
                                    className="pointer-events-none absolute border-2 border-dashed border-blue-500 bg-blue-400/10"
                                    style={{
                                        left: `${drawing.x}%`,
                                        top: `${drawing.y}%`,
                                        width: `${drawing.w}%`,
                                        height: `${drawing.h}%`,
                                    }}
                                />
                            )}
                        </div>

                        {rects.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                                {rects.map((rect, index) => (
                                    <button
                                        key={index}
                                        type="button"
                                        onClick={() => removeRect(index)}
                                        title="Hapus area ini"
                                        className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-800 hover:bg-blue-100"
                                    >
                                        Area {index + 1} ({Math.round(rect.w)}×
                                        {Math.round(rect.h)}%)
                                        <span className="text-blue-500">×</span>
                                    </button>
                                ))}
                            </div>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={extract}
                                disabled={loading}
                                className="min-h-11 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 sm:min-h-10"
                            >
                                {loading ? 'Memproses OCR...' : 'Ekstrak'}
                            </button>
                            {rects.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setRects([])}
                                    className="min-h-11 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-600 sm:min-h-10"
                                >
                                    Hapus Semua Fokus
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {loadingPreview && !previewUrl && (
                    <p className="text-xs text-slate-500">
                        Merender halaman PDF...
                    </p>
                )}

                {error && <p className="text-xs text-rose-600">{error}</p>}

                {fields && (
                    <div className="space-y-2">
                        {FIELD_ORDER.map((field) => {
                            const candidates = fields[field] ?? [];
                            if (candidates.length === 0) {
                                return null;
                            }

                            return (
                                <div key={field}>
                                    <p className="text-xs font-semibold text-slate-700">
                                        {FIELD_LABEL[field]}
                                    </p>
                                    <div className="mt-1 flex flex-wrap gap-1">
                                        {candidates.map((candidate) => (
                                            <button
                                                key={candidate}
                                                type="button"
                                                onClick={() =>
                                                    onApply(field, candidate)
                                                }
                                                title="Pakai nilai ini"
                                                className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs text-blue-800 hover:bg-blue-100"
                                            >
                                                {candidate}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}

                        {!hasCandidate && (
                            <p className="text-xs text-slate-500">
                                Tidak ada kandidat terdeteksi. Coba tarik kotak
                                fokus pada area yang tepat.
                            </p>
                        )}

                        {text !== '' && (
                            <details className="text-xs text-slate-500">
                                <summary className="cursor-pointer">
                                    Lihat teks OCR
                                </summary>
                                <pre className="mt-1 max-h-40 overflow-auto rounded-lg bg-slate-50 p-2 whitespace-pre-wrap">
                                    {text}
                                </pre>
                            </details>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
