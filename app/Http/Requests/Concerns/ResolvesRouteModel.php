<?php

namespace App\Http\Requests\Concerns;

use Illuminate\Database\Eloquent\Model;

trait ResolvesRouteModel
{
    /**
     * Resolve the bound route model's id, tolerating snake_case and camelCase
     * parameter names.
     *
     * Resource routes use the snake_case form (e.g. {incoming_letter}) while
     * manually defined routes often use camelCase (e.g. {incomingLetter}), so
     * looking up only one key would silently break unique-ignore rules.
     */
    protected function boundRouteId(string $snakeKey, string $camelKey): ?int
    {
        $value = $this->route($snakeKey) ?? $this->route($camelKey);

        return match (true) {
            $value instanceof Model => (int) $value->getKey(),
            is_numeric($value) => (int) $value,
            default => null,
        };
    }
}
