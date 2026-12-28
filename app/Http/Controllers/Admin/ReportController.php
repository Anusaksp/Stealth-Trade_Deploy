<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

/** ปัญหาที่ผู้ใช้รายงานจากหน้าสินค้า */
class ReportController extends Controller
{
    public function index(): Response
    {
        $notices = auth()->user()->notifications()->limit(500)->get()
            ->filter(fn ($n) => ($n->data['icon'] ?? null) === 'flag')->take(100);

        return Inertia::render('Admin/Reports', [
            'reports' => $notices->map(fn ($n) => [
                'id' => $n->id,
                'title' => $n->data['title'],
                'body' => $n->data['body'],
                'url' => $n->data['url'],
                'created_at' => $n->created_at?->toISOString(),
            ])->values(),
        ]);
    }
}
