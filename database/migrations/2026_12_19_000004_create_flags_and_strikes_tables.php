<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * ข้อ 3: Flag ผู้ขาย + strike
 * - flags: เรื่องที่สงสัยว่าตั้งใจโกง รอ Supervisor ยืนยัน/ยกเลิก
 * - strikes: Flag ที่ Supervisor ยืนยันแล้ว (นับย้อนหลัง 180 วัน ครบ 3 แบน)
 * - users: สถานะร้าน (ระงับชั่วคราวระหว่างรอ F2/F4, ห้ามลงขายใหม่ถึงวันไหน, แบน)
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('flags', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('item_id')->nullable()->constrained('items')->nullOnDelete();
            $table->foreignId('proof_request_id')->nullable()->constrained('proof_requests')->nullOnDelete();
            // verifier | buyer | auto
            $table->string('source', 20);
            $table->string('reason_code', 5);
            $table->text('note')->nullable();
            $table->foreignId('reporter_id')->nullable()->constrained('users')->nullOnDelete();
            // F2/F4 จาก Stock Verifier → ระงับร้านทันทีระหว่างรอ Supervisor
            $table->boolean('holds_shop')->default(false);
            // open | confirmed | dismissed
            $table->string('status', 12)->default('open')->index();
            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();
            $table->text('decision_note')->nullable();
            $table->timestamps();

            $table->index(['seller_id', 'status']);
        });

        Schema::create('strikes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('flag_id')->nullable()->constrained('flags')->nullOnDelete();
            // ลำดับ strike ภายในช่วงนับ (1, 2, 3)
            $table->unsignedTinyInteger('number');
            // warn | suspend | ban
            $table->string('effect', 12);
            $table->foreignId('issued_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['seller_id', 'created_at']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('shop_held_at')->nullable();
            $table->timestamp('listing_suspended_until')->nullable();
            $table->timestamp('banned_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['shop_held_at', 'listing_suspended_until', 'banned_at']);
        });
        Schema::dropIfExists('strikes');
        Schema::dropIfExists('flags');
    }
};
