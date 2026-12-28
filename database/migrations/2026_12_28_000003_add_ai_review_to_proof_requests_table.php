<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('proof_requests', function (Blueprint $table) {
            $table->string('ai_status')->nullable(); // queued | running | done | failed (null = ไม่ใช้ AI)
            $table->string('ai_decision')->nullable(); // approve | reject | unsure
            $table->unsignedTinyInteger('ai_confidence')->nullable();
            $table->text('ai_reason')->nullable();
            $table->timestamp('ai_reviewed_at')->nullable();
            $table->string('decided_by')->nullable(); // ai | admin
            $table->timestamp('appealed_at')->nullable(); // ผู้ขายขอให้แอดมินดูแทน AI
        });
    }

    public function down(): void
    {
        Schema::table('proof_requests', function (Blueprint $table) {
            $table->dropColumn(['ai_status', 'ai_decision', 'ai_confidence', 'ai_reason', 'ai_reviewed_at', 'decided_by', 'appealed_at']);
        });
    }
};
