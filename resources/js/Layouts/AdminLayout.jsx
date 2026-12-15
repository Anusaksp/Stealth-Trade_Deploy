import { Head, router } from '@inertiajs/react';

export default function AdminLayout({ title, children }) {
    const logout = () => router.post(route('admin.logout'));

    return (
        <div className="min-h-screen bg-neutral-100 text-neutral-900">
            <Head title={title} />
            <header className="bg-neutral-900 text-white sticky top-0 z-40">
                <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-[20px]">admin_panel_settings</span>
                        <span className="font-bold">Stealth-Trade Admin</span>
                    </div>
                    <button type="button" onClick={logout} className="text-sm text-neutral-300 hover:text-white transition-colors">
                        ออกจากระบบ
                    </button>
                </div>
            </header>
            <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        </div>
    );
}
