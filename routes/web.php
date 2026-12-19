<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\AddressController;
use App\Http\Controllers\CaptureController;
use App\Http\Controllers\ChallengeController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\GoogleLoginController;
use App\Http\Controllers\HandoffStatusController;
use App\Http\Controllers\ItemController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProofController;
use App\Http\Controllers\ProofPhotoController;
use App\Http\Controllers\SellerChallengeController;
use App\Http\Controllers\SellerController;
use App\Http\Controllers\Verifier\ProofReviewController;
use App\Http\Controllers\Supervisor\ModerationController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\WalletController;
use App\Models\Item;
use App\Support\Anon;
use Illuminate\Foundation\Application;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

Route::get('/', function () {
    $featuredItems = Item::query()
        ->with(['images', 'itemType', 'user.profile'])
        ->where('status', Item::STATUS_AVAILABLE)
        ->latest()
        ->limit(8)
        ->get()
        ->map(fn (Item $item) => [
            'id' => $item->id,
            'name' => $item->name,
            'price' => $item->price,
            'item_type' => $item->itemType?->name,
            'seller_name' => Anon::shopName($item->user),
            'cover_image' => $item->images->first()?->path,
        ]);

    return Inertia::render('Homepage', [
        'canLogin' => Route::has('login'),
        'canRegister' => Route::has('register'),
        'laravelVersion' => Application::VERSION,
        'phpVersion' => PHP_VERSION,
        'featuredItems' => $featuredItems,
    ]);
});

Route::get('/stealth-dashboard', function () {
    return Inertia::render('Stealth-Trade/Dashboard');
})->middleware(['auth', 'verified'])->name('stealth.dashboard');

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
// google apicall back login
Route::get('/auth/google', [GoogleLoginController::class, 'redirectToGoogle'])->name('google.login');
Route::get('/auth/google/callback', [GoogleLoginController::class, 'handleGoogleCallback']);

// สร้าง Route วิ่งไปหาไฟล์ Dashboard ในโฟลเดอร์ Stealth-Trade
Route::get('/stealth-dashboard', function () {
    return Inertia::render('Stealth-Trade/Dashboard');
})->middleware(['auth', 'verified'])->name('stealth.dashboard');

// ==========================================
// Route เดิมของระบบ (Profile & Default Dashboard)
// ==========================================
Route::get('/dashboard', function () {
    return Inertia::render('Dashboard');
})->middleware(['auth', 'verified'])->name('dashboard');

// ==========================================
// Marketplace (Phase 1)
// ==========================================

// Feed สินค้า (สาธารณะ)
Route::get('/market', [ItemController::class, 'index'])->name('items.index');
Route::get('/items/{item}', [ItemController::class, 'show'])->name('items.show');
Route::get('/sellers/{user}', [SellerController::class, 'show'])->name('sellers.show');

// สตรีมรูปจาก storage (รองรับ R2 ที่เป็น private bucket)
// เปิดสาธารณะเฉพาะรูปสินค้า/อวาตาร์ — รูปพิสูจน์ (proofs/) ต้องผ่าน /proof-photos ที่ตรวจสิทธิ์
Route::get('/images/{path}', function (string $path) {
    abort_if(str_contains($path, '..'), 404);
    abort_unless(str_starts_with($path, 'items/') || str_starts_with($path, 'avatars/'), 404);
    abort_unless(Storage::exists($path), 404);
    return Storage::response($path);
})->where('path', '.*')->name('images.show');

// QR จากคอมพิวเตอร์ → เปิดต่อบนมือถือ (token ใช้ครั้งเดียว 10 นาที)
Route::get('/proof/{item}/start', [ProofController::class, 'handoff'])
    ->middleware('throttle:20,1')
    ->name('proof.handoff');

