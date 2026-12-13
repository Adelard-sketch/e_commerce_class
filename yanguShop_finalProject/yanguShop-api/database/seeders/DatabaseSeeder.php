<?php
/*
This seeder loads the initial records used during local setup.
AI contribution: 26%; Personal effort: 74%.
AI helped me make the purpose of the initial records used during local setup clearer.
I learned to keep the initial records used during local setup easy to test and maintain.
*/

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        User::factory()->create([
            'name' => 'Test User',
            'email' => 'test@example.com',
        ]);
    }
}