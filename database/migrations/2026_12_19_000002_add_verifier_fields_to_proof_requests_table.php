<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('proof_requests', function (Blueprint $table) {
            // คะแนนที่ระบบอัตโนมัติ suggest + คะแนนแยกปัจจัย
            $table->unsignedTinyInteger('auto_score')->nullable()->after('confidence');
            $table->json('score_breakdown')->nullable()->after('auto_score');
            // ทำไมต้องให้คนตรวจ: low_score | new_seller | random_sample (null = ระบบตัดสินเอง)
            $table->string('review_reason', 20)->nullable()->after('score_breakdown');
            // R1–R5 (ตีกลับ) หรือ F1–F5 (Flag)
            $table->string('reason_code', 5)->nullable()->after('review_reason');
            // ตรงกับประกาศ: match | unsure | mismatch
            $table->string('listing_match', 10)->nullable()->after('reason_code');
            // ปล่อยผลให้ผู้ขายเห็นแล้ว (ปล่อยเป็นรอบ 09:00 / 21:00)
            $table->timestamp('released_at')->nullable()->after('reviewed_at')->index();
        });

        // ผลที่แอดมินตัดสินไปก่อนมีระบบปล่อยรอบ = ผู้ขายเห็นแล้ว
        DB::table('proof_requests')
            ->whereIn('status', ['approved', 'needs_more', 'rejected'])
            ->update(['released_at' => DB::raw('reviewed_at')]);

        Schema::table('proof_photos', function (Blueprint $table) {
            // คุณภาพรูป 0–1 (ความคมชัด + แสง) วัดจากรูปก่อนฝังลายน้ำ
            $table->decimal('quality', 4, 3)->nullable()->after('sha256');
        });
    }

    public function down(): void
    {
        Schema::table('proof_photos', function (Blueprint $table) {
            $table->dropColumn('quality');
        });

        Schema::table('proof_requests', function (Blueprint $table) {
            $table->dropIndex(['released_at']);
            $table->dropColumn(['auto_score', 'score_breakdown', 'review_reason', 'reason_code', 'listing_match', 'released_at']);
        });
    }
};
