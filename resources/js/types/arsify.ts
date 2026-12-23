export type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

export type Paginated<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    links: PaginationLink[];
};

export type ExtractedField = {
    value: string | null;
    confidence: number;
};

export type ExtractedMetadata = {
    letter_number?: ExtractedField;
    letter_date?: ExtractedField;
    sender?: ExtractedField;
    subject?: ExtractedField;
};

export type IncomingLetter = {
    id: number;
    agenda_number: string | null;
    letter_number: string | null;
    letter_date: string | null;
    received_date: string | null;
    sender: string | null;
    sender_code: string | null;
    subject: string | null;
    urgency:
        | 'Biasa'
        | 'Penting'
        | 'Sangat Penting'
        | 'Rahasia'
        | 'Sangat Rahasia';
    file_path: string | null;
    file_name: string | null;
    file_mime: string | null;
    file_size: number | null;
    status: 'draft' | 'final' | 'archived';
    extraction_status:
        | 'pending'
        | 'processing'
        | 'success'
        | 'failed'
        | 'skipped';
    extracted_metadata: ExtractedMetadata | null;
    extraction_error: string | null;
    verified_at: string | null;
    created_at: string;
    dispositions_count?: number;
    creator?: { id: number; name: string };
    verifier?: { id: number; name: string };
    dispositions?: Disposition[];
};

export type Classification = {
    id: number;
    code: string;
    name: string;
    description?: string | null;
    is_active: boolean;
};

export type ManuscriptType = {
    id: number;
    code: string;
    name: string;
    is_active: boolean;
};

export type LetterLevel = {
    id: number;
    code: string;
    name: string;
    is_active: boolean;
};

export type Sender = {
    id: number;
    code: string;
    name: string;
    is_active: boolean;
};

export type OutgoingLetter = {
    id: number;
    letter_number: string;
    manuscript_type_id: number;
    letter_level_id: number;
    classification_id: number;
    letter_date: string;
    recipient: string;
    subject: string;
    notes: string | null;
    file_path: string | null;
    file_name: string | null;
    created_at: string;
    manuscript_type?: ManuscriptType;
    letter_level?: LetterLevel;
    classification?: Classification;
    creator?: { id: number; name: string };
};

export type DispositionRecipient = {
    id: number;
    disposition_id: number;
    user_id: number;
    status: 'pending' | 'in_progress' | 'completed';
    response_notes: string | null;
    completed_at: string | null;
    user?: {
        id: number;
        name: string;
        position?: string | null;
        unit?: string | null;
    };
};

export type Disposition = {
    id: number;
    incoming_letter_id: number;
    disposition_number: string;
    instruction: string;
    actions?: number[] | null;
    forward_entry_ids?: number[] | null;
    notes: string | null;
    attachment_info?: string | null;
    document_path: string | null;
    status: 'pending' | 'in_progress' | 'completed';
    stage: 'awaiting_chief' | 'awaiting_secretary' | 'awaiting_team' | 'done';
    due_date: string | null;
    completed_at: string | null;
    created_at: string;
    incoming_letter?: IncomingLetter;
    recipients?: DispositionRecipient[];
    creator?: { id: number; name: string; position?: string | null };
    /** Hanya di daftar disposisi: disposisi ini menunggu tindakan user login. */
    needs_my_action?: boolean;
};

export type ForwardRosterMember = {
    id: number;
    name: string;
};

export type ForwardRosterOption = {
    id: number;
    number: number;
    division_name: string;
    selected: boolean;
    members: ForwardRosterMember[];
};

export type EventItem = {
    id: number;
    title: string;
    start_at: string;
    end_at: string;
    location: string | null;
    event_type: string;
    notes: string | null;
    participant_ids: number[];
    participants: Array<{ id: number; name: string; position?: string | null }>;
    creator_name?: string | null;
};

export type AiReference = {
    document_type: string;
    document_id: number;
    type_label: string;
    title: string;
    snippet: string;
    url: string;
    score: number;
};

export type AiMessageItem = {
    id: number;
    conversation_id: number;
    role: 'user' | 'assistant';
    content: string;
    references: AiReference[] | null;
    created_at: string;
};

export type AiConversationItem = {
    id: number;
    title: string;
    updated_at: string;
    messages?: AiMessageItem[];
};
