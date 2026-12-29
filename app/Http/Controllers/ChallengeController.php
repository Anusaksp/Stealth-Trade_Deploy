<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\CapturesPhotos;
use App\Models\Challenge;
use App\Models\Item;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Services\BuyerStats;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** ผู้ซื้อขอดูสินค้าเพิ่ม -> ผู้ขายตอบด้วยรูปถ่ายสดภายใน 5 ชั่วโมง */
class ChallengeController extends Controller
{
    use CapturesPhotos;

    public function store(Request $request, Item $item): RedirectResponse
    {
        Challenge::expireOverdue();
        $me = $request->user();
        abort_if($item->user_id === $me->id, 403, 'ชาเลนจ์สินค้าของตัวเองไม่ได้');

        $data = $request->validate([
            'kind' => ['required', Rule::in(array_keys(Challenge::LIMITS))],
            'preset' => ['nullable', 'required_if:kind,preset', Rule::in(array_keys(Challenge::PRESETS))],
            'body' => ['nullable', 'required_if:kind,custom', 'string', 'min:5', 'max:200', function ($attr, $value, $fail) {
                // กันการขอหรือแลกข้อมูลส่วนตัวนอกระบบ
                if (preg_match('/(\d[\s.\-]?){9,}|@|เบอร์โทร|ขอเบอร์|ขอไลน์|ไลน์ไอดี|line\s*id|บัตรประชาชน|ขอที่อยู่|ที่อยู่บ้าน/iu', $value)) {
                    $fail('ขอข้อมูลส่วนตัว เช่น เบอร์โทรหรือที่อยู่ ไม่ได้');
                }
            }],
            'photo_count' => ['required', 'integer', 'between:1,3'],
        ], [
            'preset.required_if' => 'เลือกหัวข้อที่ต้องการดู',
            'body.required_if' => 'กรุณาบอกสิ่งที่ต้องการดู',
            'body.min' => 'กรุณาอธิบายให้ละเอียดขึ้นอีกนิด',
        ]);
        $kind = $data['kind'];
        $body = $kind === 'preset' ? Challenge::PRESETS[$data['preset']] : $data['body'];

        $challenge = DB::transaction(function () use ($me, $item, $data, $kind, $body) {
            // ล็อกแถวผู้ใช้ กันกดส่งพร้อมกันจนเกินโควตา
            $me->newQuery()->whereKey($me->id)->lockForUpdate()->first();
            $fail = fn (string $m) => throw ValidationException::withMessages(['body' => $m]);

            if ($item->fresh()?->status !== Item::STATUS_AVAILABLE) {
                $fail('สินค้านี้ไม่พร้อมขายแล้ว');
            }
            if (Challenge::used($me->id, $kind) >= Challenge::LIMITS[$kind]) {
                $fail(($kind === 'preset' ? 'ใช้สิทธิ์แบบเลือกหัวข้อครบแล้ว' : 'ใช้สิทธิ์แบบพิมพ์เองครบแล้ว').' สิทธิ์จะรีเซ็ตเวลา 22:00 น.');
            }
            if (Challenge::where('item_id', $item->id)->where('buyer_id', $me->id)->where('status', Challenge::PENDING)->exists()) {
                $fail('คุณมีชาเลนจ์ที่รอผู้ขายตอบอยู่แล้ว');
            }

            return Challenge::create([
                'kind' => $kind,
                'body' => $body,
                'photo_count' => $data['photo_count'],
                'item_id' => $item->id,
                'buyer_id' => $me->id,
                'seller_id' => $item->user_id,
                'status' => Challenge::PENDING,
                'due_at' => now()->addHours(Challenge::HOURS_TO_ANSWER),
            ]);
        });

        $item->user->notify(new AppNotice('challenge_in', 'camera', "ชาเลนจ์ใหม่: {$item->name}",
            "ผู้ซื้อขอ \"{$challenge->body}\" · ตอบกลับภายใน 5 ชั่วโมง", route('challenges.show', $challenge, false)));

        return back()->with('success', 'ส่งชาเลนจ์แล้ว ผู้ขายจะตอบภายใน 5 ชั่วโมง');
    }

