<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/**
 * แจ้งเตือนในแอป (database) แบบข้อความสั้น + ลิงก์
 * ข้อมูลในนี้ต้องไม่มีตัวตนของอีกฝ่าย และไม่มี "ผล" ชาเลนจ์ (ผลดูได้ในหน้าที่ตรวจสิทธิ์เท่านั้น)
 */
class StealthNotice extends Notification
{
    public function __construct(
        public string $kind,
        public string $message,
        public string $url,
        public ?int $challengeId = null,
        public ?int $itemId = null,
    ) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'kind' => $this->kind,
            'message' => $this->message,
            'url' => $this->url,
            'challenge_id' => $this->challengeId,
            'item_id' => $this->itemId,
        ];
    }
}
