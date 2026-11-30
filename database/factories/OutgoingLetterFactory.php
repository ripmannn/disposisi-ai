<?php

namespace Database\Factories;

use App\Models\Classification;
use App\Models\LetterLevel;
use App\Models\ManuscriptType;
use App\Models\OutgoingLetter;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OutgoingLetter>
 */
class OutgoingLetterFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'letter_number' => 'B/'.fake()->unique()->numerify('###').'/ND/OT.01.01/XI/2026',
            'manuscript_type_id' => fn () => ManuscriptType::query()->inRandomOrder()->value('id')
                ?? ManuscriptType::query()->create(['name' => 'Nota Dinas', 'code' => 'ND', 'is_active' => true])->id,
            'letter_level_id' => fn () => LetterLevel::query()->inRandomOrder()->value('id')
                ?? LetterLevel::query()->create(['name' => 'Biasa', 'code' => 'B', 'is_active' => true])->id,
            'classification_id' => fn () => Classification::query()->inRandomOrder()->value('id')
                ?? Classification::query()->create(['code' => 'OT.01.01', 'name' => 'Organisasi dan Tata Laksana', 'is_active' => true])->id,
            'letter_date' => fake()->dateTimeBetween('-30 days', 'now')->format('Y-m-d'),
            'recipient' => fake()->company(),
            'subject' => fake()->sentence(6),
            'created_by' => User::factory(),
        ];
    }
}
