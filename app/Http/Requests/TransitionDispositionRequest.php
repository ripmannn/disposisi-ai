<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class TransitionDispositionRequest extends FormRequest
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
            'action' => ['required', Rule::in(['ajukan', 'acc_chief', 'teruskan', 'terima', 'batal'])],
            'response_notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
