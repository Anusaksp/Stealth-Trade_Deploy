import { Link, usePage } from '@inertiajs/react';
import { createContext, useContext, useState } from 'react';
import { Bell, ChevronDown, EyeOff, LogOut, Lock, Menu, ShieldCheck, X } from 'lucide-react';
import PageBackground from '@/Components/PageBackground';
import { cx, Flash } from '@/Components/ui';
import { num } from '@/utils/constants';

export const LangContext = createContext();

export const useLang = () => useContext(LangContext);

const FOOTER = [
    { title: 'แพลตฟอร์ม', links: [['ตลาด', '/market'], ['ลงขายสินค้า', '/sell'], ['Wallet', '/wallet']] },
    { title: 'เรียนรู้', links: [['ZKP Lab', '/stealth-dashboard'], ['ZKP คืออะไร?', '/about/zkp']] },
    { title: 'บริษัท', links: [['เกี่ยวกับเรา', '/about/aboutme'], ['ติดต่อ', '/about/contract'], ['นโยบายความเป็นส่วนตัว', '/about/policy'], ['ข้อกำหนดการใช้งาน', '/about/termsofuse']] },
];

const Brand = () => (
    <Link href="/" className="flex shrink-0 items-center gap-2">
        <img src="/images/logo.blackgreen.png" alt="" className="h-8 w-auto" />
        <span className="hidden whitespace-nowrap text-[15px] font-bold text-neutral-950 min-[360px]:inline">Stealth Trade</span>
    </Link>
);

