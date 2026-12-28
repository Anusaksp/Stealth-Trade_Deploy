import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import { Package } from 'lucide-react';
import AccountLayout from '@/Layouts/AccountLayout';
import { Btn, Card, Chip, ChipRow, Empty, Tag, Thumb } from '@/Components/ui';
import { baht, day } from '@/utils/constants';

const STATUS = {
    pending_shipment: ['amber', 'รอจัดส่ง', 'ผู้ขายกำลังเตรียมสินค้า'],
    shipping: ['gray', 'กำลังจัดส่ง', 'ได้รับและตรวจของแล้ว กดยืนยันเพื่อปล่อยเงินให้ผู้ขาย'],
    completed: ['green', 'สำเร็จแล้ว', 'ยืนยันรับสินค้าแล้ว'],
};

export default function Index({ orders, counts }) {
    const [filter, setFilter] = useState('all');
    const list = orders.data.filter((o) => filter === 'all' || o.status === filter);
    const receive = (o) => window.confirm('ยืนยันว่าได้รับสินค้าแล้ว? เงินจะโอนให้ผู้ขายทันทีและย้อนกลับไม่ได้') && router.patch(route('orders.receive', o.id), {}, { preserveScroll: true });
    return (
        <AccountLayout active="orders" title="คำสั่งซื้อของฉัน" subtitle="ติดตามสถานะและยืนยันรับสินค้า">
            <Head title="คำสั่งซื้อของฉัน" />
            <ChipRow className="mb-4">{[['all', 'ทั้งหมด'], ...Object.entries(STATUS).map(([k, v]) => [k, v[1]])].map(([k, t]) => <Chip key={k} active={filter === k} onClick={() => setFilter(k)}>{t} <span className="opacity-60">{counts[k]}</span></Chip>)}</ChipRow>
            {list.length ? (
                <div className="space-y-3">
                    {list.map((o) => {
                        const [tone, label, text] = STATUS[o.status];
                        return (
                            <Card key={o.id} className="!p-3.5">
                                <div className="flex gap-3">
                                    <Thumb path={o.item_image} className="h-[72px] w-[72px] shrink-0 rounded-xl" />
                                    <div className="min-w-0 flex-1"><div className="font-label text-[11px] text-neutral-500">{o.order_number}</div><div className="truncate text-[14px] font-semibold">{o.item_name}</div><div className="text-[16px] font-bold">{baht(o.total)}</div><div className="truncate text-[12px] text-neutral-600">{o.seller_name} · {day(o.created_at)}</div></div>
                                    <Tag tone={tone} className="self-start">{label}</Tag>
                                </div>
                                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-3 text-[12.5px] text-neutral-600"><span>{text}</span>{o.status === 'shipping' && <Btn size="sm" onClick={() => receive(o)}>ยืนยันรับสินค้า</Btn>}</div>
                            </Card>
                        );
                    })}
                </div>
            ) : <Empty icon={Package} title="ยังไม่มีคำสั่งซื้อ" />}
            {orders.last_page > 1 && (
                <div className="mt-5 flex justify-center gap-2">
                    {orders.prev_page_url && <Btn size="sm" variant="outline" href={orders.prev_page_url}>ก่อนหน้า</Btn>}
                    {orders.next_page_url && <Btn size="sm" variant="outline" href={orders.next_page_url}>ถัดไป</Btn>}
                </div>
            )}
        </AccountLayout>
    );
}
