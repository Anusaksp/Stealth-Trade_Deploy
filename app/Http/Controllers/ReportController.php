<?php

namespace App\Http\Controllers;

use App\Models\Item;
use App\Services\Moderation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** ผู้ซื้อกด "รายงานร้านนี้" → Flag เข้าคิว Supervisor (ร้านไม่รู้ว่าใครรายงาน) */
class ReportController extends Controller
{
    public function store(Request $request, Item $item, Moderation $moderation): RedirectResponse
    {
        $data = $request->validate([
            'reason_code' => ['required', Rule::in(array_keys(config('proofstock.report_reasons')))],
            'note' => ['nullable', 'string', 'max:500', Rule::requiredIf(fn () => $request->input('reason_code') === 'F5')],
        ], [
            'reason_code.required' => 'เลือกเหตุผลที่รายงาน',
            'note.required' => 'เลือก "อื่น ๆ" ต้องพิมพ์รายละเอียด',
        ]);

        $note = trim((string) ($data['note'] ?? '')) ?: null;
        $moderation->reportByBuyer($item, $request->user(), $data['reason_code'], $note);

        return back()->with('success', 'ส่งรายงานแล้ว · Supervisor จะตรวจสอบ ร้านจะไม่รู้ว่าใครรายงาน');
    }
}