function Header() {
    const { auth } = usePage().props;
    const { url } = usePage();
    const [open, setOpen] = useState(false);
    const user = auth?.user;

    const main = [['หน้าแรก', '/'], ['ตลาด', '/market'], ['ลงขาย', '/sell'], ['ZKP Lab', '/stealth-dashboard']];
    const mine = [['บัญชีของฉัน', '/account/profile'], ['สินค้าของฉัน', '/account/items'], ['คำสั่งซื้อของฉัน', '/account/orders'], ['ข้อความ', '/conversations']];
    const isOn = (href) => (href === '/' ? url === '/' || url.startsWith('/?') : url.startsWith(href));
    const group = (links) => links.map(([label, href]) => (
        <Link key={href} href={href} onClick={() => setOpen(false)} className={cx('block rounded-xl px-3 py-2.5 text-[14px] hover:bg-neutral-100', isOn(href) ? 'font-bold text-neutral-950' : 'text-neutral-700')}>{label}</Link>
    ));

    return (
        <header className="sticky top-0 z-40 border-b border-neutral-200/80 bg-white text-neutral-950">
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
                <Brand />
                <nav aria-label="เมนูหลัก" className="hidden items-center gap-1 lg:flex">
                    {main.map(([label, href]) => (
                        <Link key={href} href={href} className={cx('rounded-full px-4 py-2 text-[14px] transition-colors', isOn(href) ? 'bg-neutral-100 font-semibold text-neutral-950' : 'text-neutral-600 hover:text-neutral-950')}>{label}</Link>
                    ))}
                </nav>
                <div className="flex items-center gap-1.5">
                    {user ? (
                        <>
                            <Link href={route('wallet.index')} title="Wallet" className="flex items-center gap-1.5 rounded-full bg-neutral-100 py-1.5 pl-1.5 pr-3 text-[14px] font-semibold hover:bg-neutral-200">
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-[12px] font-bold text-white">฿</span>
                                {num(auth.profile?.balance)}
                            </Link>
                            <Link href={route('notifications.index')} aria-label={`การแจ้งเตือน ${auth.unread} รายการที่ยังไม่อ่าน`} className="relative flex h-10 w-10 items-center justify-center rounded-full hover:bg-neutral-100">
                                <Bell size={20} />
                                {auth.unread > 0 && <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{auth.unread > 99 ? '99+' : auth.unread}</span>}
                            </Link>
                        </>
                    ) : (
                        <>
                            <Link href={route('login')} className="whitespace-nowrap px-2 py-2 text-[14px] font-medium">เข้าสู่ระบบ</Link>
                            <Link href={route('register')} className="rounded-full bg-neutral-950 px-4 py-2 text-[14px] font-semibold text-white hover:bg-neutral-800">สมัคร</Link>
                        </>
                    )}
                    <div className="relative">
                        <button type="button" aria-label="เมนู" aria-expanded={open} onClick={() => setOpen(!open)} className={cx('flex h-10 w-10 items-center justify-center rounded-full hover:bg-neutral-100', !user && 'lg:hidden')}>
                            {open ? <X size={20} /> : <Menu size={20} />}
                        </button>
                        {open && (
                            <>
                                <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
                                <div className="absolute right-0 top-full z-20 mt-2 w-64 rounded-2xl border border-neutral-200 bg-white p-2 shadow-xl">
                                    {user && <div className="truncate px-3 pb-2 pt-1.5 text-[13px] text-neutral-500">{user.email}</div>}
                                    <div className="lg:hidden">{group(main)}</div>
                                    {user && <div className="border-t border-neutral-100 pt-1 lg:border-0">{group(mine)}</div>}
                                    {user && (
                                        <Link href={route('logout')} method="post" as="button" className="flex w-full items-center gap-2 border-t border-neutral-100 px-3 py-2.5 text-left text-[14px] text-red-700 hover:bg-neutral-100"><LogOut size={16} /> ออกจากระบบ</Link>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
}

function Footer() {
    return (
        <footer className="border-t border-neutral-200/80 bg-white text-neutral-950">
            <div className="mx-auto max-w-6xl px-4 py-8 lg:py-12">
                <div className="lg:grid lg:grid-cols-[2fr_1fr_1fr_1fr] lg:gap-10">
                    <div className="mb-6">
                        <Brand />
                        <p className="mt-3 max-w-sm text-[14px] leading-relaxed text-neutral-600">ตลาดซื้อขายของมือสองที่ตรวจสอบสินค้าด้วย AI และทีมงาน พร้อมปกป้องข้อมูลส่วนตัวของคุณ</p>
                        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-neutral-600">
                            <li className="flex items-center gap-1.5"><ShieldCheck size={14} /> ตรวจสอบโดย AI และทีมงาน</li>
                            <li className="flex items-center gap-1.5"><EyeOff size={14} /> ไม่เปิดเผยตัวตน</li>
                            <li className="flex items-center gap-1.5"><Lock size={14} /> ชำระเงินปลอดภัย</li>
                        </ul>
                    </div>
                    {FOOTER.map((g) => {
                        const links = g.links.map(([label, href]) => <li key={href}><Link href={href} className="block py-1.5 text-[14px] text-neutral-600 hover:text-neutral-950">{label}</Link></li>);
                        return (
                            <div key={g.title}>
                                <details className="group border-t border-neutral-200/80 lg:hidden">
                                    <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[15px] font-semibold [&::-webkit-details-marker]:hidden">{g.title}<ChevronDown size={18} className="transition-transform group-open:rotate-180" /></summary>
                                    <ul className="pb-3">{links}</ul>
                                </details>
                                <div className="hidden lg:block">
                                    <h4 className="mb-2 text-[15px] font-semibold">{g.title}</h4>
                                    <ul>{links}</ul>
                                </div>
                            </div>
                        );
                    })}
                </div>
                <div className="border-t border-neutral-200/80 pt-4 text-[12px] text-neutral-500 lg:mt-8">© 2026 Stealth Trade · สงวนลิขสิทธิ์</div>
            </div>
        </footer>
    );
}

const PLAIN = ['/market', '/sell', '/items', '/account', '/sellers', '/conversations', '/wallet', '/checkout', '/orders', '/stealth-dashboard', '/notifications', '/challenges'];

export default function StealthTradeLayout({ children }) {
    const { url } = usePage();
    const [lang, setLang] = useState('TH');
    const plain = url === '/' || url.startsWith('/?') || PLAIN.some((p) => url.startsWith(p));

    return (
        <LangContext.Provider value={{ lang, setLang }}>
            <PageBackground className="stealth-layout" variant={plain ? 'silver' : 'default'}>
                <Header />
                <main className="stealth-main min-h-[60vh]">{children}</main>
                <Footer />
                <Flash />
            </PageBackground>
        </LangContext.Provider>
    );
}
