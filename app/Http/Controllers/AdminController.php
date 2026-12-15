<?php

namespace App\Http\Controllers;

use App\Models\ItemProof;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminController extends Controller
{
    private const ADMIN_USERNAME = 'admin';
    private const ADMIN_PASSWORD = '1234';

    public function login(): Response
    {
        return Inertia::render('Admin/Login');
    }

    public function authenticate(Request $request): RedirectResponse
    {
        $credentials = $request->validate([
            'username' => ['required', 'string'],
            'password' => ['required', 'string'],
        ]);

        if ($credentials['username'] === self::ADMIN_USERNAME && $credentials['password'] === self::ADMIN_PASSWORD) {
            $request->session()->regenerate();
            $request->session()->put('admin_logged_in', true);

            return redirect()->route('admin.index');
        }

        return back()->withErrors(['username' => 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง']);
    }

    public function logout(Request $request): RedirectResponse
    {
        $request->session()->forget('admin_logged_in');

        return redirect()->route('admin.login');
    }

    public function index(): Response
    {
        $pending = ItemProof::query()
            ->where('status', ItemProof::STATUS_PENDING)
            ->with(['item.images', 'item.user.profile'])
            ->latest('submitted_at')
            ->get()
            ->map(fn (ItemProof $p) => $this->serializeRow($p));

        $stats = [
            'pending' => ItemProof::where('status', ItemProof::STATUS_PENDING)->count(),
            'need_more_info' => ItemProof::where('status', ItemProof::STATUS_NEED_MORE_INFO)->count(),
            'approved_today' => ItemProof::where('status', ItemProof::STATUS_VERIFIED)
                ->whereDate('reviewed_at', today())->count(),
            'sla_overdue' => ItemProof::where('status', ItemProof::STATUS_PENDING)
                ->where('submitted_at', '<', now()->subDay())->count(),
        ];

        return Inertia::render('Admin/Dashboard', [
            'stats' => $stats,
            'pending' => $pending,
        ]);
    }

    public function show(ItemProof $proof): Response
    {
        $proof->load(['item.images', 'item.user.profile']);

        return Inertia::render('Admin/Review', [
            'proof' => $this->serializeDetail($proof),
        ]);
    }

    public function review(Request $request, ItemProof $proof): RedirectResponse
    {
        $data = $request->validate([
            'action' => ['required', 'in:approve,reject,need_more_info'],
            'admin_note' => ['nullable', 'string'],
        ]);

        if ($data['action'] === 'approve') {
            $proof->update([
                'status' => ItemProof::STATUS_VERIFIED,
                'confidence_score' => min(100, $proof->confidence_score + 15),
                'admin_note' => $data['admin_note'] ?? null,
                'reviewed_at' => now(),
            ]);
        } elseif ($data['action'] === 'reject') {
            $proof->update([
                'status' => ItemProof::STATUS_REJECTED,
                'admin_note' => $data['admin_note'] ?? null,
                'reviewed_at' => now(),
            ]);
        } else {
            $proof->update([
                'status' => ItemProof::STATUS_NEED_MORE_INFO,
                'admin_note' => $data['admin_note'] ?? null,
                'reviewed_at' => now(),
            ]);
        }

        return redirect()->route('admin.index')->with('success', 'บันทึกผลการตรวจแล้ว');
    }

    private function serializeRow(ItemProof $p): array
    {
        return [
            'id' => $p->id,
            'request_number' => 'PR-'.str_pad((string) $p->id, 4, '0', STR_PAD_LEFT),
            'item_name' => $p->item->name,
            'seller_name' => $p->item->user->profile?->display_name ?: $p->item->user->name,
            'cover' => $p->item->images->first()?->path,
            'evidence_count' => collect($p->photos ?? [])->flatten()->count(),
            'verification_code' => $p->verification_code,
            'confidence' => $p->confidence_score,
            'submitted_at' => $p->submitted_at?->toISOString(),
        ];
    }

    private function serializeDetail(ItemProof $p): array
    {
        return [
            'id' => $p->id,
            'request_number' => 'PR-'.str_pad((string) $p->id, 4, '0', STR_PAD_LEFT),
            'status' => $p->status,
            'item' => [
                'name' => $p->item->name,
                'price' => $p->item->price,
                'seller_name' => $p->item->user->profile?->display_name ?: $p->item->user->name,
                'cover' => $p->item->images->first()?->path,
            ],
            'brand' => $p->brand,
            'model' => $p->model,
            'serial_number' => $p->serial_number,
            'condition' => $p->condition,
            'included_items' => $p->included_items,
            'defects' => $p->defects,
            'note' => $p->note,
            'verification_code' => $p->verification_code,
            'code_expires_at' => $p->code_expires_at?->toISOString(),
            'confidence' => $p->confidence_score,
            'submitted_at' => $p->submitted_at?->toISOString(),
            'admin_note' => $p->admin_note,
            'photos' => collect($p->photos ?? [])
                ->flatMap(fn ($paths, $slot) => collect($paths)->map(fn ($path) => ['slot' => $slot, 'path' => $path]))
                ->values(),
        ];
    }
}
