import { Head, useForm } from '@inertiajs/react';

const inputCls =
    'w-full rounded-xl border border-neutral-300 bg-white text-neutral-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-500 focus:border-neutral-500';

export default function Login() {
    const { data, setData, post, processing, errors } = useForm({ username: '', password: '' });

    const submit = (e) => {
        e.preventDefault();
        post(route('admin.authenticate'));
    };

    return (
        <div className="min-h-screen bg-neutral-900 flex items-center justify-center px-4">
            <Head title="เข้าสู่ระบบแอดมิน" />
            <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-7 space-y-4">
                <div className="text-center">
                    <span className="material-symbols-outlined text-neutral-900 text-4xl">admin_panel_settings</span>
                    <h1 className="text-xl font-bold text-neutral-900 mt-2">แอดมิน</h1>
                    <p className="text-sm text-neutral-500 mt-0.5">เข้าสู่ระบบจัดการการพิสูจน์สินค้า</p>
                </div>

                {errors.username && <p className="text-sm text-red-500">{errors.username}</p>}

                <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-1">ชื่อผู้ใช้</label>
                    <input
                        value={data.username}
                        onChange={(e) => setData('username', e.target.value)}
                        className={inputCls}
                        autoFocus
                        placeholder="admin"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-1">รหัสผ่าน</label>
                    <input
                        type="password"
                        value={data.password}
                        onChange={(e) => setData('password', e.target.value)}
                        className={inputCls}
                        placeholder="••••"
                    />
                </div>
                <button
                    type="submit"
                    disabled={processing}
                    className="w-full px-4 py-2.5 bg-neutral-900 hover:bg-black disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors"
                >
                    {processing ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
                </button>
            </form>
        </div>
    );
}