    /** ผู้ขายไล่ดูชาเลนจ์ทั้งหมดของสินค้าชิ้นเดียว */
    public function forItem(Item $item): Response
    {
        $me = auth()->user();
        abort_unless($item->user_id === $me->id, 403);
        Challenge::expireOverdue();

        $challenges = Challenge::where('item_id', $item->id)->latest('id')->limit(500)->get();
        $stats = BuyerStats::for($challenges->pluck('buyer_id')->all(), $me->id);

        // เปิดดูทั้งรายการแล้ว ถือว่าอ่านแจ้งเตือนของสินค้านี้แล้ว
        $urls = $challenges->mapWithKeys(fn ($c) => [route('challenges.show', $c, false) => true]);
        $me->unreadNotifications()->get()
            ->filter(fn ($n) => ($n->data['category'] ?? null) === 'challenge_in' && $urls->has($n->data['url'] ?? ''))
            ->each->markAsRead();

        return Inertia::render('Challenges/Item', [
            'item' => $item->load(['images', 'itemType', 'user.profile'])->card(),
            'challenges' => $challenges->map(fn (Challenge $c) => [
                ...collect($c->serialize())->only(['id', 'body', 'photo_count', 'status', 'due_at', 'created_at']),
                'kind' => $c->kind,
                'buyer' => 'ผู้ซื้อ #B-'.$c->buyer_id,
                'stats' => $stats[$c->buyer_id],
            ]),
        ]);
    }

    public function show(Challenge $challenge): Response
    {
        Challenge::expireOverdue();
        $challenge->refresh();
        abort_unless($challenge->allows(auth()->user()), 403);
        $seller = $challenge->seller_id === auth()->id();

        return Inertia::render('Challenges/Show', [
            'challenge' => $challenge->serialize(),
            'isSeller' => $seller,
            'item' => $challenge->item->load(['images', 'itemType', 'user.profile'])->card(),
            'photos' => $challenge->status === Challenge::ANSWERED
                ? $challenge->photos->map(fn ($p) => $p->serialize($challenge->code))->values()
                : [],
            'declineOptions' => $seller && $challenge->status === Challenge::PENDING
                ? ['normal' => Challenge::DECLINE_REASONS, 'severe' => Challenge::SEVERE_REASONS]
                : null,
        ]);
    }

    public function camera(Challenge $challenge): Response|RedirectResponse
    {
        if (! $this->answerable($challenge)) {
            return redirect()->route('challenges.show', $challenge);
        }
        if (! $challenge->hasLiveCode()) {
            $challenge->issueCode();
        }

        return Inertia::render('Proof/Camera', [
            'title' => $challenge->item->name,
            'label' => 'CHALLENGE',
            'hint' => $challenge->body,
            'shots' => collect($this->angles($challenge))->map(fn ($key, $i) => [
                'key' => $key, 'label' => 'รูปที่ '.($i + 1), 'short' => 'รูป '.($i + 1), 'required' => true,
            ])->values(),
            'state' => $this->captureState($challenge),
            'urls' => [
                'code' => route('challenges.code', $challenge, false),
                'upload' => route('challenges.upload', $challenge, false),
                'submit' => route('challenges.submit', $challenge, false),
                'exit' => route('challenges.show', $challenge, false),
            ],
            'submitLabel' => 'ส่งคำตอบให้ผู้ซื้อ',
        ]);
    }

    public function code(Challenge $challenge): JsonResponse
    {
        abort_unless($this->answerable($challenge), 409, 'ชาเลนจ์นี้ปิดแล้ว');

        return $this->renewCode($challenge);
    }

    public function upload(Request $request, Challenge $challenge): JsonResponse
    {
        abort_unless($this->answerable($challenge), 409, 'ชาเลนจ์นี้ปิดแล้ว');

        return $this->savePhoto($request, $challenge, $this->angles($challenge));
    }

