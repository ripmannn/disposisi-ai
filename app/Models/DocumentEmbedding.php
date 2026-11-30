<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $document_type
 * @property int $document_id
 * @property string $title
 * @property string $content
 * @property array<string, mixed>|null $metadata
 * @property list<float>|null $embedding
 * @property Carbon|null $created_at
 */
#[Fillable([
    'document_type',
    'document_id',
    'title',
    'content',
    'metadata',
    'embedding',
    'created_at',
])]
class DocumentEmbedding extends Model
{
    public const UPDATED_AT = null;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'metadata' => 'array',
            'embedding' => 'array',
            'created_at' => 'datetime',
        ];
    }
}
