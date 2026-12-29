import { Head, Link } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, MessageSquareOff, X } from 'lucide-react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { Chip, ChipRow, cx, Empty, inputCls, Tag, Thumb } from '@/Components/ui';
import { baht, clock, day, remaining } from '@/utils/constants';

const STATUS = {
    pending: ['amber', 'รอตอบ'], answered: ['green', 'ตอบแล้ว'], declined: ['red', 'ปฏิเสธแล้ว'], expired: ['red', 'หมดเวลา'], cancelled: ['gray', 'ยกเลิก'],
};
const BUYERS = {
    all: ['ผู้ซื้อทุกคน', () => true],
    bought: ['เคยซื้อจริง', (s) => s.orders > 0],
    never: ['ยังไม่เคยซื้อ', (s) => s.orders === 0],
    browser: ['ขอบ่อยแต่ซื้อน้อย', (s) => s.browser],
};

export default function Item({ item, challenges }) {
    const [status, setStatus] = useState('all');
    const [buyers, setBuyers] = useState('all');
    const [person, setPerson] = useState(null);
    const [newest, setNewest] = useState(true);

    const base = challenges.filter((c) => BUYERS[buyers][1](c.stats) && (!person || c.buyer === person));
    const shown = base.filter((c) => status === 'all' || c.status === status);
    const days = useMemo(() => {
        // ในแต่ละวัน คนที่มาก่อนอยู่บนสุด
        const sorted = [...shown].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id);
        const map = new Map();
        sorted.forEach((c) => map.set(day(c.created_at), [...(map.get(day(c.created_at)) ?? []), c]));
        const list = [...map];
        return newest ? list.reverse() : list;
    }, [challenges, status, buyers, person, newest]);
    const today = day(new Date().toISOString());
    const select = cx(inputCls, '!w-auto min-w-0 flex-1 !py-2.5 !pr-9 !text-[13px] sm:flex-none');

    return (
        <StealthTradeLayout>
            <Head title={`ชาเลนจ์ของ ${item.name}`} />
            <div className="mx-auto max-w-3xl px-4 py-6 text-neutral-950 lg:py-10">
                <Link href={route('notifications.index', { tab: 'challenge_in' })} className="mb-3 inline-flex items-center gap-1 text-[13px] text-neutral-600 hover:text-neutral-950"><ChevronLeft size={15} /> สินค้าที่มีชาเลนจ์</Link>
                <div className="flex items-center gap-3">
                    <Thumb path={item.cover_image} className="h-16 w-16 shrink-0 rounded-xl" />
                    <div className="min-w-0"><h1 className="line-clamp-2 text-[19px] font-bold leading-snug lg:text-[24px]">{item.name}</h1><p className="text-[13px] text-neutral-600">{baht(item.price)} · {challenges.length} ชาเลนจ์</p></div>
                </div>

                <ChipRow className="mt-5">
                    <Chip active={status === 'all'} onClick={() => setStatus('all')}>ทั้งหมด <span className="opacity-60">{base.length}</span></Chip>
                    {Object.entries(STATUS).map(([k, [, t]]) => {
                        const n = base.filter((c) => c.status === k).length;
                        return (n > 0 || status === k) && <Chip key={k} active={status === k} onClick={() => setStatus(k)}>{t} <span className="opacity-60">{n}</span></Chip>;
                    })}
                </ChipRow>
                <div className="mt-3 flex gap-2">
                    <select aria-label="กรองตามการซื้อ" value={buyers} onChange={(e) => setBuyers(e.target.value)} className={select}>{Object.entries(BUYERS).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select>
                    <select aria-label="เรียงวัน" value={newest ? 'new' : 'old'} onChange={(e) => setNewest(e.target.value === 'new')} className={select}><option value="new">วันล่าสุดก่อน</option><option value="old">วันเก่าสุดก่อน</option></select>
                </div>
                {person && <button type="button" onClick={() => setPerson(null)} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-2 text-[13px] font-medium text-white">เฉพาะ {person} <X size={14} /></button>}

                {days.length ? days.map(([d, list]) => (
                    <section key={d} className="mt-6">
                        <h2 className="mb-2 text-[14px] font-bold">{d === today ? `วันนี้ · ${d}` : d} <span className="font-normal text-neutral-500">{list.length} ชาเลนจ์</span></h2>
                        <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white">
                            {list.map((c) => {
                                const [tone, text] = STATUS[c.status];
                                return (
                                    <li key={c.id} className="p-4">
                                        <div className="flex items-center justify-between gap-2 text-[13px]">
                                            <span className="flex min-w-0 items-center gap-2"><span className="font-label text-[12px] text-neutral-500">{clock(c.created_at)}</span><button type="button" onClick={() => setPerson(c.buyer)} title="ดูเฉพาะคนนี้" className="truncate font-semibold underline decoration-neutral-300 underline-offset-4 hover:decoration-neutral-950">{c.buyer}</button></span>
                                            <Tag tone={tone}>{text}{c.status === 'pending' && ` · เหลือ ${remaining(c.due_at)}`}</Tag>
                                        </div>
                                        <Link href={route('challenges.show', c.id)} className="group mt-1.5 flex items-center gap-2">
                                            <span className="min-w-0 flex-1"><span className="block break-words text-[14.5px] group-hover:underline">{c.body}</span><span className="text-[12.5px] text-neutral-500">{c.kind === 'preset' ? 'เลือกหัวข้อ' : 'พิมพ์เอง'} · {c.photo_count} รูป</span></span>
                                            <ChevronRight size={17} className="shrink-0 text-neutral-500" />
                                        </Link>
                                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12.5px] text-neutral-700">
                                            <span className="rounded-lg bg-neutral-100 px-2.5 py-1">ชาเลนจ์ <b>{c.stats.challenges}</b> ครั้ง · ซื้อจริง <b>{c.stats.orders}</b> ครั้ง</span>
                                            {c.stats.shop_orders > 0 && <Tag tone="green">เคยซื้อร้านคุณ {c.stats.shop_orders}</Tag>}
                                            {c.stats.browser && <Tag tone="amber">ขอบ่อยแต่ซื้อน้อย</Tag>}
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                )) : <div className="mt-6"><Empty icon={MessageSquareOff} title={challenges.length ? 'ไม่มีชาเลนจ์ที่ตรงกับตัวกรอง' : 'ยังไม่มีใครส่งชาเลนจ์มา'} /></div>}
                {challenges.length > 0 && <p className="mt-4 text-[12px] text-neutral-500">ตัวเลขชาเลนจ์และการซื้อนับรวมทุกร้านในเว็บ</p>}
            </div>
        </StealthTradeLayout>
    );
}
