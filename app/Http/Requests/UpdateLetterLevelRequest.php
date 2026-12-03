<?php

namespace App\Http\Requests;

use App\Models\LetterLevel;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateLetterLevelRequest extends FormRequest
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
        $letterLevel = $this->route('letterLevel');
        $id = $letterLevel instanceof LetterLevel ? $letterLevel->id : null;

        return [
            'code' => ['required', 'string', 'max:30', Rule::unique('letter_levels', 'code')->ignore($id)],
            'name' => ['required', 'string', 'max:255'],
            'is_active' => ['boolean'],
        ];
    }
}
