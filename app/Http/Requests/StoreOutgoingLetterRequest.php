<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreOutgoingLetterRequest extends FormRequest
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
        $maxSizeKb = ((int) config('arsify.ai.max_file_size_mb', 10)) * 1024;

        return [
            'manuscript_type_id' => ['required', 'exists:manuscript_types,id'],
            'letter_level_id' => ['required', 'exists:letter_levels,id'],
            'classification_id' => ['required', 'exists:classifications,id'],
            'letter_date' => ['required', 'date'],
            'recipient' => ['required', 'string', 'max:255'],
            'subject' => ['required', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
            'file' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png', 'max:'.$maxSizeKb],
        ];
    }
}
