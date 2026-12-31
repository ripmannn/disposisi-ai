import { Head, Link, useHttp } from '@inertiajs/react';
import { useState } from 'react';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { IconSparkles } from '@/components/Icons';
import { Badge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { MiniMarkdown } from '@/components/MiniMarkdown';
import AppLayout from '@/layouts/AppLayout';
import type { AiConversationItem, AiMessageItem } from '@/types';
import { notifyHttpError } from '@/lib/httpError';

const suggestedPrompts = [
    'Carikan surat undangan rapat dari Bappenas bulan Agustus.',
    'Apa saja surat masuk dengan urgensi Sangat Penting?',
    'Ringkaskan disposisi yang terkait Satu Data Indonesia.',
];

export default function AiAssistantIndex({
    conversations: initialConversations,
    canSearchConfidential,
}: {
    conversations: AiConversationItem[];
    canSearchConfidential: boolean;
}) {
    const [conversations, setConversations] =
        useState<AiConversationItem[]>(initialConversations);
    const [activeConversation, setActiveConversation] =
        useState<AiConversationItem | null>(initialConversations[0] ?? null);
    const [showHistory, setShowHistory] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<AiConversationItem | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);

    const chatHttp = useHttp<{
        question: string;
        conversation_id: number | null;
    }>({
        question: '',
        conversation_id: initialConversations[0]?.id ?? null,
    });

    function startNewConversation() {
        setActiveConversation(null);
        setShowHistory(false);
        chatHttp.setData('conversation_id', null);
    }

    function selectConversation(conv: AiConversationItem) {
        setActiveConversation(conv);
        setShowHistory(false);
        chatHttp.setData('conversation_id', conv.id);
    }

    function sendQuestion(questionText?: string) {
        const text = (questionText ?? chatHttp.data.question).trim();
        if (!text || chatHttp.processing) {
            return;
        }

        chatHttp.setData({
            question: text,
            conversation_id: activeConversation?.id ?? null,
        });

        void chatHttp
            .post('/api/ai/chat', {
                onSuccess: (response: unknown) => {
                    const res = response as {
                        data?: { conversation?: AiConversationItem };
                    };
                    const updated = res.data?.conversation;
                    if (updated) {
                        setActiveConversation(updated);
                        setConversations((prev) => {
                            const filtered = prev.filter(
                                (c) => c.id !== updated.id,
                            );
                            return [updated, ...filtered];
                        });
                        chatHttp.setData({
                            question: '',
                            conversation_id: updated.id,
                        });
                    }
                },
            })
            .catch(notifyHttpError);
    }

    async function deleteConv(id: number) {
        const xsrf = document.cookie
            .split('; ')
            .find((row) => row.startsWith('XSRF-TOKEN='))
            ?.split('=')[1];

        await fetch(`/api/ai/conversations/${id}`, {
            method: 'DELETE',
            headers: {
                'X-Requested-With': 'XMLHttpRequest',
                Accept: 'application/json',
                ...(xsrf ? { 'X-XSRF-TOKEN': decodeURIComponent(xsrf) } : {}),
            },
        });
        setConversations((prev) => prev.filter((c) => c.id !== id));
        if (activeConversation?.id === id) {
            startNewConversation();
        }
    }

    const messages: AiMessageItem[] = activeConversation?.messages ?? [];

    return (
        <AppLayout
            title="Tanya AI (Asisten Arsip Cerdas)"
            subtitle="Pencarian arsip surat masuk, surat keluar, dan disposisi menggunakan bahasa alami"
            actions={
                <Badge variant={canSearchConfidential ? 'blue' : 'amber'}>
                    {canSearchConfidential
                        ? 'Akses Penuh Arsip'
                        : 'Terbatas (Non-Rahasia)'}
                </Badge>
            }
        >
            <Head title="Tanya AI" />

            <div className="grid min-h-[70dvh] gap-4 lg:min-h-[620px] lg:grid-cols-4">
                <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
                    <div className="flex items-center gap-2 lg:block">
                        <button
                            type="button"
                            onClick={startNewConversation}
                            className="min-h-11 flex-1 rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 lg:mb-3 lg:w-full"
                        >
                            + Percakapan Baru
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowHistory((v) => !v)}
                            aria-expanded={showHistory}
                            className="min-h-11 shrink-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 lg:hidden"
                        >
                            Riwayat ({conversations.length})
                        </button>
                    </div>
                    <div
                        className={`${
                            showHistory ? 'mt-3 flex' : 'hidden'
                        } flex-1 flex-col lg:mt-0 lg:flex`}
                    >
                        <p className="mb-2 px-1 text-[11px] font-semibold text-slate-500 uppercase">
                            Riwayat Pencarian
                        </p>
                        <div className="max-h-60 flex-1 space-y-1.5 overflow-y-auto lg:max-h-none">
                            {conversations.length === 0 ? (
                                <EmptyState
                                    compact
                                    title="Belum ada riwayat"
                                    description="Pertanyaan Anda akan tersimpan di sini."
                                />
                            ) : (
                                conversations.map((conv) => (
                                    <div
                                        key={conv.id}
                                        className={`group flex items-center justify-between gap-1 rounded-xl px-2 py-1 text-xs transition ${
                                            activeConversation?.id === conv.id
                                                ? 'bg-blue-50 font-semibold text-blue-800'
                                                : 'text-slate-700 hover:bg-slate-50'
                                        }`}
                                    >
                                        <button
                                            type="button"
                                            onClick={() =>
                                                selectConversation(conv)
                                            }
                                            className="min-h-10 min-w-0 flex-1 truncate px-1 text-left"
                                        >
                                            {conv.title}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setDeleteTarget(conv)
                                            }
                                            aria-label={`Hapus ${conv.title}`}
                                            className="inline-flex min-h-9 shrink-0 items-center rounded-lg px-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 focus:opacity-100 lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100"
                                        >
                                            Hapus
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-3">
                    <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
                        {messages.length === 0 ? (
                            <div className="flex h-full flex-col items-center justify-center py-8 text-center sm:py-10">
                                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                                    <IconSparkles
                                        className="h-6 w-6"
                                        aria-hidden="true"
                                    />
                                </div>
                                <h2 className="text-base font-bold text-slate-900">
                                    Asisten Pencarian Arsip ARSIFY AI
                                </h2>
                                <p className="mt-1 max-w-md text-xs text-slate-500">
                                    Tanyakan surat masuk, surat keluar, atau
                                    riwayat disposisi dalam bahasa Indonesia.
                                    Hasil dibatasi otomatis sesuai hak akses
                                    role Anda.
                                </p>
                                <div className="mt-5 flex flex-wrap justify-center gap-2">
                                    {suggestedPrompts.map((prompt) => (
                                        <button
                                            key={prompt}
                                            type="button"
                                            onClick={() => sendQuestion(prompt)}
                                            className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 sm:text-center"
                                        >
                                            {prompt}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            messages.map((msg) => (
                                <div
                                    key={msg.id}
                                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                                >
                                    <div
                                        className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed break-words sm:max-w-2xl ${
                                            msg.role === 'user'
                                                ? 'bg-blue-700 whitespace-pre-line text-white'
                                                : 'border border-slate-200 bg-slate-50 text-slate-800'
                                        }`}
                                    >
                                        {msg.role === 'assistant' ? (
                                            <MiniMarkdown text={msg.content} />
                                        ) : (
                                            msg.content
                                        )}
                                    </div>

                                    {msg.role === 'assistant' &&
                                        msg.references &&
                                        msg.references.length > 0 && (
                                            <div className="mt-2 grid w-full max-w-2xl gap-2 sm:grid-cols-2">
                                                {msg.references.map(
                                                    (ref, idx) => (
                                                        <Link
                                                            key={`${ref.document_type}-${ref.document_id}`}
                                                            href={ref.url}
                                                            className="min-h-11 rounded-xl border border-blue-200 bg-white p-2.5 text-xs transition hover:bg-blue-50"
                                                        >
                                                            <span className="font-semibold text-blue-700">
                                                                [{idx + 1}]{' '}
                                                                {ref.type_label}
                                                            </span>
                                                            <p className="mt-0.5 line-clamp-1 font-medium text-slate-900">
                                                                {ref.title}
                                                            </p>
                                                        </Link>
                                                    ),
                                                )}
                                            </div>
                                        )}
                                </div>
                            ))
                        )}
                    </div>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            sendQuestion();
                        }}
                        className="flex flex-col gap-2 border-t border-slate-200 p-3 sm:flex-row sm:p-4"
                    >
                        <input
                            type="text"
                            aria-label="Pertanyaan pencarian arsip"
                            value={chatHttp.data.question}
                            onChange={(e) =>
                                chatHttp.setData('question', e.target.value)
                            }
                            placeholder="Ketik pertanyaan pencarian arsip Anda..."
                            className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                        />
                        <button
                            type="submit"
                            disabled={
                                chatHttp.processing ||
                                !chatHttp.data.question.trim()
                            }
                            className="min-h-11 w-full rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 sm:w-auto"
                        >
                            {chatHttp.processing ? 'Mencari...' : 'Kirim'}
                        </button>
                    </form>
                </div>
            </div>

            <ConfirmDeleteModal
                open={deleteTarget !== null}
                title="Hapus Riwayat Percakapan"
                itemName={deleteTarget ? deleteTarget.title : null}
                description="Percakapan beserta riwayat pesan AI ini akan dihapus permanen."
                processing={deleting}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => {
                    if (!deleteTarget) {
                        return;
                    }
                    setDeleting(true);
                    void deleteConv(deleteTarget.id).finally(() => {
                        setDeleting(false);
                        setDeleteTarget(null);
                    });
                }}
            />
        </AppLayout>
    );
}
