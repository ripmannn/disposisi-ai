<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('forward_roster_entries', function (Blueprint $table): void {
            $table->id();
            $table->unsignedInteger('sort_order')->default(0)->index();
            $table->string('division_name');
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('forward_roster_members', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('forward_roster_entry_id')->constrained('forward_roster_entries')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('forward_roster_members');
        Schema::dropIfExists('forward_roster_entries');
    }
};
