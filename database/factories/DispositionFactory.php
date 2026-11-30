<?php

namespace Database\Factories;

use App\Enums\DispositionStatus;
use App\Models\Disposition;
use App\Models\IncomingLetter;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Disposition>
 */
class DispositionFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'incoming_letter_id' => IncomingLetter::factory(),
            'disposition_number' => 'DSP-'.now()->year.'-'.fake()->unique()->numerify('####'),
            'instruction' => 'Mohon ditindaklanjuti dan dilaporkan hasilnya kepada Sekretaris Utama.',
            'notes' => fake()->optional()->sentence(),
            'status' => DispositionStatus::Pending,
            'due_date' => now()->addDays(5)->format('Y-m-d'),
            'created_by' => User::factory(),
        ];
    }
}
