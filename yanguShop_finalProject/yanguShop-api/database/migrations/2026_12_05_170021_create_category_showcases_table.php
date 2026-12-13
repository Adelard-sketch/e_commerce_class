<?php
/*
This migration creates or updates homepage category showcases.
AI contribution: 29%; Personal effort: 71%.
With AI, I checked the expected behavior around homepage category showcases.
I learned to keep homepage category showcases aligned with the rest of the app.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('fnl_category_showcases', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('title');
            $table->string('kicker')->nullable();
            $table->text('description');
            $table->text('image');
            $table->string('category');
            $table->unsignedTinyInteger('span')->default(1);
            $table->boolean('is_active')->default(true);
            $table->integer('order')->default(0);
            $table->string('button_text')->default('Explore Collection');
            $table->timestamps();

            $table->index(['is_active', 'order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fnl_category_showcases');
    }
};