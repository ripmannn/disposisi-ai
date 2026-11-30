<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AiConversation;
use App\Models\AiMessage;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\GeminiService;
use App\Services\SemanticSearchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class AiChatApiController extends Controller
{
    public function chat(
        Request $request,
        SemanticSearchService $semanticSearch,
        GeminiService $geminiService,
        ActivityLogger $activityLogger,
    ): JsonResponse {
        /** @var User $user */
        $user = $request->user();

        if (! $user->hasPermission('ai_assistant.use')) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak memiliki akses ke AI Assistant.',
                'data' => null,
                'meta' => null,
            ], 403);
        }

        $validated = $request->validate([
            'question' => ['required', 'string', 'max:2000'],
            'conversation_id' => ['nullable', 'integer', 'exists:ai_conversations,id'],
        ]);

        $conversation = null;
        if (! empty($validated['conversation_id'])) {
            $conversation = AiConversation::query()
                ->where('id', $validated['conversation_id'])
                ->where('user_id', $user->id)
                ->firstOrFail();
        } else {
            $conversation = AiConversation::query()->create([
                'user_id' => $user->id,
                'title' => Str::limit($validated['question'], 80),
            ]);
        }

        $history = $conversation->messages()
            ->orderBy('id')
            ->get(['role', 'content'])
            ->map(static fn (AiMessage $m): array => ['role' => $m->role, 'content' => $m->content])
            ->values()
            ->all();

        $userMessage = AiMessage::query()->create([
            'conversation_id' => $conversation->id,
            'role' => 'user',
            'content' => $validated['question'],
            'created_at' => now(),
        ]);

        $references = $semanticSearch->search($validated['question'], $user, 5);
        $answerText = $geminiService->chatWithContext($validated['question'], $references, $history);

        $assistantMessage = AiMessage::query()->create([
            'conversation_id' => $conversation->id,
            'role' => 'assistant',
            'content' => $answerText,
            'references' => $references,
            'created_at' => now(),
        ]);

        $conversation->touch();

        $activityLogger->log(
            action: 'ai_query',
            module: 'ai_assistant',
            recordId: $conversation->id,
            description: 'Mengajukan pencarian arsip ke AI Assistant.',
            newValues: ['references_count' => count($references)],
        );

        return response()->json([
            'success' => true,
            'message' => 'Jawaban AI Assistant berhasil dibuat.',
            'data' => [
                'conversation' => $conversation->fresh(['messages' => fn ($q) => $q->orderBy('id')]),
                'user_message' => $userMessage,
                'assistant_message' => $assistantMessage,
                'references' => $references,
            ],
            'meta' => null,
        ]);
    }

    public function conversations(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $conversations = AiConversation::query()
            ->where('user_id', $user->id)
            ->latest('updated_at')
            ->get();

        return response()->json([
            'success' => true,
            'message' => 'Daftar percakapan AI berhasil dimuat.',
            'data' => $conversations,
            'meta' => null,
        ]);
    }

    public function showConversation(Request $request, AiConversation $conversation): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if ($conversation->user_id !== $user->id) {
            abort(403);
        }

        $conversation->load(['messages' => fn ($q) => $q->orderBy('id')]);

        return response()->json([
            'success' => true,
            'message' => 'Detail percakapan AI berhasil dimuat.',
            'data' => $conversation,
            'meta' => null,
        ]);
    }

    public function deleteConversation(Request $request, AiConversation $conversation): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if ($conversation->user_id !== $user->id) {
            abort(403);
        }

        $conversation->delete();

        return response()->json([
            'success' => true,
            'message' => 'Percakapan AI berhasil dihapus.',
            'data' => null,
            'meta' => null,
        ]);
    }
}
