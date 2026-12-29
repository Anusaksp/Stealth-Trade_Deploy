import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { Bell, Camera, Check, ChevronRight, Clock, Flag, Package, ShieldCheck, TriangleAlert, Wallet } from 'lucide-react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { Chip, ChipRow, cx, Empty, Tag, Thumb } from '@/Components/ui';
import { ago, remaining } from '@/utils/constants';

const ICONS = { camera: Camera, clock: Clock, shield: ShieldCheck, alert: TriangleAlert, package: Package, wallet: Wallet, flag: Flag };
const TABS = [['all', 'ทั้งหมด'], ['alert', 'แจ้งเตือน'], ['challenge_in', 'ชาเลนจ์ที่ได้รับ'], ['challenge_out', 'ชาเลนจ์ที่ส่ง']];

/** ชาเลนจ์ที่ได้รับ แยกเป็นสินค้าทีละชิ้น */
const ChallengedItems = ({ items }) => (
    <ul className="mt-4 divide-y divide-neutral-200/80 border-y border-neutral-200/80 bg-white lg:mx-4 lg:overflow-hidden lg:rounded-2xl lg:border">
        {items.map((i) => (
            <li key={i.id}>
                <Link href={route('challenges.item', i.id)} className="flex items-center gap-3 px-4 py-4 hover:bg-neutral-50">
                    <Thumb path={i.cover_image} className="h-14 w-14 shrink-0 rounded-xl" />
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold">{i.name}</span>
                        <span className="block text-[13px] text-neutral-600">{i.total} ชาเลนจ์ จาก {i.buyers} คน · ล่าสุด {ago(i.latest)}</span>
                        {i.pending > 0 && <span className="mt-1.5 flex flex-wrap gap-1.5"><Tag tone="amber"><Clock size={11} /> รอตอบ {i.pending} · เหลือ {remaining(i.due_at)}</Tag></span>}
                    </span>
                    <ChevronRight size={18} className="shrink-0 text-neutral-500" />
                </Link>
            </li>
        ))}
    </ul>
);

export default function Index({ notices, challengedItems }) {
    const [tab, setTab] = useState(() => {
        const t = new URLSearchParams(window.location.search).get('tab');
        return TABS.some(([k]) => k === t) ? t : 'all';
    });
    const of = (k) => (k === 'all' ? notices : notices.filter((n) => n.category === k));
    const list = of(tab);
    return (
        <StealthTradeLayout>
            <Head title="การแจ้งเตือน" />
            <div className="mx-auto max-w-3xl py-6 text-neutral-950 lg:py-10">
                <div className="px-4">
                    <h1 className="text-[22px] font-bold lg:text-[28px]">การแจ้งเตือน</h1>
                    <p className="text-[13px] text-neutral-600">อัปเดตคำสั่งซื้อ ชาเลนจ์ และผลการพิสูจน์</p>
                    <ChipRow className="mt-4">{TABS.map(([k, t]) => <Chip key={k} active={tab === k} onClick={() => setTab(k)}>{t} <span className="opacity-60">{k === 'challenge_in' ? challengedItems.length : of(k).length}</span></Chip>)}</ChipRow>
                </div>
                {tab === 'challenge_in' && challengedItems.length > 0 ? <ChallengedItems items={challengedItems} /> : list.length ? (
                    <ul className="mt-4 divide-y divide-neutral-200/80 border-y border-neutral-200/80 bg-white lg:mx-4 lg:overflow-hidden lg:rounded-2xl lg:border">
                        {list.map((n) => {
                            const Icon = ICONS[n.icon] ?? Bell;
                            return (
                                <li key={n.id}>
                                    <Link href={route('notifications.open', n.id)} className={cx('flex gap-3 px-4 py-4 hover:bg-neutral-50', !n.read && 'bg-neutral-50')}>
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100"><Icon size={18} /></span>
                                        <span className="min-w-0 flex-1">
                                            <span className={cx('block text-[14px]', n.read ? 'font-medium' : 'font-bold')}>{n.title}</span>
                                            <span className="mt-0.5 block text-[13px] leading-relaxed text-neutral-600">{n.body}</span>
                                            <span className="mt-0.5 block text-[12px] text-neutral-500">{ago(n.created_at)}</span>
                                        </span>
                                        {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-red-600"><span className="sr-only">ยังไม่อ่าน</span></span>}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                ) : <div className="mt-4 px-4"><Empty icon={Bell} title={tab === 'challenge_in' ? 'ยังไม่มีใครส่งชาเลนจ์มา' : 'ยังไม่มีการแจ้งเตือน'} /></div>}
                {notices.some((n) => !n.read) && <button type="button" onClick={() => router.post(route('notifications.read-all'), {}, { preserveScroll: true })} className="mx-auto mt-4 flex items-center gap-2 px-4 py-3 text-[14px] font-semibold hover:underline"><Check size={16} /> ทำเครื่องหมายว่าอ่านทั้งหมด</button>}
            </div>
        </StealthTradeLayout>
    );
}
