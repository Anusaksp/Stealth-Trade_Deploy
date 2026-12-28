<?php

namespace App\Http\Requests;

use App\Models\Item;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreItemRequest extends FormRequest
{
    public const MAX_IMAGES = 5;

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'price' => ['required', 'numeric', 'min:1', 'max:99999999'],
            'description' => ['required', 'string', 'max:5000'],
            'item_type_id' => ['required', 'integer', 'exists:item_types,id'],
            'condition' => ['required', Rule::in(Item::CONDITIONS)],
            'warranty' => ['required', 'string', 'max:100'],
            'accessories' => ['nullable', 'array', 'max:12'],
            'accessories.*' => ['string', 'max:50'],
            'ship_from_province' => ['nullable', 'string', 'max:100'],
            'images' => ['required', 'array', 'min:1', 'max:'.self::MAX_IMAGES],
            'images.*' => ['image', 'max:10240'],
        ];
    }

    public function messages(): array
    {
        return [
            'required' => 'กรุณากรอกข้อมูลช่องนี้',
            'images.required' => 'ต้องมีรูปอย่างน้อย 1 รูป',
            'images.max' => 'ใส่รูปได้สูงสุด '.self::MAX_IMAGES.' รูป',
            'images.*.image' => 'ไฟล์ต้องเป็นรูปภาพ',
            'images.*.max' => 'รูปต้องไม่เกิน 10MB',
            'price.numeric' => 'ราคาต้องเป็นตัวเลข',
            'price.min' => 'ราคาต้องอย่างน้อย 1 บาท',
            'max' => 'ข้อมูลยาวหรือมากเกินกำหนด',
        ];
    }

    public function itemAttributes(): array
    {
        return [
            ...$this->safe(['name', 'price', 'description', 'item_type_id', 'condition', 'warranty']),
            'accessories' => array_values($this->validated('accessories') ?? []),
            'ship_from_province' => $this->validated('ship_from_province'),
        ];
    }
}
