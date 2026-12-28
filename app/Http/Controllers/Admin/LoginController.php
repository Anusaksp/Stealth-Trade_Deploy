<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** ล็อกอินแอดมิน แยก guard จากผู้ใช้ทั่วไป จึงเปิดพร้อมบัญชีร้านในเบราว์เซอร์เดียวกันได้ */
class LoginController extends Controller
{
    public function show(): Response|RedirectResponse
    {
        return Auth::guard('admin')->check()
            ? redirect()->route('admin.proofs.index')
            : Inertia::render('Admin/Login');
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'username' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string'],
        ], ['required' => 'กรุณากรอกช่องนี้']);

        $key = 'admin-login:'.$request->ip();
        if (RateLimiter::tooManyAttempts($key, 5)) {
            throw ValidationException::withMessages(['username' => 'ลองผิดหลายครั้ง รออีก '.RateLimiter::availableIn($key).' วินาที']);
        }

        if (! Auth::guard('admin')->attempt(['email' => $data['username'], 'password' => $data['password'], 'is_admin' => true])) {
            RateLimiter::hit($key);
            throw ValidationException::withMessages(['username' => 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง']);
        }

        RateLimiter::clear($key);
        $request->session()->regenerate();

        return redirect()->intended(route('admin.proofs.index'));
    }

    public function destroy(Request $request): RedirectResponse
    {
        // ออกเฉพาะแอดมิน บัญชีร้านที่เปิดค้างไว้ยังอยู่
        Auth::guard('admin')->logout();
        $request->session()->regenerateToken();

        return redirect()->route('admin.login');
    }
}
