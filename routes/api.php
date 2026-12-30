<?php

use App\Http\Controllers\Api\AiChatApiController;
use App\Http\Controllers\Api\DispositionApiController;
use App\Http\Controllers\Api\EventApiController;
use App\Http\Controllers\Api\IncomingLetterApiController;
use App\Http\Controllers\Api\OcrApiController;
use App\Http\Controllers\Api\OutgoingLetterApiController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'active'])->name('api.')->group(function (): void {
    // Incoming Letters async / bulk endpoints
    Route::post('/incoming-letters/{incomingLetter}/ai-extract', [IncomingLetterApiController::class, 'aiExtract'])
        ->name('incoming-letters.ai-extract');
    Route::get('/incoming-letters/export', [IncomingLetterApiController::class, 'export'])
        ->name('incoming-letters.export');
    Route::post('/incoming-letters/import', [IncomingLetterApiController::class, 'import'])
        ->name('incoming-letters.import');

    // Outgoing Letters async / numbering / export
    Route::get('/outgoing-letters/export', [OutgoingLetterApiController::class, 'export'])
        ->name('outgoing-letters.export');
    Route::post('/outgoing-letters/preview-number', [OutgoingLetterApiController::class, 'previewNumber'])
        ->name('outgoing-letters.preview-number');

    // Dispositions DOCX generation & download
    Route::post('/dispositions/{disposition}/generate', [DispositionApiController::class, 'generateDocx'])
        ->name('dispositions.generate');
    Route::get('/dispositions/{disposition}/download', [DispositionApiController::class, 'downloadDocx'])
        ->name('dispositions.download');

    // Events export
    Route::get('/events/export', [EventApiController::class, 'export'])
        ->name('events.export');

    // Local OCR (no AI) for the incoming-letter OCR mode
    Route::post('/ocr/extract', [OcrApiController::class, 'extract'])->name('ocr.extract');
    Route::post('/ocr/render', [OcrApiController::class, 'render'])->name('ocr.render');

    // AI Assistant RAG chat & history
    Route::post('/ai/chat', [AiChatApiController::class, 'chat'])
        ->middleware('throttle:ai-chat')
        ->name('ai.chat');
    Route::get('/ai/conversations', [AiChatApiController::class, 'conversations'])->name('ai.conversations.index');
    Route::get('/ai/conversations/{conversation}', [AiChatApiController::class, 'showConversation'])->name('ai.conversations.show');
    Route::delete('/ai/conversations/{conversation}', [AiChatApiController::class, 'deleteConversation'])->name('ai.conversations.destroy');
});
