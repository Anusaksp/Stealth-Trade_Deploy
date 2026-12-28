import { Head, useForm } from '@inertiajs/react';
import { Btn, Card, Field, inputCls } from '@/Components/ui';

export default function Login() {
    const { data, setData, post, processing, errors, reset } = useForm({ username: '', password: '' });
    return (
        <div className="flex min-h-screen items-center justify-center bg-neutral-950 px-4 py-10 text-neutral-950" style={{ fontFamily: 'var(--font-primary)' }}>
            <Head title="เข้าสู่ระบบแอดมิน" />
            <Card className="w-full max-w-sm !p-6">
                <img src="/images/logo.blackgreen.png" alt="Stealth Trade" className="h-10 w-auto" />
                <h1 className="mt-4 text-[22px] font-bold">เข้าสู่ระบบแอดมิน</h1>
                <p className="mb-5 text-[13px] text-neutral-600">สำหรับทีมงานที่ตรวจสินค้าและดูแลการจัดส่ง</p>
                <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); post(route('admin.login.store'), { onError: () => reset('password') }); }}>
                    <Field label="ชื่อผู้ใช้" error={errors.username}><input autoFocus autoComplete="username" autoCapitalize="none" value={data.username} onChange={(e) => setData('username', e.target.value)} className={inputCls} /></Field>
                    <Field label="รหัสผ่าน" error={errors.password}><input type="password" autoComplete="current-password" value={data.password} onChange={(e) => setData('password', e.target.value)} className={inputCls} /></Field>
                    <Btn type="submit" disabled={processing} className="w-full">เข้าสู่ระบบ</Btn>
                </form>
            </Card>
        </div>
    );
}
