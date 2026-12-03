<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\ResolvesRouteModel;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateOutgoingLetterRequest extends FormRequest
{
    use ResolvesRouteModel;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $letterId = $this->boundRouteId('outgoing_letter', 'outgoingLetter');
        $maxSizeKb = ((int) config('arsify.ai.max_file_size_mb', 10)) * 1024;

        return [
            'letter_number' => [
                'required',
                'string',
                'max:150',
                Rule::unique('outgoing_letters', 'letter_number')->ignore($letterId),
            ],
            'letter_date' => ['required', 'date'],
            'recipient' => ['required', 'string', 'max:255'],
            'subject' => ['required', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
            'file' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png', 'max:'.$maxSizeKb],
        ];
    }
}
