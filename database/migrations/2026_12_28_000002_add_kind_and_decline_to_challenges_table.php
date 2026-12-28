<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('challenges', function (Blueprint $table) {
            $table->string('kind')->default('custom'); // preset = เลือกหัวข้อ, custom = พิมพ์เอง
            $table->boolean('refunded')->default(false); // คืนสิทธิ์แล้ว ไม่นับในโควตา
            $table->json('decline_reasons')->nullable();
            $table->string('decline_note', 500)->nullable();
            $table->timestamp('declined_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('challenges', function (Blueprint $table) {
            $table->dropColumn(['kind', 'refunded', 'decline_reasons', 'decline_note', 'declined_at']);
        });
    }
};
