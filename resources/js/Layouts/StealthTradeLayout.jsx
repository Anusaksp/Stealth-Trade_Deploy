import { Link, usePage } from '@inertiajs/react';
import { useState, createContext, useContext } from 'react';
import PageBackground from '@/Components/PageBackground';
import SystemInbox from '@/Components/SystemInbox';

const formatBalance = (n) =>
    Number(n ?? 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const LangContext = createContext();

export const useLang = () => useContext(LangContext);

export default function StealthTradeLayout({ children }) {
    const { auth, staff } = usePage().props;
    const reviewer = staff && ['verifier', 'supervisor'].includes(staff.role);
    const { url } = usePage();
    const [lang, setLang] = useState('TH');
    const [menuOpen, setMenuOpen] = useState(false);

    const isMarketplace = ['/market', '/sell', '/items', '/account', '/sellers', '/conversations', '/wallet', '/checkout', '/orders', '/stealth-dashboard', '/challenges', '/seller/', '/admin', '/verifier', '/supervisor', '/backoffice'].some((p) => url.startsWith(p));

    return (
        <LangContext.Provider value={{ lang, setLang }}>
            <PageBackground className="stealth-layout" variant={isMarketplace ? 'silver' : 'default'}>
                {/* ── Navbar ── */}
                <nav className="stealth-nav">
                    <div className="stealth-nav__inner">
                        {/* Logo */}
                        <div className="stealth-nav__left">
                            <Link href="/" className="stealth-nav__logo">
                                <img
                                    src="/images/logo.blackgreen.png"
                                    alt="Stealth Trade"
                                    className="stealth-nav__logo-img"
                                />
                            </Link>
                        </div>

                        {/* Center Links */}
                        <div className="stealth-nav__center">
                            <Link href="/" className={`stealth-nav__link ${url === '/' ? 'stealth-nav__link--active' : ''}`}>หน้าแรก</Link>
                            <Link href={route('items.index')} className={`stealth-nav__link ${url.startsWith('/market') ? 'stealth-nav__link--active' : ''}`}>ตลาด</Link>
                            <Link href={route('stealth.dashboard')} className={`stealth-nav__link ${url.startsWith('/stealth-dashboard') ? 'stealth-nav__link--active' : ''}`}>ZKP</Link>
                        </div>

                        {/* Right side: balance + avatar */}
                        <div className="stealth-nav__right">
                            {auth?.user ? (
                                <>
                                    <Link
                                        href={route('wallet.index')}
                                        title="เติม Point"
                                        className="flex items-center gap-1.5 rounded-full bg-neutral-100 px-3.5 py-1.5 text-sm font-semibold text-neutral-900 hover:bg-neutral-200 transition-colors"
                                    >
                                        <span className="text-amber-500 font-bold">฿</span>
                                        <span>{formatBalance(auth.profile?.balance)}</span>
                                    </Link>

                                    {/* กล่องข้อความของระบบ */}
                                    <SystemInbox />

                                    <div className="relative">
                                        <button
                                            type="button"
                                            onClick={() => setMenuOpen((v) => !v)}
                                            className="w-9 h-9 rounded-full overflow-hidden border border-neutral-200 bg-neutral-100 flex items-center justify-center text-neutral-500 hover:border-neutral-400 transition-colors"
                                        >
                                            {auth.profile?.avatar_path ? (
                                                <img src={`/images/${auth.profile.avatar_path}`} alt="" className="w-full h-full object-cover" />
                                            ) : (
                                                <span className="material-symbols-outlined text-[20px]">person</span>
                                            )}
                                        </button>
                                        {/* ผู้ตรวจ: มีงานรอตรวจ → จุดบนรูปโปรไฟล์ */}
                                        {(staff?.queue > 0 || staff?.moderation > 0) && (
                                            <span className="pointer-events-none absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-neutral-900 ring-2 ring-white" />
                                        )}

                                        {menuOpen && (
                                            <>
                                                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                                                <div className="absolute right-0 top-full mt-2 z-20 w-52 rounded-xl border border-neutral-200 bg-white shadow-lg py-1.5">
                                                    <div className="px-4 py-2 border-b border-neutral-100">
                                                        <div className="text-sm font-semibold text-neutral-900 truncate">
                                                            {auth.profile?.display_name || auth.user.name}
                                                        </div>
                                                        <div className="text-xs text-neutral-400 truncate">{auth.user.email}</div>
                                                    </div>
                                                    <Link href={route('account.profile')} className="flex items-center gap-2.5 px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-50">
                                                        <span className="material-symbols-outlined text-[18px]">person</span> โปรไฟล์
                                                    </Link>
                                                    <Link href={route('account.items')} className="flex items-center gap-2.5 px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-50">
                                                        <span className="material-symbols-outlined text-[18px]">inventory_2</span> สินค้าของฉัน
                                                    </Link>
                                                    <Link href={route('account.addresses')} className="flex items-center gap-2.5 px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-50">
                                                        <span className="material-symbols-outlined text-[18px]">location_on</span> ที่อยู่จัดส่ง
                                                    </Link>
                                                    {reviewer && (
                                                        <>
                                                            <div className="border-t border-neutral-100 my-1.5" />
                                                            <Link href={route('verifier.proofs.index')} className="flex items-center gap-2.5 px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-50">
                                                                <span className="material-symbols-outlined text-[18px]">fact_check</span>
                                                                <span className="flex-1">
                                                                    ตรวจ proof ({staff.role === 'supervisor' ? 'Supervisor' : 'Stock Verifier'})
                                                                </span>
                                                                {staff.queue > 0 && (
                                                                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-neutral-900 text-white text-[11px] font-bold leading-5 text-center">
                                                                        {staff.queue}
                                                                    </span>
                                                                )}
                                                            </Link>
                                                            {staff.role === 'supervisor' && (
                                                                <Link href={route('supervisor.index')} className="flex items-center gap-2.5 px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-50">
                                                                    <span className="material-symbols-outlined text-[18px]">flag</span>
                                                                    <span className="flex-1">คิว Supervisor</span>
                                                                    {staff.moderation > 0 && (
                                                                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-neutral-900 text-white text-[11px] font-bold leading-5 text-center">
                                                                            {staff.moderation}
                                                                        </span>
                                                                    )}
                                                                </Link>
                                                            )}
                                                        </>
                                                    )}
                                                    {staff && ['supervisor', 'admin'].includes(staff.role) && (
                                                        <>
                                                            {!reviewer && <div className="border-t border-neutral-100 my-1.5" />}
                                                            <Link href={route('backoffice.dashboard')} className="flex items-center gap-2.5 px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-50">
                                                                <span className="material-symbols-outlined text-[18px]">monitoring</span>
                                                                <span className="flex-1">Dashboard หลังบ้าน</span>
                                                            </Link>
                                                        </>
                                                    )}
                                                    <div className="border-t border-neutral-100 my-1.5" />
                                                    <Link
                                                        href={route('logout')}
                                                        method="post"
                                                        as="button"
                                                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-neutral-50 w-full text-left"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]">logout</span> ออกจากระบบ
                                                    </Link>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </>
                            ) : (
                                <div className="stealth-auth-buttons">
                                    <Link href={route('login')} className="stealth-btn-outline">
                                        เข้าสู่ระบบ
                                    </Link>
                                    <Link href={route('register')} className="stealth-btn-primary">
                                        สมัครใช้งาน
                                    </Link>
                                </div>
                            )}
                        </div>
                    </div>
                </nav>

                {/* ── Main Content ── */}
                <main className="stealth-main">
                    {children}
                </main>

                {/* ── Footer ── */}
                <footer className="stealth-footer">
                    <div className="stealth-footer__inner">
                        <div className="stealth-footer__top">
                            {/* Column 1: Brand */}
                            <div className="stealth-footer__brand">
                                <Link href="/" className="stealth-footer__logo">
                                    <img src="/images/logo.blackgreen.png" alt="Stealth Trade Logo" />
                                    <span>Stealth Trade</span>
                                </Link>
                                <p className="stealth-footer__desc">
                                    การเทรดที่ปลอดภัย และเป็นส่วนตัวที่สุด ด้วยเทคโนโลยี Zero-Knowledge Proofs
                                </p>
                            </div>

                            {/* Column 2: Platform */}
                            <div className="stealth-footer__links">
                                <h4 className="stealth-footer__title">แพลตฟอร์ม</h4>
                                <ul className="stealth-footer__list">
                                    <li><Link href="#">กระดานเทรด</Link></li>
                                    <li><Link href="/stealth-dashboard">ZKP Lab</Link></li>
                                    <li><Link href="#">คลังความรู้</Link></li>
                                    <li><Link href="#">เชื่อมต่อกระเป๋าเงิน</Link></li>
                                </ul>
                            </div>

                            {/* Column 3: Learn */}
                            <div className="stealth-footer__links">
                                <h4 className="stealth-footer__title">เรียนรู้</h4>
                                <ul className="stealth-footer__list">
                                    <li><Link href="/about/zkp">ZKP คืออะไร?</Link></li>
                                    <li><Link href="#">วิธีเทรดปลอดภัย</Link></li>
                                    <li><Link href="#">Whitepaper</Link></li>
                                    <li><Link href="#">บล็อก</Link></li>
                                </ul>
                            </div>

                            {/* Column 4: Company */}
                            <div className="stealth-footer__links">
                                <h4 className="stealth-footer__title">บริษัท</h4>
                                <ul className="stealth-footer__list">
                                    <li><Link href="/about/aboutme">เกี่ยวกับเรา</Link></li>
                                    <li><Link href="/about/contract">ติดต่อ</Link></li>
                                    <li><Link href="/about/policy">นโยบายความเป็นส่วนตัว</Link></li>
                                    <li><Link href="/about/termsofuse">ข้อกำหนดการใช้งาน</Link></li>
                                </ul>
                            </div>
                        </div>

                        <div className="stealth-footer__bottom">
                            <div className="stealth-footer__copyright">
                                &copy; 2026 Stealth Trade. สงวนลิขสิทธิ์ทั้งหมด.
                            </div>
                        </div>
                    </div>
                </footer>

            </PageBackground>
        </LangContext.Provider>
    );
}
