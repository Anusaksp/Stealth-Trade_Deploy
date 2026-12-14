<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('items', function (Blueprint $table) {
            // unproven | pending | proofed | needs_more | rejected | revoked
            $table->string('proof_status', 20)->default('unproven')->index();
            $table->unsignedTinyInteger('proof_confidence')->nullable();
            $table->timestamp('proofed_at')->nullable();
            // ชาเลนจ์ไม่ผ่าน → ซ่อนป้ายพิสูจน์ระหว่างรอแอดมินดู
            $table->timestamp('proof_suspended_at')->nullable();
            $table->unsignedTinyInteger('missed_challenges')->default(0);
            $table->boolean('no_defects')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('items', function (Blueprint $table) {
            $table->dropIndex(['proof_status']);
            $table->dropColumn([
                'proof_status', 'proof_confidence', 'proofed_at', 'proof_suspended_at',
                'missed_challenges', 'no_defects',
            ]);
        });
    }
};
