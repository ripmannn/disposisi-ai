<?php

namespace Database\Factories;

use App\Enums\ExtractionStatus;
use App\Enums\IncomingLetterStatus;
use App\Enums\LetterUrgency;
use App\Models\IncomingLetter;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<IncomingLetter>
 */
class IncomingLetterFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'agenda_number' => 'AGD-'.now()->year.'-'.fake()->unique()->numerify('####'),
            'letter_number' => strtoupper(fake()->bothify('B-###/SET/##/2026')),
            'letter_date' => fake()->dateTimeBetween('-30 days', '-2 days')->format('Y-m-d'),
            'received_date' => fake()->dateTimeBetween('-2 days', 'now')->format('Y-m-d'),
            'sender' => fake()->company(),
            'subject' => fake()->sentence(6),
            'urgency' => LetterUrgency::Biasa,
            'status' => IncomingLetterStatus::Final,
            'extraction_status' => ExtractionStatus::Skipped,
            'created_by' => User::factory(),
        ];
    }

    public function draft(): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => IncomingLetterStatus::Draft,
        ]);
    }

    public function confidential(): static
    {
        return $this->state(fn (array $attributes): array => [
            'urgency' => LetterUrgency::Rahasia,
            'extraction_status' => ExtractionStatus::Skipped,
        ]);
    }
}
