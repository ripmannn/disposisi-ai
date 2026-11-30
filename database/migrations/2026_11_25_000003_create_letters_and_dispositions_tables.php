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
        Schema::create('incoming_letters', function (Blueprint $table): void {
            $table->id();
            $table->string('agenda_number', 100)->nullable()->unique();
            $table->string('letter_number', 150)->nullable()->index();
            $table->date('letter_date')->nullable()->index();
            $table->date('received_date')->nullable()->index();
            $table->string('sender')->nullable()->index();
            $table->string('subject')->nullable()->index();
            $table->string('urgency', 30)->default('Biasa')->index();
            $table->string('file_path')->nullable();
            $table->string('file_name')->nullable();
            $table->string('file_mime', 100)->nullable();
            $table->unsignedBigInteger('file_size')->nullable();
            $table->string('status', 30)->default('draft')->index();
            $table->string('extraction_status', 30)->default('skipped')->index();
            $table->json('extracted_metadata')->nullable();
            $table->text('extraction_error')->nullable();
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('verified_at')->nullable();
            $table->foreignId('created_by')->constrained('users');
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('outgoing_letters', function (Blueprint $table): void {
            $table->id();
            $table->string('letter_number', 150)->unique();
            $table->foreignId('manuscript_type_id')->constrained('manuscript_types');
            $table->foreignId('letter_level_id')->constrained('letter_levels');
            $table->foreignId('classification_id')->constrained('classifications');
            $table->date('letter_date')->index();
            $table->string('recipient')->index();
            $table->string('subject')->index();
            $table->text('notes')->nullable();
            $table->string('file_path')->nullable();
            $table->string('file_name')->nullable();
            $table->foreignId('created_by')->constrained('users');
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('dispositions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('incoming_letter_id')->constrained('incoming_letters')->cascadeOnDelete();
            $table->string('disposition_number', 100)->unique();
            $table->text('instruction');
            $table->text('notes')->nullable();
            $table->string('document_path')->nullable();
            $table->string('status', 30)->default('pending')->index();
            $table->date('due_date')->nullable();
            $table->foreignId('created_by')->constrained('users');
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('disposition_recipients', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('disposition_id')->constrained('dispositions')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('status', 30)->default('pending')->index();
            $table->text('response_notes')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->unique(['disposition_id', 'user_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('disposition_recipients');
        Schema::dropIfExists('dispositions');
        Schema::dropIfExists('outgoing_letters');
        Schema::dropIfExists('incoming_letters');
    }
};
