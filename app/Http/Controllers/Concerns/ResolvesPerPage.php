<?php

namespace App\Http\Controllers\Concerns;

use Illuminate\Http\Request;

trait ResolvesPerPage
{
    /**
     * Ukuran halaman yang boleh dipilih pengguna.
     *
     * @var list<int>
     */
    protected array $perPageOptions = [15, 25, 50, 100];

    /**
     * Tentukan jumlah baris per halaman dari ?per_page=… (falback ke opsi pertama).
     */
    protected function resolvePerPage(Request $request): int
    {
        $requested = $request->integer('per_page');

        if (in_array($requested, $this->perPageOptions, true)) {
            return $requested;
        }

        return $this->perPageOptions[0];
    }
}
