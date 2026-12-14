<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // token ที่ระบบออกให้ตอนเปิดกล้อง — รูปที่ไม่ได้มาจาก session นี้ server ปฏิเสธ
        Schema::create('capture_sessions', function (Blueprint $table) {
            $table->id();
            $table->string('token_hash', 64)->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->morphs('capturable'); // ProofRequest หรือ Challenge
            $table->timestamp('expires_at');
            $table->timestamps();
        });

        // QR จากคอมพิวเตอร์ → เปิดต่อบนมือถือ (ใช้ครั้งเดียว อายุ 10 นาที)
        Schema::create('handoff_tokens', function (Blueprint $table) {
            $table->id();
            $table->string('token_hash', 64)->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('item_id')->constrained()->cascadeOnDelete();
            $table->string('target_path');
            $table->timestamp('expires_at');
            $table->timestamp('used_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('handoff_tokens');
        Schema::dropIfExists('capture_sessions');
    }
};
