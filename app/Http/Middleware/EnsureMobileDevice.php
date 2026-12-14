<?php

namespace App\Http\Middleware;

use App\Models\Challenge;
use App\Models\HandoffToken;
use App\Models\Item;
use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * ฟังก์ชันกล้องพิสูจน์/ตอบชาเลนจ์เปิดได้เฉพาะบนมือถือ
 * - หน้า (GET) บนคอมพิวเตอร์ → แสดงหน้า QR ให้สแกนเปิดต่อบนมือถือ
 * - อัปโหลด (POST) บนคอมพิวเตอร์ → 403
 * ฝั่ง client เช็ก matchMedia('(pointer: coarse)') ซ้ำอีกชั้น
 */
class EnsureMobileDevice
{
    private const MOBILE_UA = '/Android|iPhone|iPad|iPod|Mobile|Windows Phone|webOS|BlackBerry/i';

    public static function isMobile(Request $request): bool
    {
        if ($request->header('Sec-CH-UA-Mobile') === '?1') {
            return true;
        }

        return (bool) preg_match(self::MOBILE_UA, (string) $request->userAgent());
    }

    public function handle(Request $request, Closure $next): Response
    {
        if (self::isMobile($request)) {
            return $next($request);
        }

        if (! $request->isMethod('GET') || $request->expectsJson() && ! $request->header('X-Inertia')) {
            abort(403, 'ฟังก์ชันนี้ใช้ได้บนมือถือเท่านั้น');
        }

        $item = $this->resolveItem($request);
        abort_unless($item && $request->user(), 403, 'ฟังก์ชันนี้ใช้ได้บนมือถือเท่านั้น');

        $target = '/'.ltrim($request->path(), '/');
        [$token, $plain] = HandoffToken::issue($request->user(), $item, $target);

        $challenge = $request->route('challenge');

        return Inertia::render('Proof/OpenOnMobile', [
            'mode' => $challenge instanceof Challenge ? 'challenge' : 'proof',
            'itemName' => $item->name,
            'qrUrl' => route('proof.handoff', ['item' => $item->id, 't' => $plain]),
            'expiresInMinutes' => HandoffToken::TTL_MINUTES,
            // หน้า QR เช็กความคืบหน้าจากมือถือ แล้วไปหน้าผลเองเมื่อเสร็จ
            'statusUrl' => $challenge instanceof Challenge
                ? route('seller.challenges.status', ['challenge' => $challenge, 'h' => $token->id], false)
                : route('items.proof.status', ['item' => $item, 'h' => $token->id], false),
            'backUrl' => $challenge instanceof Challenge
                ? route('seller.challenges.show', $challenge)
                : route('items.proof.intro', $item),
        ])->toResponse($request);
    }

    private function resolveItem(Request $request): ?Item
    {
        $item = $request->route('item');
        if ($item instanceof Item) {
            return $item;
        }

        $challenge = $request->route('challenge');

        return $challenge instanceof Challenge ? $challenge->item : null;
    }
}
