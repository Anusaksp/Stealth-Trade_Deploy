<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * เฟส 4: Dashboard หลังบ้าน
 * - request_metrics: จำนวน request ต่อนาที (คิด TPS)
 * - users.signup_ip: จับบัญชีใหม่หลายบัญชีจาก IP เดียว (เห็นเฉพาะ Supervisor / Admin)
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('request_metrics', function (Blueprint $table) {
            $table->timestamp('minute')->primary();
            $table->unsignedInteger('hits')->default(0);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->string('signup_ip', 45)->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['signup_ip']);
            $table->dropColumn('signup_ip');
        });

        Schema::dropIfExists('request_metrics');
    }
};