Route::middleware('auth')->group(function () {
    // ลงขาย / จัดการสินค้า
    Route::get('/sell', [ItemController::class, 'create'])->name('items.create');
    Route::post('/items', [ItemController::class, 'store'])->name('items.store');
    Route::get('/items/{item}/edit', [ItemController::class, 'edit'])->name('items.edit');
    Route::post('/items/{item}', [ItemController::class, 'update'])->name('items.update');
    Route::delete('/items/{item}', [ItemController::class, 'destroy'])->name('items.destroy');

    // บัญชีของฉัน
    Route::get('/account/profile', [AccountController::class, 'profile'])->name('account.profile');
    Route::post('/account/profile', [AccountController::class, 'updateProfile'])->name('account.profile.update');
    Route::get('/account/addresses', [AddressController::class, 'index'])->name('account.addresses');
    Route::post('/account/addresses', [AddressController::class, 'store'])->name('account.addresses.store');
    Route::patch('/account/addresses/{address}', [AddressController::class, 'update'])->name('account.addresses.update');
    Route::patch('/account/addresses/{address}/default', [AddressController::class, 'makeDefault'])->name('account.addresses.default');
    Route::delete('/account/addresses/{address}', [AddressController::class, 'destroy'])->name('account.addresses.destroy');
    Route::get('/account/items', [ItemController::class, 'myItems'])->name('account.items');
    Route::patch('/account/items/{item}/status', [ItemController::class, 'updateStatus'])->name('account.items.status');

    // กล่องข้อความของระบบ (header) — เฉพาะแจ้งเตือนจากระบบ
    Route::get('/notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('/notifications/read-all', [NotificationController::class, 'readAll'])->name('notifications.readAll');
    Route::post('/notifications/{id}/open', [NotificationController::class, 'open'])->name('notifications.open');

    // Proof Stock (ผู้ขาย) — กล้องเปิดได้เฉพาะมือถือ (desktop → หน้า QR)
    Route::get('/items/{item}/proof', [ProofController::class, 'intro'])->name('items.proof.intro');
    Route::post('/items/{item}/proof/start', [ProofController::class, 'start'])->name('items.proof.start');
    Route::get('/items/{item}/proof/capture', [ProofController::class, 'capture'])->middleware('mobile')->name('items.proof.capture');
    Route::get('/items/{item}/proof/status', [HandoffStatusController::class, 'proof'])->name('items.proof.status');
    Route::get('/items/{item}/proof/review', [ProofController::class, 'review'])->name('items.proof.review');
    Route::post('/items/{item}/proof/submit', [ProofController::class, 'submit'])->name('items.proof.submit');

    // รับเฟรมจากกล้องในแอป (ต้องมี capture token)
    Route::post('/capture/{token}', [CaptureController::class, 'store'])
        ->middleware(['mobile', 'throttle:30,1'])
        ->name('capture.store');
    Route::get('/proof-photos/{photo}', [ProofPhotoController::class, 'show'])->name('proof-photos.show');

    // ชาเลนจ์ (ผู้ซื้อ)
    Route::post('/items/{item}/challenges', [ChallengeController::class, 'store'])
        ->middleware('throttle:10,1')
        ->name('challenges.store');
    Route::get('/challenges/{challenge}', [ChallengeController::class, 'show'])->name('challenges.show');
    Route::post('/challenges/{challenge}/verdict', [ChallengeController::class, 'verdict'])->name('challenges.verdict');

    // ชาเลนจ์ (ผู้ขาย)
    Route::get('/seller/challenges/{challenge}', [SellerChallengeController::class, 'show'])->name('seller.challenges.show');
    Route::get('/seller/challenges/{challenge}/capture', [SellerChallengeController::class, 'capture'])->middleware('mobile')->name('seller.challenges.capture');
    Route::get('/seller/challenges/{challenge}/status', [HandoffStatusController::class, 'challenge'])->name('seller.challenges.status');
    Route::post('/seller/challenges/{challenge}/submit', [SellerChallengeController::class, 'submit'])->name('seller.challenges.submit');
    Route::post('/seller/challenges/{challenge}/report', [SellerChallengeController::class, 'report'])
        ->middleware('throttle:10,60')
        ->name('seller.challenges.report');
    Route::post('/seller/challenges/{challenge}/withdraw', [SellerChallengeController::class, 'withdraw'])->name('seller.challenges.withdraw');

    // Stock Verifier / Supervisor — ตรวจ proof ที่ระบบส่งมาให้คนดู
    Route::middleware('role:verifier,supervisor')->prefix('verifier')->name('verifier.')->group(function () {
        Route::get('/proofs', [ProofReviewController::class, 'index'])->name('proofs.index');
        Route::get('/proofs/{proofRequest}', [ProofReviewController::class, 'show'])->name('proofs.show');
        Route::post('/proofs/{proofRequest}/decide', [ProofReviewController::class, 'decide'])->name('proofs.decide');
        // ปล่อยผลรอบนี้เลย (ปกติระบบปล่อยเองตอน 09:00 / 21:00)
        Route::post('/release', [ProofReviewController::class, 'release'])->middleware('role:supervisor')->name('proofs.release');
    });

    // Supervisor (คนเท่านั้น): ยืนยัน/ยกเลิก Flag → strike, ตัดสินชาเลนจ์ที่ไม่ผ่าน
    // Dashboard หลังบ้าน: Supervisor + Platform Admin
    Route::get('/backoffice', [\App\Http\Controllers\Backoffice\DashboardController::class, 'index'])
        ->middleware('role:supervisor,admin')
        ->name('backoffice.dashboard');

    Route::middleware('role:supervisor')->prefix('supervisor')->name('supervisor.')->group(function () {
        Route::get('/', [ModerationController::class, 'index'])->name('index');
        Route::get('/flags/{flag}', [ModerationController::class, 'show'])->name('flags.show');
        Route::post('/flags/{flag}/decide', [ModerationController::class, 'decide'])->name('flags.decide');
        Route::post('/challenges/{challenge}/resolve', [ModerationController::class, 'resolveChallenge'])->name('challenges.resolve');
        Route::post('/challenges/{challenge}/report', [ModerationController::class, 'decideReport'])->name('challenges.report');
    });

    // ผู้ซื้อ: รายงานร้านนี้ → Flag เข้าคิว Supervisor
    Route::post('/items/{item}/report', [ReportController::class, 'store'])
        ->middleware('throttle:10,60')
        ->name('items.report');

    // Wallet / Point
    Route::get('/wallet', [WalletController::class, 'index'])->name('wallet.index');
    Route::get('/wallet/checkout', [WalletController::class, 'checkout'])->name('wallet.checkout');
    Route::post('/wallet/topup', [WalletController::class, 'topup'])->name('wallet.topup');
    Route::get('/wallet/success', [WalletController::class, 'success'])->name('wallet.success');

    // Orders / การซื้อขาย
    Route::get('/checkout/{item}', [OrderController::class, 'checkout'])->name('orders.checkout');
    Route::post('/orders', [OrderController::class, 'store'])->name('orders.store');
    Route::get('/orders/success/{order}', [OrderController::class, 'success'])->name('orders.success');
    Route::get('/account/orders', [OrderController::class, 'myOrders'])->name('account.orders');
    Route::patch('/orders/{order}/advance', [OrderController::class, 'advance'])->name('orders.advance');

    // แชท
    Route::post('/items/{item}/chat', [ChatController::class, 'start'])->name('chat.start');
    Route::get('/conversations', [ChatController::class, 'index'])->name('chat.index');
    Route::get('/conversations/unread', [ChatController::class, 'unread'])->name('chat.unread');
    Route::get('/conversations/{conversation}', [ChatController::class, 'show'])->name('chat.show');
    Route::post('/conversations/{conversation}/messages', [ChatController::class, 'send'])->name('chat.send');
    Route::get('/conversations/{conversation}/messages', [ChatController::class, 'messages'])->name('chat.messages');
});

// Minigame Route
Route::get('/minigame', function () {
    return Inertia::render('Labtest_minigame');
})->name('minigame');

Route::get('/lab1_minigames', function () {
    return Inertia::render('Lab1_minigames');
})->name('lab1_minigames');

Route::get('/lab2_minigames', function () {
    return Inertia::render('Lab2_minigame');
})->name('lab2_minigames');

// ==========================================
// Routes: หน้าจอ Pop Up จำลอง + สรุปผล (4 สไลด์)
// ==========================================

// หน้าแรก: แสดง UI Pop Up จำลอง (4 สไลด์เรียงกัน)
Route::get('/lab1', function () {
    return Inertia::render('Lab1');
})->name('lab1');

// หน้าสรุป: ส่งข้อมูลที่ผู้ใช้เลือก/กรอก ไปคำนวณคะแนน (Step 5)
Route::post('/lab1/submit', [\App\Http\Controllers\Lab1Controller::class, 'submit'])->name('lab1.submit');

// หน้าแสดงผลลัพธ์ (หลังจากคำนวณเสร็จแล้ว)
Route::get('/lab1/result', function () {
    return Inertia::render('Lab1Result');
})->middleware(['auth'])->name('lab1.result');

Route::get('/upload-drive', function () {
    // คำว่า 'pg' ต้องตรงกับชื่อไฟล์ pg.jsx ในโฟลเดอร์ resources/js/Pages
    return Inertia::render('pg');
});

Route::get('/minigameball', function () {
    return Inertia::render('MiniGame');
})->name('minigameball');

Route::get('/minigamecave', function () {
    return Inertia::render('MiniGameCave');
})->name('minigamecave');

Route::get('/lab0', function () {
    return Inertia::render('Lab0');
})->name('lab0');

Route::get('/minigame_cipher', function () {
    return Inertia::render('MiniGameCipher');
})->name('minigame_cipher');

Route::get('/minigame_commitreveal', function () {
    return Inertia::render('Lab4');
})->name('minigame_commitreveal');

Route::get('/lab5', function () {
    return Inertia::render('lab5');
})->name('lab5');

///////////////////////////footer///////////////////////////
Route::get('/about/contract', function () {
    return Inertia::render('About/contract');
})->name('contract');

Route::get('/about/zkp', function () {
    return Inertia::render('About/Zkp'); // ชี้ไปที่ไฟล์ Zkp.jsx
})->name('about.zkp');

Route::get('/about/aboutme', function () {
    return Inertia::render('About/aboutme'); // ชี้ไปที่ไฟล์ Zkp.jsx
})->name('about.aboutme');

Route::get('/about/termsofuse', function () {
    return Inertia::render('About/termsOfUse'); // ชี้ไปที่ไฟล์ TermsOfUse.jsx
})->name('about.termsofuse');

Route::get('/about/policy', function () {
    return Inertia::render('About/policy'); // ชี้ไปที่ไฟล์ Policy.jsx
})->name('about.policy');
