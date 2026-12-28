import { Link, usePage } from '@inertiajs/react';
import { ExternalLink, LogOut } from 'lucide-react';
import { cx, Flash } from '@/Components/ui';

const MENU = [['ตรวจคำขอพิสูจน์', '/admin/proofs'], ['คิวจัดส่ง', '/admin/orders'], ['รายงานปัญหา', '/admin/reports']];

export default function AdminLayout({ children }) {
    const { url } = usePage();
    const nav = (cls) => (
        <nav aria-label="เมนูแอดมิน" className={cls}>
            {MENU.map(([label, href]) => (
                <Link key={href} href={href} className={cx('shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[14px]', url.startsWith(href) ? 'bg-white font-semibold text-neutral-950' : 'text-neutral-300 hover:text-white')}>{label}</Link>
            ))}
        </nav>
    );
    return (
        <div className="min-h-screen bg-[#f3f3f3] text-neutral-950" style={{ fontFamily: 'var(--font-primary)' }}>
            <header className="sticky top-0 z-40 bg-neutral-950 text-white">
                <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
                    <Link href="/admin/proofs" className="whitespace-nowrap text-[16px] font-bold">Stealth Trade <span className="font-label text-[12px] font-normal text-neutral-400">ADMIN</span></Link>
                    {nav('hidden gap-1 md:flex')}
                    <div className="flex items-center gap-4 text-[13px] text-neutral-300">
                        <a href="/" target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:text-white"><ExternalLink size={15} /> ดูเว็บ</a>
                        <Link href={route('admin.logout')} method="post" as="button" className="flex items-center gap-1.5 hover:text-white"><LogOut size={15} /> ออก</Link>
                    </div>
                </div>
                {nav('no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 md:hidden')}
            </header>
            <main>{children}</main>
            <Flash />
        </div>
    );
}
