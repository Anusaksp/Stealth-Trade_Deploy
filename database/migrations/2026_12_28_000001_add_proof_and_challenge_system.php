<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('is_admin')->default(false);
        });

        Schema::table('item_types', function (Blueprint $table) {
            $table->unsignedInteger('sort_order')->default(0);
        });

        Schema::table('items', function (Blueprint $table) {
            $table->string('condition')->nullable();
            $table->string('warranty')->nullable();
            $table->json('accessories')->nullable();
            $table->string('ship_from_province')->nullable();
            $table->boolean('no_defects')->default(false);
            // none | pending | verified | rejected (สรุปจากคำขอพิสูจน์ล่าสุด)
            $table->string('proof_status')->default('none')->index();
            $table->unsignedTinyInteger('proof_score')->nullable();
            $table->timestamp('proof_verified_at')->nullable();
        });

        Schema::table('item_images', function (Blueprint $table) {
            $table->string('angle')->nullable(); // front | back | left | right
        });

        Schema::create('item_defects', function (Blueprint $table) {
            $table->id();
            $table->foreignId('item_id')->constrained()->cascadeOnDelete();
            $table->string('description');
            $table->string('position')->nullable();
            $table->string('image_path')->nullable();
            $table->timestamps();
        });

        // คำขอพิสูจน์สินค้า: ผู้ขายถ่าย -> แอดมินตรวจ
        Schema::create('proof_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('item_id')->constrained()->cascadeOnDelete();
            $table->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            $table->string('status')->default('draft')->index(); // draft | pending | approved | rejected
            $table->string('code')->nullable();
            $table->timestamp('code_expires_at')->nullable();
            $table->unsignedTinyInteger('score')->nullable();
            $table->json('score_detail')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->foreignId('reviewer_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->string('match_label')->nullable(); // yes | unsure | no
            $table->string('reject_reason')->nullable(); // R1..R5
            $table->text('note')->nullable();
            $table->timestamps();
        });

        // ผู้ซื้อขอดูสินค้าเพิ่ม
        Schema::create('challenges', function (Blueprint $table) {
            $table->id();
            $table->foreignId('item_id')->constrained()->cascadeOnDelete();
            $table->foreignId('buyer_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            $table->string('body', 200);
            $table->unsignedTinyInteger('photo_count')->default(1);
            $table->string('status')->default('pending')->index(); // pending | answered | expired
            $table->string('code')->nullable();
            $table->timestamp('code_expires_at')->nullable();
            $table->timestamp('due_at');
            $table->timestamp('answered_at')->nullable();
            $table->timestamps();
        });

        // รูปถ่ายสด ใช้ร่วมกันทั้งคำขอพิสูจน์และชาเลนจ์
        Schema::create('proof_photos', function (Blueprint $table) {
            $table->id();
            $table->morphs('photoable');
            $table->string('angle'); // front/back/left/right/defect หรือ shot1..shot3
            $table->string('path');
            $table->string('code'); // รหัสลายน้ำตอนที่ถ่าย
            $table->timestamp('taken_at');
            $table->timestamps();
            $table->unique(['photoable_type', 'photoable_id', 'angle']);
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->timestamp('completed_at')->nullable();
        });

        if (! Schema::hasTable('notifications')) {
            Schema::create('notifications', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->string('type');
                $table->morphs('notifiable');
                $table->text('data');
                $table->timestamp('read_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
        Schema::table('orders', fn (Blueprint $table) => $table->dropColumn('completed_at'));
        Schema::dropIfExists('proof_photos');
        Schema::dropIfExists('challenges');
        Schema::dropIfExists('proof_requests');
        Schema::dropIfExists('item_defects');
        Schema::table('item_images', fn (Blueprint $table) => $table->dropColumn('angle'));
        Schema::table('items', function (Blueprint $table) {
            $table->dropIndex(['proof_status']);
            $table->dropColumn([
                'condition', 'warranty', 'accessories', 'ship_from_province',
                'no_defects', 'proof_status', 'proof_score', 'proof_verified_at',
            ]);
        });
        Schema::table('item_types', fn (Blueprint $table) => $table->dropColumn('sort_order'));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('is_admin'));
    }
};
