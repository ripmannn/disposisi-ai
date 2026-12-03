<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreForwardRosterEntryRequest extends FormRequest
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
            'division_name' => ['required', 'string', 'max:255'],
            'sort_order' => ['nullable', 'integer', 'min:1', Rule::unique('forward_roster_entries', 'sort_order')],
            'is_active' => ['boolean'],
            'member_user_ids' => ['nullable', 'array'],
            'member_user_ids.*' => ['integer', 'exists:users,id'],
        ];
    }
}
