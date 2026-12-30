<?php

return [
    'ai' => [
        'max_file_size_mb' => (int) env('ARSIFY_MAX_FILE_SIZE_MB', 10),
        'max_pdf_pages' => (int) env('ARSIFY_MAX_PDF_PAGES', 10),
        'allowed_mimes' => ['application/pdf', 'image/jpeg', 'image/png'],
        'block_confidential' => (bool) env('ARSIFY_BLOCK_CONFIDENTIAL', true),
        'gemini_model' => env('GEMINI_MODEL', 'gemini-3.5-flash-lite'),
        'gemini_embedding_model' => env('GEMINI_EMBEDDING_MODEL', 'text-embedding-004'),
        'gemini_api_key' => env('GEMINI_API_KEY'),
        'gemini_base_url' => env('GEMINI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta'),
        'tesseract_binary' => env('TESSERACT_BINARY', 'tesseract'),
        'pdftoppm_binary' => env('PDFTOPPM_BINARY', 'pdftoppm'),
        'pdftotext_binary' => env('PDFTOTEXT_BINARY', 'pdftotext'),
        'min_confidence' => (float) env('ARSIFY_AI_MIN_CONFIDENCE', 0.45),
        'use_vision' => (bool) env('ARSIFY_AI_USE_VISION', false),
        // Batas pertanyaan Tanya AI per pengguna (melindungi kuota/biaya Gemini).
        'chat_per_minute' => (int) env('ARSIFY_AI_CHAT_PER_MINUTE', 10),
        'chat_per_day' => (int) env('ARSIFY_AI_CHAT_PER_DAY', 200),
    ],

    'indexing' => [
        // Semantic archive indexing runs off the request lifecycle. Set this to
        // true only for demos where you accept a slower first search request.
        'auto_index_on_search' => (bool) env('ARSIFY_AUTO_INDEX_ON_SEARCH', false),
    ],

    'sso' => [
        'bps_enabled' => (bool) env('BPS_SSO_ENABLED', false),
        'client_id' => env('BPS_SSO_CLIENT_ID'),
        'client_secret' => env('BPS_SSO_CLIENT_SECRET'),
        'redirect_uri' => env('BPS_SSO_REDIRECT_URI'),
        'authorize_url' => env('BPS_SSO_AUTHORIZE_URL'),
        'token_url' => env('BPS_SSO_TOKEN_URL'),
        'userinfo_url' => env('BPS_SSO_USERINFO_URL'),
    ],

    'disposition' => [
        'institution_name' => env('ARSIFY_INSTITUTION_NAME', 'BADAN PUSAT STATISTIK'),
        'unit_name' => env('ARSIFY_UNIT_NAME', 'SEKRETARIAT UTAMA'),
        'address' => env('ARSIFY_INSTITUTION_ADDRESS', 'Jl. Dr. Sutomo 6-8 Jakarta 10710'),
    ],

    'numbering' => [
        'outgoing_format' => '{level_code}/{sequence}/{manuscript_code}/{classification_code}/{month_roman}/{year}',
        'agenda_prefix' => 'AGD',
    ],
];
