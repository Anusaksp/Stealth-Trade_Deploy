import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { Camera, Check, ChevronRight, Clock, Ellipsis, ExternalLink, Package, Pencil, Plus, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import AccountLayout from '@/Layouts/AccountLayout';
import { Btn, Card, Chip, ChipRow, cx, Empty, Eyebrow, Tag, Thumb } from '@/Components/ui';
import { baht, day } from '@/utils/constants';

const needsProof = (i) => i.status !== 'sold' && ['none', 'rejected'].includes(i.proof_status);
const TABS = [
    ['all', 'ทั้งหมด', () => true], ['selling', 'ขายอยู่', (i) => i.status !== 'sold'], ['unproved', 'ยังไม่พิสูจน์', needsProof],
    ['pending', 'กำลังตรวจ', (i) => i.proof_status === 'pending'], ['sold', 'ขายแล้ว', (i) => i.status === 'sold'],
];
const ORDER = { pending_shipment: ['amber', 'รอจัดส่ง'], shipping: ['gray', 'กำลังจัดส่ง'], completed: ['green', 'สำเร็จแล้ว'] };
const opts = { preserveScroll: true };

function ItemRow({ item, showOrders, hasOrder }) {
    const [menu, setMenu] = useState(false);
    const sold = item.status === 'sold';
    const row = 'flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] hover:bg-neutral-50';
    const main = sold && hasOrder ? <Btn size="sm" variant="outline" className="flex-1" onClick={showOrders}>ดูคำสั่งซื้อ</Btn>
        : needsProof(item) ? <Btn size="sm" className="flex-1" href={route('proofs.show', item.id)}><ShieldCheck size={15} /> {item.proof_status === 'rejected' ? 'ดูผลและถ่ายใหม่' : 'พิสูจน์สินค้า'}</Btn>
            : item.proof_status === 'none' ? <Btn size="sm" variant="outline" className="flex-1" href={route('items.show', item.id)}>ดูหน้าสินค้า</Btn>
                : <Btn size="sm" variant="outline" className="flex-1" href={route('proofs.show', item.id)}>{item.proof_status === 'pending' ? 'ดูสถานะการตรวจ' : 'ดูผลการพิสูจน์'}</Btn>;
    return (
        <Card className="!p-3.5">
            <div className={cx('flex gap-3', sold && 'opacity-60')}>
                <Thumb path={item.cover_image} className="h-[72px] w-[72px] shrink-0 rounded-xl" />
                <div className="min-w-0"><Link href={route('items.show', item.id)} className="line-clamp-1 text-[14px] font-semibold hover:underline">{item.name}</Link><div className="text-[16px] font-bold">{baht(item.price)}</div><div className="truncate text-[12px] text-neutral-600">{item.item_type} · ลงขาย {day(item.created_at)}</div></div>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
                <Tag tone={sold ? 'gray' : 'green'}>{sold ? 'ขายแล้ว' : item.status === 'reserved' ? 'ติดจอง' : 'ขายอยู่'}</Tag>
                {item.proof_status === 'verified' && <Tag tone="black">พิสูจน์แล้ว {item.proof_score}%</Tag>}
                {item.proof_status === 'pending' && <Tag><Clock size={12} /> กำลังตรวจสอบ · 1-2 วัน</Tag>}
                {item.proof_status === 'rejected' && <Tag tone="red">ไม่ผ่านการพิสูจน์</Tag>}
                {item.proof_status === 'none' && !sold && <Tag tone="amber">ยังไม่พิสูจน์</Tag>}
            </div>
            <div className="relative mt-3 flex gap-2">
                {main}
                <button type="button" aria-label={`ตัวเลือกเพิ่มเติมของ ${item.name}`} aria-expanded={menu} onClick={() => setMenu(!menu)} className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 hover:border-neutral-400"><Ellipsis size={16} /></button>
                {menu && (
                    <>
                        <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
                        <div className="absolute right-0 top-full z-20 mt-1 w-52 overflow-hidden rounded-xl border border-neutral-200 bg-white py-1 shadow-xl" onClick={() => setMenu(false)}>
                            {!(sold && hasOrder) && <button type="button" className={row} onClick={() => router.patch(route('account.items.status', item.id), { status: sold ? 'available' : 'sold' }, opts)}>{sold ? <><RotateCcw size={15} /> เปิดขายอีกครั้ง</> : <><Check size={15} /> ทำเครื่องหมายว่าขายแล้ว</>}</button>}
                            {!sold && <Link className={row} href={route('items.edit', item.id)}><Pencil size={15} /> แก้ไขสินค้า</Link>}
                            <Link className={row} href={route('items.show', item.id)}><ExternalLink size={15} /> ดูหน้าสินค้า</Link>
                            {item.challenges > 0 && <Link className={row} href={route('challenges.item', item.id)}><Camera size={15} /> ดูชาเลนจ์ ({item.challenges})</Link>}
                            <button type="button" className={cx(row, 'text-red-700')} onClick={() => window.confirm(`ลบ "${item.name}" ออกจากร้าน?`) && router.delete(route('items.destroy', item.id), opts)}><Trash2 size={15} /> ลบสินค้า</button>
                        </div>
                    </>
                )}
            </div>
        </Card>
    );
}

export default function Items({ items, stats, sellingOrders }) {
    const [view, setView] = useState(() => (new URLSearchParams(window.location.search).get('tab') === 'orders' ? 'orders' : 'items'));
    const [tab, setTab] = useState('all');
    const shown = items.filter(TABS.find(([k]) => k === tab)[2]);
    const waiting = items.filter(needsProof).length;
    const ordered = new Set(sellingOrders.map((o) => o.item_id));
    const pct = (v) => (v === null ? '-' : `${v}%`);
    const numbers = [
        ['ส่งพิสูจน์ / ผ่าน / ไม่ผ่าน', `${stats.sent} / ${stats.passed} / ${stats.failed}`], ['ความมั่นใจเฉลี่ย', pct(stats.avg_score)],
        ['ตอบชาเลนจ์ทันเวลา', pct(stats.on_time)], ['เวลาตอบเฉลี่ย', stats.avg_minutes === null ? '-' : `${stats.avg_minutes} นาที`],
    ];
    return (
        <AccountLayout active="items" title="สินค้าของฉัน" subtitle={`${items.length} รายการ`} action={<Btn size="sm" href={route('items.create')}><Plus size={15} /> ลงขาย</Btn>}>
            <Head title="สินค้าของฉัน" />
            <div className="space-y-4">
                <div className="flex rounded-full bg-neutral-200/70 p-1 lg:max-w-md">
                    {[['items', 'สินค้าของฉัน'], ['orders', `คำสั่งซื้อที่ขาย ${sellingOrders.length}`]].map(([k, t]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} className={cx('flex-1 rounded-full py-2 text-[13px]', view === k ? 'bg-white font-bold shadow-sm' : 'text-neutral-600')}>{t}</button>)}
                </div>
                {view === 'items' ? (
                    <>
                        <Card><Eyebrow className="mb-3">ภาพรวมร้าน · 12 เดือนล่าสุด</Eyebrow><dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">{numbers.map(([k, v]) => <div key={k}><dt className="text-[12px] text-neutral-600">{k}</dt><dd className="text-[18px] font-bold">{v}</dd></div>)}</dl></Card>
                        {waiting > 0 && (
                            <button type="button" onClick={() => setTab('unproved')} className="flex w-full items-center gap-3 rounded-2xl bg-neutral-950 px-4 py-3.5 text-left text-white hover:bg-neutral-800">
                                <ShieldCheck size={20} className="shrink-0" /><span className="flex-1"><span className="block text-[14px] font-bold">มีสินค้า {waiting} รายการที่ยังไม่ได้พิสูจน์</span><span className="text-[12px] text-neutral-300">พิสูจน์สินค้าเพื่อเพิ่มความมั่นใจให้ผู้ซื้อ</span></span><ChevronRight size={18} />
                            </button>
                        )}
                        <ChipRow>{TABS.map(([k, t, f]) => <Chip key={k} active={tab === k} onClick={() => setTab(k)}>{t} <span className="opacity-60">{items.filter(f).length}</span></Chip>)}</ChipRow>
                        {shown.length ? <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">{shown.map((i) => <ItemRow key={i.id} item={i} hasOrder={ordered.has(i.id)} showOrders={() => setView('orders')} />)}</div> : <Empty icon={Package} title="ไม่มีสินค้าในหมวดนี้" />}
                    </>
                ) : sellingOrders.length ? (
                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                        {sellingOrders.map((o) => (
                            <Card key={o.id} className="!p-3.5">
                                <div className="flex gap-3">
                                    <Thumb path={o.item_image} className="h-[72px] w-[72px] shrink-0 rounded-xl" />
                                    <div className="min-w-0 flex-1"><div className="font-label text-[11px] text-neutral-500">{o.order_number}</div><div className="truncate text-[14px] font-semibold">{o.item_name}</div><div className="text-[16px] font-bold">{baht(o.total)}</div><div className="text-[12px] text-neutral-600">{o.buyer_name} · {day(o.created_at)}</div></div>
                                    <Tag tone={ORDER[o.status][0]} className="self-start">{ORDER[o.status][1]}</Tag>
                                </div>
                                {o.status === 'pending_shipment' && <Btn size="sm" className="mt-3 w-full" onClick={() => router.patch(route('orders.advance', o.id), {}, opts)}>แจ้งว่าจัดส่งแล้ว</Btn>}
                                {o.status === 'shipping' && <p className="mt-3 text-[12.5px] text-neutral-600">จะได้รับเงินเมื่อผู้ซื้อยืนยันรับสินค้า</p>}
                            </Card>
                        ))}
                    </div>
                ) : <Empty icon={Package} title="ยังไม่มีคำสั่งซื้อ" />}
            </div>
        </AccountLayout>
    );
}
