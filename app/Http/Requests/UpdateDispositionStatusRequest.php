<?php

namespace App\Http\Requests;

use App\Enums\DispositionStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateDispositionStatusRequest extends FormRequest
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
            'status' => ['required', Rule::in(DispositionStatus::values())],
            'response_notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
