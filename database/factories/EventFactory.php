<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Event>
 */
class EventFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $start = fake()->dateTimeBetween('now', '+14 days');
        $end = (clone $start)->modify('+2 hours');

        return [
            'title' => fake()->sentence(4),
            'start_at' => $start,
            'end_at' => $end,
            'location' => 'Ruang Rapat Sestama Lt. 2',
            'event_type' => fake()->randomElement(['Rapat', 'Koordinasi', 'Kunjungan', 'Seremonial']),
            'notes' => fake()->optional()->sentence(),
            'created_by' => User::factory(),
        ];
    }
}
