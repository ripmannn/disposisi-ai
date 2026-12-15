<?php

namespace App\Enums;

enum DispositionStage: string
{
    case AwaitingChief = 'awaiting_chief';
    case AwaitingSecretary = 'awaiting_secretary';
    case AwaitingTeam = 'awaiting_team';
    case Done = 'done';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(static fn (self $case): string => $case->value, self::cases());
    }

    public function label(): string
    {
        return match ($this) {
            self::AwaitingChief => 'Menunggu ACC Kepala Biro',
            self::AwaitingSecretary => 'Menunggu diteruskan Sekretaris',
            self::AwaitingTeam => 'Menunggu ACC Ketua Tim',
            self::Done => 'Sudah di ACC Ketua Tim',
        };
    }
}
