<?php

namespace App\Policies;

use App\Enums\IncomingLetterStatus;
use App\Models\IncomingLetter;
use App\Models\User;

class IncomingLetterPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasPermission('incoming_letters.view');
    }

    public function view(User $user, IncomingLetter $incomingLetter): bool
    {
        if (! $user->hasPermission('incoming_letters.view')) {
            return false;
        }

        // Draft adalah pekerjaan Sekretaris; peran lain tidak boleh melihatnya.
        if (
            $incomingLetter->status === IncomingLetterStatus::Draft
            && ! $user->hasPermission('incoming_letters.create')
        ) {
            return false;
        }

        if ($incomingLetter->isConfidential() && ! $user->hasPermission('incoming_letters.view_confidential')) {
            return false;
        }

        return true;
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('incoming_letters.create');
    }

    public function update(User $user, IncomingLetter $incomingLetter): bool
    {
        if (! $user->hasPermission('incoming_letters.update')) {
            return false;
        }

        if ($incomingLetter->isConfidential() && ! $user->hasPermission('incoming_letters.view_confidential')) {
            return false;
        }

        return true;
    }

    public function verify(User $user, IncomingLetter $incomingLetter): bool
    {
        return $user->hasPermission('incoming_letters.verify')
            && $incomingLetter->status === IncomingLetterStatus::Draft;
    }

    public function delete(User $user, IncomingLetter $incomingLetter): bool
    {
        return $user->hasPermission('incoming_letters.delete');
    }

    public function forceDelete(User $user, IncomingLetter $incomingLetter): bool
    {
        return $user->hasPermission('incoming_letters.force_delete');
    }
}
