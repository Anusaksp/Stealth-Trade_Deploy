<?php

namespace App\Http\Requests;

use App\Models\Item;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $rules = [
            'name' => ['required', 'string', 'max:255'],
            'price' => ['required', 'numeric', 'min:0.01', 'max:9999999999.99'],
            'description' => ['required', 'string', 'max:5000'],
            'item_type_id' => ['required', 'integer', 'exists:item_types,id'],
            // ที่อยู่ต้องเป็นของผู้ขายเอง
            'pickup_address_id' => [
                'nullable', 'integer',
                Rule::exists('addresses', 'id')->where('user_id', $this->user()?->id),
            ],
            'no_defects' => ['boolean'],
            'defects' => ['array', 'max:20'],
            'defects.*.description' => ['required', 'string', 'max:255'],
            'defects.*.position' => ['nullable', 'string', 'max:100'],
            'photos' => ['required', 'array'],
        ];

        // รูปตอนลงขายบังคับครบทุกมุม (อัปโหลดจากเครื่องได้ — server re-encode ลบ GPS)
        foreach (Item::LISTING_BASE_ANGLES as $angle) {
            $rules["photos.$angle"] = ['required', 'image', 'mimes:jpeg,jpg,png,webp', 'max:10240'];
        }

        // ตำหนิแต่ละรายการต้องมีรูปของตัวเอง
        if (! $this->boolean('no_defects')) {
            $rules['defects.*.photo'] = ['required', 'image', 'mimes:jpeg,jpg,png,webp', 'max:10240'];
        }

        // รูปเพิ่มเติม ไม่บังคับ ไม่จำกัดจำนวน (จำกัดจริงโดย max_file_uploads / post_max_size ของ PHP)
        $rules['extra_photos'] = ['nullable', 'array'];
        $rules['extra_photos.*'] = ['image', 'mimes:jpeg,jpg,png,webp', 'max:10240'];

        return $rules;
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $defects = array_filter(
                    (array) $this->input('defects', []),
                    fn ($d) => is_array($d) && trim((string) ($d['description'] ?? '')) !== '',
                );

                if (! $this->boolean('no_defects') && count($defects) === 0) {
                    $validator->errors()->add('defects', 'ต้องแจ้งตำหนิอย่างน้อย 1 รายการ หรือติ๊ก "สินค้าไม่มีตำหนิ"');
                }
            },
        ];
    }

    public function messages(): array
    {
        return [
            'description.required' => 'กรอกรายละเอียดสินค้า',
            'photos.required' => 'ต้องมีรูปสินค้าครบ 4 มุม',
            'photos.*.required' => 'ต้องมีรูปมุมนี้',
            'photos.*.image' => 'ไฟล์ต้องเป็นรูปภาพเท่านั้น',
            'photos.*.mimes' => 'รองรับเฉพาะ JPG, PNG, WEBP',
            'photos.*.max' => 'รูปต้องมีขนาดไม่เกิน 10MB',
            'extra_photos.*.image' => 'ไฟล์ต้องเป็นรูปภาพเท่านั้น',
            'extra_photos.*.mimes' => 'รองรับเฉพาะ JPG, PNG, WEBP',
            'extra_photos.*.max' => 'รูปต้องมีขนาดไม่เกิน 10MB',
            'defects.*.description.required' => 'กรอกคำอธิบายตำหนิ',
            'defects.*.photo.required' => 'ต้องมีรูปตำหนินี้',
            'defects.*.photo.image' => 'ไฟล์ต้องเป็นรูปภาพเท่านั้น',
            'defects.*.photo.mimes' => 'รองรับเฉพาะ JPG, PNG, WEBP',
            'defects.*.photo.max' => 'รูปต้องมีขนาดไม่เกิน 10MB',
        ];
    }
}
