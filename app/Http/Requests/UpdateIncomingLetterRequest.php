<?php

namespace App\Http\Requests;

use App\Enums\LetterUrgency;
use App\Http\Requests\Concerns\ResolvesRouteModel;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateIncomingLetterRequest extends FormRequest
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
        $letterId = $this->boundRouteId('incoming_letter', 'incomingLetter');
        $maxSizeKb = ((int) config('arsify.ai.max_file_size_mb', 10)) * 1024;

        return [
            'agenda_number' => [
                'required',
                'string',
                'max:100',
                Rule::unique('incoming_letters', 'agenda_number')->ignore($letterId),
            ],
            'letter_number' => ['nullable', 'string', 'max:150'],
            'letter_date' => ['nullable', 'date'],
            'received_date' => ['nullable', 'date'],
            'sender' => ['nullable', 'string', 'max:255'],
            'sender_code' => ['nullable', 'string', 'max:50'],
            'subject' => ['nullable', 'string', 'max:255'],
            'urgency' => ['required', Rule::in(LetterUrgency::values())],
            'file' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:'.$maxSizeKb],
        ];
    }
}
