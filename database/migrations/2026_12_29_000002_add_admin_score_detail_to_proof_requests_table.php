<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // คะแนนรายปัจจัยที่แอดมินให้ เรียงลำดับเดียวกับ score_detail ส่วน admin_score คือผลรวม
        Schema::table('proof_requests', function (Blueprint $table) {
            $table->json('admin_score_detail')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('proof_requests', fn (Blueprint $table) => $table->dropColumn('admin_score_detail'));
    }
};
