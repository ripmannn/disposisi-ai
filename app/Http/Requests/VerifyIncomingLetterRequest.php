<?php

namespace App\Http\Requests;

use App\Enums\LetterUrgency;
use App\Http\Requests\Concerns\ResolvesRouteModel;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class VerifyIncomingLetterRequest extends FormRequest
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

        return [
            'agenda_number' => [
                'nullable',
                'string',
                'max:100',
                Rule::unique('incoming_letters', 'agenda_number')->ignore($letterId),
            ],
            'letter_number' => ['required', 'string', 'max:150'],
            'letter_date' => ['required', 'date'],
            'received_date' => ['required', 'date'],
            'sender' => ['required', 'string', 'max:255'],
            'sender_code' => ['nullable', 'string', 'max:50'],
            'subject' => ['required', 'string', 'max:255'],
            'urgency' => ['required', Rule::in(LetterUrgency::values())],
        ];
    }
}
