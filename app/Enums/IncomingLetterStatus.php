<?php

namespace App\Enums;

enum IncomingLetterStatus: string
{
    case Draft = 'draft';
    case Final = 'final';
    case Archived = 'archived';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(static fn (self $case): string => $case->value, self::cases());
    }
}
