<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('item_images', function (Blueprint $table) {
            // front | back | side | defect_serial (null = รูปเก่าก่อนมีระบบ 4 มุม)
            $table->string('angle', 20)->nullable()->after('path');
        });
    }

    public function down(): void
    {
        Schema::table('item_images', function (Blueprint $table) {
            $table->dropColumn('angle');
        });
    }
};
