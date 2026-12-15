<?php

namespace App\Policies;

use App\Enums\DispositionStage;
use App\Models\Disposition;
use App\Models\User;

class DispositionPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasPermission('dispositions.view');
    }

    public function view(User $user, Disposition $disposition): bool
    {
        if (! $user->hasPermission('dispositions.view')) {
            return false;
        }

        if ($this->seesEveryDisposition($user)) {
            return true;
        }

        return $disposition->recipients()->where('user_id', $user->id)->exists()
            || $disposition->created_by === $user->id;
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('dispositions.create');
    }

    public function update(User $user, Disposition $disposition): bool
    {
        return $user->hasPermission('dispositions.update');
    }

    public function forward(User $user, Disposition $disposition): bool
    {
        return $user->hasPermission('dispositions.forward')
            && $disposition->stage === DispositionStage::AwaitingSecretary;
    }

    public function respond(User $user, Disposition $disposition): bool
    {
        if (! $user->hasPermission('dispositions.respond')) {
            return false;
        }

        if ($user->hasPermission('dispositions.update')) {
            return true;
        }

        return $disposition->recipients()->where('user_id', $user->id)->exists();
    }

    public function generateDocx(User $user, Disposition $disposition): bool
    {
        return $user->hasPermission('dispositions.generate_docx')
            && $this->view($user, $disposition);
    }

    public function delete(User $user, Disposition $disposition): bool
    {
        return $user->hasPermission('dispositions.delete');
    }

    /**
     * Kepala Biro (disposer) and Sekretaris (forwarder) oversee every disposition.
     */
    private function seesEveryDisposition(User $user): bool
    {
        return $user->hasPermission('dispositions.create')
            || $user->hasPermission('dispositions.forward');
    }
}
