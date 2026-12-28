import { Head } from '@inertiajs/react';
import { Truck } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import { Card, Empty, Tag } from '@/Components/ui';
import { baht, dayTime } from '@/utils/constants';

export default function Orders({ orders }) {
    return (
        <AdminLayout>
            <Head title="คิวจัดส่ง" />
            <div className="mx-auto max-w-5xl px-4 py-6 text-neutral-950 lg:py-10">
                <h1 className="mt-1 text-[22px] font-bold lg:text-[28px]">คิวจัดส่ง</h1>
                <p className="mb-4 text-[13px] text-neutral-600">ที่อยู่ผู้ซื้อเห็นได้เฉพาะแอดมินที่เป็นคนกลางจัดส่ง ผู้ขายจะไม่เห็น</p>
                {orders.length ? <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">{orders.map((o) => (
                    <Card key={o.id}>
                        <div className="flex items-center justify-between"><span className="font-label text-[12px] text-neutral-600">{o.order_number}</span><Tag tone={o.status === 'shipping' ? 'gray' : 'amber'}>{o.status === 'shipping' ? 'กำลังจัดส่ง' : 'รอผู้ขายส่ง'}</Tag></div>
                        <div className="mt-1 font-semibold">{o.item_name} <span className="font-normal text-neutral-600">{baht(o.total)}</span></div>
                        <div className="text-[13px] text-neutral-600">จาก {o.seller_name} · {dayTime(o.created_at)}</div>
                        <address className="mt-3 border-t border-neutral-100 pt-3 text-[13.5px] not-italic">{o.address ? <><b>{o.address.recipient_name}</b>{o.address.phone && ` · ${o.address.phone}`}<br />{[o.address.address_line, o.address.province, o.address.postal_code].filter(Boolean).join(' ')}</> : 'ผู้ซื้อลบที่อยู่แล้ว'}</address>
                    </Card>
                ))}</div> : <Empty icon={Truck} title="ไม่มีรายการรอจัดส่ง" />}
            </div>
        </AdminLayout>
    );
}
