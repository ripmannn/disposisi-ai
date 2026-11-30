<?php

namespace App\Http\Controllers;

use App\Models\AiConversation;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AiAssistantController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        $conversations = AiConversation::query()
            ->where('user_id', $user->id)
            ->with(['messages' => fn ($q) => $q->orderBy('id')])
            ->latest('updated_at')
            ->limit(25)
            ->get();

        return Inertia::render('AiAssistant/Index', [
            'conversations' => $conversations,
            'canSearchConfidential' => $user->hasPermission('ai_assistant.search_confidential'),
        ]);
    }
}
