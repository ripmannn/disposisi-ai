import { Fragment } from 'react';
import type { ReactNode } from 'react';

/**
 * Renderer markdown kecil untuk jawaban Tanya AI. Membangun elemen React
 * langsung (tanpa innerHTML), jadi teks dari model tidak bisa menyisipkan
 * HTML/skrip. Didukung: paragraf, daftar `*`/`-`/`1.`, judul `#`, **tebal**,
 * *miring*, `kode`, dan penanda referensi [1]. Garis bawah tunggal
 * sengaja tidak diproses agar nama seperti `file_name` tidak jadi miring.
 */
export function MiniMarkdown({ text }: { text: string }) {
    return <div className="space-y-2">{renderBlocks(text)}</div>;
}

type Paragraph = { kind: 'p'; lines: string[] };
type Heading = { kind: 'h'; text: string };
type List = { kind: 'list'; ordered: boolean; items: string[] };
type Block = Paragraph | Heading | List;

function parseBlocks(text: string): Block[] {
    const blocks: Block[] = [];
    let paragraph: Paragraph | null = null;
    let list: List | null = null;

    for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
        const line = raw.trimEnd();
        const bullet = /^\s*[*-]\s+(.*)$/.exec(line);
        const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
        const heading = /^\s*#{1,6}\s+(.*)$/.exec(line);

        if (line.trim() === '') {
            paragraph = null;
            list = null;
            continue;
        }

        if (heading) {
            paragraph = null;
            list = null;
            blocks.push({ kind: 'h', text: heading[1] });
            continue;
        }

        const item = bullet?.[1] ?? numbered?.[1];
        if (item !== undefined) {
            const ordered = numbered !== null && bullet === null;
            paragraph = null;
            if (list === null || list.ordered !== ordered) {
                list = { kind: 'list', ordered, items: [] };
                blocks.push(list);
            }
            list.items.push(item);
            continue;
        }

        // Baris lanjutan dari butir daftar (diindentasi).
        if (list !== null && /^\s{2,}\S/.test(raw)) {
            list.items[list.items.length - 1] += ` ${line.trim()}`;
            continue;
        }

        list = null;
        if (paragraph === null) {
            paragraph = { kind: 'p', lines: [] };
            blocks.push(paragraph);
        }
        paragraph.lines.push(line.trim());
    }

    return blocks;
}

function renderBlocks(text: string): ReactNode[] {
    return parseBlocks(text).map((block, index) => {
        if (block.kind === 'h') {
            return (
                <p key={index} className="font-semibold text-slate-900">
                    {renderInline(block.text)}
                </p>
            );
        }

        if (block.kind === 'list') {
            const items = block.items.map((item, i) => (
                <li key={i}>{renderInline(item)}</li>
            ));

            return block.ordered ? (
                <ol key={index} className="list-decimal space-y-1 pl-5">
                    {items}
                </ol>
            ) : (
                <ul key={index} className="list-disc space-y-1 pl-5">
                    {items}
                </ul>
            );
        }

        return (
            <p key={index}>
                {block.lines.map((line, i) => (
                    <Fragment key={i}>
                        {i > 0 && <br />}
                        {renderInline(line)}
                    </Fragment>
                ))}
            </p>
        );
    });
}

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*|\[\d+\])/g;

function renderInline(text: string): ReactNode[] {
    return text.split(INLINE).map((part, i) => {
        if (part === '') {
            return null;
        }
        if (part.startsWith('**') && part.endsWith('**')) {
            return (
                <strong key={i} className="font-semibold text-slate-900">
                    {renderInline(part.slice(2, -2))}
                </strong>
            );
        }
        if (part.startsWith('`') && part.endsWith('`') && part.length > 1) {
            return (
                <code
                    key={i}
                    className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-xs"
                >
                    {part.slice(1, -1)}
                </code>
            );
        }
        if (/^\[\d+\]$/.test(part)) {
            return (
                <sup
                    key={i}
                    className="ml-0.5 rounded bg-blue-100 px-1 text-[10px] font-semibold text-blue-700"
                >
                    {part.slice(1, -1)}
                </sup>
            );
        }
        if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) {
            return <em key={i}>{renderInline(part.slice(1, -1))}</em>;
        }

        return <Fragment key={i}>{part}</Fragment>;
    });
}
