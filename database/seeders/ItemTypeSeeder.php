<?php

namespace Database\Seeders;

use App\Models\ItemType;
use Illuminate\Database\Seeder;

class ItemTypeSeeder extends Seeder
{
    public function run(): void
    {
        // slug เดิม (electronics, clothing, books, household, others) ใช้ต่อ สินค้าเก่าจึงไม่หลุดหมวด
        $types = [
            'mobile' => 'มือถือและแท็บเล็ต',
            'computer' => 'คอมพิวเตอร์และโน้ตบุ๊ก',
            'audio' => 'หูฟังและเครื่องเสียง',
            'camera' => 'กล้องและอุปกรณ์ถ่ายภาพ',
            'gaming' => 'เกมและคอนโซล',
            'electronics' => 'เครื่องใช้ไฟฟ้า',
            'clothing' => 'เสื้อผ้าแฟชั่น',
            'bags-shoes' => 'กระเป๋าและรองเท้า',
            'watches' => 'นาฬิกาและเครื่องประดับ',
            'beauty' => 'ความงามและสุขภาพ',
            'household' => 'บ้านและของใช้',
            'books' => 'หนังสือ',
            'collectibles' => 'ของสะสม ฟิกเกอร์ และของเล่น',
            'sports' => 'กีฬาและกิจกรรมกลางแจ้ง',
            'music' => 'เครื่องดนตรี',
            'kids' => 'แม่และเด็ก',
            'pets' => 'สัตว์เลี้ยง',
            'others' => 'อื่นๆ',
        ];

        $order = 0;
        foreach ($types as $slug => $name) {
            ItemType::updateOrCreate(['slug' => $slug], ['name' => $name, 'sort_order' => ++$order]);
        }
    }
}
