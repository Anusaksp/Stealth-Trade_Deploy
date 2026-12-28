import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, LogOut, MapPin, MessageCircle, Package, Settings, Store, User, Wallet } from 'lucide-react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { cx } from '@/Components/ui';

export const ACCOUNT_MENU = [
    { key: 'orders', label: 'คำสั่งซื้อของฉัน', icon: Package, href: 'account.orders' },
    { key: 'items', label: 'สินค้าของฉัน', icon: Store, href: 'account.items' },
    { key: 'messages', label: 'ข้อความ', icon: MessageCircle, href: 'chat.index' },
    { key: 'addresses', label: 'ที่อยู่จัดส่ง', icon: MapPin, href: 'account.addresses' },
    { key: 'wallet', label: 'Wallet', icon: Wallet, href: 'wallet.index' },
    { key: 'settings', label: 'ตั้งค่าบัญชี', icon: Settings, href: 'profile.edit' },
];

export function AccountMenu({ active, extra = {} }) {
    const row = 'flex w-full items-center gap-3 py-3.5 text-left text-[14px] lg:rounded-xl lg:px-3 lg:py-2.5';
    return (
        <nav aria-label="บัญชีของฉัน" className="divide-y divide-neutral-100 lg:divide-y-0">
            <Link href={route('account.profile')} className={cx(row, 'hidden lg:flex', active === 'profile' ? 'bg-neutral-100 font-bold' : 'hover:bg-neutral-50')}><User size={18} /> บัญชีของฉัน</Link>
            {ACCOUNT_MENU.map(({ key, label, icon: Icon, href }) => (
                <Link key={key} href={route(href)} className={cx(row, active === key ? 'lg:bg-neutral-100 font-bold' : 'font-medium hover:bg-neutral-50')}>
                    <Icon size={18} /> <span className="flex-1">{label}</span>
                    {extra[key] && <span className="text-[13px] font-normal text-neutral-500">{extra[key]}</span>}
                    <ChevronRight size={16} className="text-neutral-500 lg:hidden" />
                </Link>
            ))}
            <Link href={route('logout')} method="post" as="button" className={cx(row, 'text-red-700 hover:bg-neutral-50')}><LogOut size={18} /> ออกจากระบบ</Link>
        </nav>
    );
}

export default function AccountLayout({ children, active, title, subtitle, action }) {
    return (
        <StealthTradeLayout>
            <div className="mx-auto w-full max-w-6xl px-4 py-6 text-neutral-950 lg:flex lg:gap-8 lg:py-10">
                <aside className="hidden w-60 shrink-0 self-start rounded-2xl border border-neutral-200/80 bg-white p-2 lg:sticky lg:top-24 lg:block"><AccountMenu active={active} /></aside>
                <div className="min-w-0 flex-1">
                    {active !== 'profile' && (
                        <Link href={route('account.profile')} className="mb-3 inline-flex items-center gap-1 text-[13px] text-neutral-600 lg:hidden"><ChevronLeft size={15} /> บัญชีของฉัน</Link>
                    )}
                    {(title || action) && (
                        <div className="mb-5 flex items-start justify-between gap-3">
                            <div>
                                <h1 className="text-[22px] font-bold lg:text-[26px]">{title}</h1>
                                {subtitle && <p className="mt-0.5 text-[13px] text-neutral-600">{subtitle}</p>}
                            </div>
                            {action}
                        </div>
                    )}
                    {children}
                </div>
            </div>
        </StealthTradeLayout>
    );
}
