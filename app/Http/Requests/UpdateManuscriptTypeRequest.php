<?php

namespace App\Http\Requests;

use App\Models\ManuscriptType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateManuscriptTypeRequest extends FormRequest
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
        $manuscriptType = $this->route('manuscriptType');
        $id = $manuscriptType instanceof ManuscriptType ? $manuscriptType->id : null;

        return [
            'code' => ['required', 'string', 'max:30', Rule::unique('manuscript_types', 'code')->ignore($id)],
            'name' => ['required', 'string', 'max:255'],
            'is_active' => ['boolean'],
        ];
    }
}
