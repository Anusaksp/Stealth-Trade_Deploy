<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * เฟส 3: challenge แบบผู้ซื้อพิมพ์คำขอเอง + คิว + ค่า Point + ผู้ขายรายงานคำขอ
 * และตาราง challenge_stats เก็บตัวเลขไว้ทำสถิติหลังลบรูปและผล (24 ชม.)
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('challenges', function (Blueprint $table) {
            // คำขอที่ผู้ซื้อพิมพ์ (null = challenge แบบเก่าที่สุ่มมุม)
            $table->string('request_text', 200)->nullable()->after('code');
            $table->unsignedTinyInteger('photo_count')->nullable()->after('request_text');
            // ผู้ซื้อตัดสินว่ารูปตรงคำขอไหม: match | mismatch | auto
            $table->string('buyer_verdict', 10)->nullable();
            $table->timestamp('verdict_at')->nullable();
            // ผู้ขายรายงานคำขอไม่เหมาะสม → นาฬิกาหยุด รอ Supervisor
            $table->timestamp('reported_at')->nullable();
            $table->string('report_note', 300)->nullable();
            $table->unsignedInteger('paused_seconds')->nullable();
            // ค่าชาเลนจ์ (0 = ใช้สิทธิ์ฟรี)
            $table->unsignedInteger('fee_points')->default(0);
            // คิว: ยังไม่ส่งให้ผู้ขาย จึงยังไม่มีเวลาหมดอายุ · โจทย์แบบใหม่ไม่มีองศาเอียง
            $table->timestamp('expires_at')->nullable()->change();
            $table->unsignedSmallInteger('tilt')->nullable()->change();
        });

        Schema::create('challenge_stats', function (Blueprint $table) {
            $table->id();
            // ไม่ผูก FK: แถว challenges ถูกลบหลัง 24 ชม. แต่สถิติต้องอยู่ต่อ
            $table->unsignedBigInteger('challenge_id')->unique();
            $table->unsignedBigInteger('item_id')->nullable()->index();
            $table->unsignedBigInteger('buyer_id')->index();
            $table->unsignedBigInteger('seller_id')->index();
            // passed | failed | expired | withdrawn | rejected
            $table->string('outcome', 12);
            $table->string('buyer_verdict', 10)->nullable();
            $table->unsignedTinyInteger('photo_count')->nullable();
            $table->timestamp('opened_at')->nullable();
            $table->timestamp('responded_at')->nullable();
            $table->unsignedInteger('response_seconds')->nullable();
            $table->timestamp('resolved_at');
            // ค่าชาเลนจ์: held (รอซื้อภายใน 7 วัน) | refunded | credited | kept
            $table->unsignedInteger('fee_points')->default(0);
            $table->string('fee_status', 10)->nullable();
            $table->timestamp('fee_settled_at')->nullable();
            $table->timestamps();

            $table->index(['buyer_id', 'item_id', 'fee_status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('challenge_stats');

        Schema::table('challenges', function (Blueprint $table) {
            $table->dropColumn([
                'request_text', 'photo_count', 'buyer_verdict', 'verdict_at',
                'reported_at', 'report_note', 'paused_seconds', 'fee_points',
            ]);
            // expires_at / tilt คงเป็น nullable ไว้ (ข้อมูลเดิมไม่เสีย)
        });
    }
};
