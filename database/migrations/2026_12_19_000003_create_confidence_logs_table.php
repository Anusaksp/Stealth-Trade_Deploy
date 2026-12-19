<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** log คะแนนความมั่นใจ — เขียนเพิ่มอย่างเดียว ห้ามแก้ ห้ามลบ (บังคับที่ model) */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('confidence_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('proof_request_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('suggested_score')->nullable();
            $table->json('breakdown')->nullable();
            $table->unsignedTinyInteger('final_score')->nullable();
            $table->string('decision', 20); // suggested | approved | returned | flagged
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('actor_role', 20); // system | verifier | supervisor | admin
            $table->string('reason', 40)->nullable();
            $table->text('note')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['actor_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('confidence_logs');
    }
};
