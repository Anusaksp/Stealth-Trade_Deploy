<?php

namespace App\Http\Requests;

use Illuminate\Validation\Validator;

class UpdateItemRequest extends StoreItemRequest
{
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'keep' => ['nullable', 'array'], // id รูปเดิมที่เก็บไว้
            'keep.*' => ['integer'],
            'images' => ['nullable', 'array', 'max:'.self::MAX_IMAGES],
        ];
    }

    /** นับรูปเดิมที่เก็บไว้รวมกับรูปใหม่ ต้องได้ 1-5 รูป */
    public function after(): array
    {
        return [function (Validator $validator) {
            $kept = $this->route('item')->images()->whereIn('id', (array) $this->input('keep', []))->count();
            $total = $kept + count($this->file('images', []));
            if ($total < 1) {
                $validator->errors()->add('images', 'ต้องมีรูปอย่างน้อย 1 รูป');
            } elseif ($total > self::MAX_IMAGES) {
                $validator->errors()->add('images', 'ใส่รูปได้สูงสุด '.self::MAX_IMAGES.' รูป');
            }
        }];
    }
}
