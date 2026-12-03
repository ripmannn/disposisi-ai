<?php

namespace App\Http\Requests;

use App\Models\ForwardRosterEntry;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateForwardRosterEntryRequest extends FormRequest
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
        $entry = $this->route('entry');
        $entryId = $entry instanceof ForwardRosterEntry ? $entry->id : null;

        return [
            'division_name' => ['required', 'string', 'max:255'],
            'sort_order' => ['nullable', 'integer', 'min:1', Rule::unique('forward_roster_entries', 'sort_order')->ignore($entryId)],
            'is_active' => ['boolean'],
            'member_user_ids' => ['nullable', 'array'],
            'member_user_ids.*' => ['integer', 'exists:users,id'],
        ];
    }
}
