<?php

namespace App\Policies;

use App\Models\OutgoingLetter;
use App\Models\User;

class OutgoingLetterPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasPermission('outgoing_letters.view');
    }

    public function view(User $user, OutgoingLetter $outgoingLetter): bool
    {
        return $user->hasPermission('outgoing_letters.view');
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('outgoing_letters.create');
    }

    public function update(User $user, OutgoingLetter $outgoingLetter): bool
    {
        return $user->hasPermission('outgoing_letters.update');
    }

    public function delete(User $user, OutgoingLetter $outgoingLetter): bool
    {
        return $user->hasPermission('outgoing_letters.delete');
    }

    public function forceDelete(User $user, OutgoingLetter $outgoingLetter): bool
    {
        return $user->hasPermission('outgoing_letters.force_delete');
    }
}
