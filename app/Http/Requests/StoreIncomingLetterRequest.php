<?php

namespace App\Http\Requests;

use App\Enums\LetterUrgency;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreIncomingLetterRequest extends FormRequest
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
        $isManual = in_array((string) $this->input('mode', 'manual'), ['manual', 'ocr'], true);
        $maxSizeKb = ((int) config('arsify.ai.max_file_size_mb', 10)) * 1024;

        return [
            'mode' => ['required', Rule::in(['manual', 'ai', 'ocr'])],
            'agenda_number' => ['nullable', 'string', 'max:100', Rule::unique('incoming_letters', 'agenda_number')],
            'letter_number' => [Rule::requiredIf($isManual), 'nullable', 'string', 'max:150'],
            'letter_date' => [Rule::requiredIf($isManual), 'nullable', 'date'],
            'received_date' => ['required', 'date'],
            'sender' => [Rule::requiredIf($isManual), 'nullable', 'string', 'max:255'],
            'sender_code' => ['nullable', 'string', 'max:50'],
            'subject' => [Rule::requiredIf($isManual), 'nullable', 'string', 'max:255'],
            'urgency' => ['required', Rule::in(LetterUrgency::values())],
            'file' => [Rule::requiredIf(! $isManual), 'nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:'.$maxSizeKb],
        ];
    }
}
