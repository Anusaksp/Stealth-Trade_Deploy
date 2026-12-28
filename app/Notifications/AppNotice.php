<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** การแจ้งเตือนในแอป (เก็บลงตาราง notifications) */
class AppNotice extends Notification
{
    /** @param string $category alert | challenge_in | challenge_out */
    public function __construct(
        private string $category,
        private string $icon,
        private string $title,
        private string $body,
        private string $url,
    ) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'category' => $this->category,
            'icon' => $this->icon,
            'title' => $this->title,
            'body' => $this->body,
            'url' => $this->url,
        ];
    }
}
