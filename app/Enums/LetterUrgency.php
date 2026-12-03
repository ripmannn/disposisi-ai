<?php

namespace App\Enums;

enum LetterUrgency: string
{
    case Biasa = 'Biasa';
    case Penting = 'Penting';
    case SangatPenting = 'Sangat Penting';
    case Rahasia = 'Rahasia';
    case SangatRahasia = 'Sangat Rahasia';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(static fn (self $case): string => $case->value, self::cases());
    }
};
