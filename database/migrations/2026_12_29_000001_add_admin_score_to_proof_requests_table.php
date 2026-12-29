<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // score = คะแนนที่ระบบคิด เก็บไว้เสมอ, admin_score = คะแนนที่คนปรับ (null = ใช้ของระบบ)
        Schema::table('proof_requests', function (Blueprint $table) {
            $table->unsignedTinyInteger('admin_score')->nullable();
            $table->string('admin_score_note', 300)->nullable();
            $table->foreignId('admin_score_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('admin_score_at')->nullable();
        });

        // เพดานใหม่ 99%
        DB::table('proof_requests')->where('score', '>', 99)->update(['score' => 99]);
        DB::table('items')->where('proof_score', '>', 99)->update(['proof_score' => 99]);
    }

    public function down(): void
    {
        Schema::table('proof_requests', function (Blueprint $table) {
            $table->dropConstrainedForeignId('admin_score_by');
            $table->dropColumn(['admin_score', 'admin_score_note', 'admin_score_at']);
        });
    }
};
