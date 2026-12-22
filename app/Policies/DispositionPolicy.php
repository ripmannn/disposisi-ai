<?php

namespace App\Policies;

use App\Enums\DispositionStage;
use App\Enums\DispositionStatus;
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

    /**
     * Sekretaris sends the disposal back up to the Kepala Biro for approval.
     */
    public function submitToChief(User $user, Disposition $disposition): bool
    {
        return $user->hasPermission('dispositions.forward')
            && $disposition->stage === DispositionStage::AwaitingSecretary;
    }

    /**
     * Kepala Biro approves, returning it to the Sekretaris to forward.
     */
    public function approveByChief(User $user, Disposition $disposition): bool
    {
        return $user->hasPermission('dispositions.update')
            && $disposition->stage === DispositionStage::AwaitingChief;
    }

    /**
     * Ketua Tim accepts the forwarded disposition.
     *
     * Ditentukan oleh status penerima milik user ini sendiri, bukan tahap
     * disposisi secara keseluruhan: bila diteruskan ke beberapa Ketua Tim,
     * tahap tetap "menunggu ACC" sampai semuanya ACC, padahal Ketua Tim yang
     * sudah ACC tidak boleh ACC lagi.
     */
    public function accept(User $user, Disposition $disposition): bool
    {
        return $user->hasPermission('dispositions.respond')
            && $disposition->stage === DispositionStage::AwaitingTeam
            && $disposition->recipients()
                ->where('user_id', $user->id)
                ->where('status', '!=', DispositionStatus::Completed->value)
                ->exists();
    }

    /**
     * Ketua Tim cancels their own acceptance. Boleh selama tahapnya sudah di
     * Ketua Tim (masih menunggu yang lain, atau sudah selesai semua).
     */
    public function revert(User $user, Disposition $disposition): bool
    {
        return $user->hasPermission('dispositions.respond')
            && in_array($disposition->stage, [DispositionStage::AwaitingTeam, DispositionStage::Done], true)
            && $disposition->recipients()
                ->where('user_id', $user->id)
                ->where('status', DispositionStatus::Completed->value)
                ->exists();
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