    public function submit(Challenge $challenge): RedirectResponse
    {
        if (! $this->answerable($challenge)) {
            return redirect()->route('challenges.show', $challenge)->with('error', 'ชาเลนจ์นี้ปิดแล้ว');
        }
        $good = $challenge->photos()->where('code', $challenge->code)->pluck('angle')->all();
        if (array_diff($this->angles($challenge), $good)) {
            return back()->with('error', 'ต้องถ่ายให้ครบด้วยรหัสยืนยันล่าสุดก่อนส่ง');
        }

        $changed = Challenge::whereKey($challenge->id)->where('status', Challenge::PENDING)
            ->update(['status' => Challenge::ANSWERED, 'answered_at' => now()]);
        if ($changed) {
            $challenge->buyer->notify(new AppNotice('challenge_out', 'camera', "ผู้ขายตอบชาเลนจ์แล้ว: {$challenge->item->name}",
                "ดูรูปถ่ายสด {$challenge->photo_count} รูปที่คุณขอ", route('challenges.show', $challenge, false)));
        }

        return redirect()->route('challenges.show', $challenge)->with('success', 'ส่งคำตอบแล้ว');
    }

    /** ผู้ขายปฏิเสธ: ต้องพิมพ์เหตุผลเสมอ ส่วนการติกหัวข้อเป็นทางเลือก */
    public function decline(Request $request, Challenge $challenge): RedirectResponse
    {
        if (! $this->answerable($challenge)) {
            return redirect()->route('challenges.show', $challenge)->with('error', 'ชาเลนจ์นี้ปิดแล้ว');
        }

        $data = $request->validate([
            'note' => ['required', 'string', 'min:3', 'max:500'],
            'reasons' => ['nullable', 'array'],
            'reasons.*' => [Rule::in(array_keys(Challenge::DECLINE_REASONS + Challenge::SEVERE_REASONS))],
        ], ['note.required' => 'กรุณาพิมพ์เหตุผลก่อนส่ง', 'note.min' => 'กรุณาพิมพ์เหตุผลให้ชัดเจนขึ้น']);

        $reasons = array_values(array_unique($data['reasons'] ?? []));
        $severe = array_intersect_key(Challenge::SEVERE_REASONS, array_flip($reasons));

        $changed = Challenge::whereKey($challenge->id)->where('status', Challenge::PENDING)->update([
            'status' => Challenge::DECLINED,
            'decline_reasons' => json_encode($reasons),
            'decline_note' => $data['note'],
            'declined_at' => now(),
            'refunded' => ! $severe,
        ]);
        if ($changed) {
            $url = route('challenges.show', $challenge, false);
            $challenge->buyer->notify(new AppNotice('challenge_out', 'alert', "ผู้ขายปฏิเสธชาเลนจ์: {$challenge->item->name}",
                $data['note'].($severe ? ' · ไม่คืนสิทธิ์' : ' · คืนสิทธิ์ให้แล้ว'), $url));

            if ($severe) {
                User::where('is_admin', true)->get()->each->notify(new AppNotice('alert', 'flag',
                    "ผู้ขายรายงานผู้ซื้อ #B-{$challenge->buyer_id}: ".implode(', ', $severe),
                    "คำขอ: \"{$challenge->body}\"\nเหตุผลจากผู้ขาย: {$data['note']}",
                    route('items.show', $challenge->item_id, false)));
            }
        }

        return redirect()->route('challenges.show', $challenge)->with('success', 'ปฏิเสธคำขอแล้ว');
    }

    private function answerable(Challenge $challenge): bool
    {
        abort_unless($challenge->seller_id === auth()->id(), 403);
        Challenge::expireOverdue();

        return $challenge->refresh()->status === Challenge::PENDING;
    }

    private function angles(Challenge $challenge): array
    {
        return array_map(fn ($i) => "shot$i", range(1, $challenge->photo_count));
    }
}
