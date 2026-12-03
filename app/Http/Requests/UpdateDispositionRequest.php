<?php

namespace App\Http\Requests;

use App\Enums\DispositionStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateDispositionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'incoming_letter_id' => ['required', 'exists:incoming_letters,id'],
            'instruction' => ['required', 'string', 'max:2000'],
            'actions' => ['nullable', 'array'],
            'actions.*' => ['integer', 'min:1', 'max:20'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'attachment_info' => ['nullable', 'string', 'max:255'],
            'due_date' => ['nullable', 'date'],
            'status' => ['required', Rule::in(DispositionStatus::values())],
            'forward_entry_ids' => ['required', 'array', 'min:1'],
            'forward_entry_ids.*' => ['integer', 'exists:forward_roster_entries,id'],
        ];
    }
}
