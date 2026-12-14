<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('proof_photos', function (Blueprint $table) {
            $table->id();
            $table->morphs('photoable'); // ProofRequest หรือ Challenge
            $table->string('angle', 20);
            $table->string('path');
            $table->string('watermark_code', 16);
            $table->timestamp('captured_at'); // เวลา server
            $table->string('sha256', 64);
            $table->timestamps();

            $table->unique(['photoable_type', 'photoable_id', 'angle']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('proof_photos');
    }
};
