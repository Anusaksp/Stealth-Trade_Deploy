<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('challenges', function (Blueprint $table) {
            $table->id();
            $table->foreignId('item_id')->constrained()->cascadeOnDelete();
            $table->foreignId('buyer_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            $table->string('code', 16);
            $table->json('angles');
            $table->unsignedSmallInteger('tilt');
            $table->string('salt', 64);
            $table->string('commitment_hash', 64);
            // pending | passed | failed | expired | withdrawn
            $table->string('status', 20)->default('pending')->index();
            $table->timestamp('expires_at')->index();
            $table->timestamp('responded_at')->nullable();
            $table->timestamp('result_visible_until')->nullable()->index();
            $table->timestamps();

            $table->index(['item_id', 'buyer_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('challenges');
    }
};
