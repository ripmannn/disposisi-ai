<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PreviewOutgoingNumberRequest extends FormRequest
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
            'manuscript_type_id' => ['required', 'exists:manuscript_types,id'],
            'letter_level_id' => ['required', 'exists:letter_levels,id'],
            'classification_id' => ['required', 'exists:classifications,id'],
            'letter_date' => ['required', 'date'],
        ];
    }
}
