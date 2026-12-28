import { Head } from '@inertiajs/react';
import { Clock, Package, Store } from 'lucide-react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { Btn, Card, Empty, ItemGrid, Thumb } from '@/Components/ui';
import { day } from '@/utils/constants';

export default function Show({ seller, items }) {
    const stats = [['สินค้าที่ขายอยู่', seller.item_count], ['พิสูจน์แล้ว', seller.verified_count], ['ตอบชาเลนจ์ตรงเวลา', seller.on_time === null ? '-' : `${seller.on_time}%`]];
    return (
        <StealthTradeLayout>
            <Head title={seller.name} />
            <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 text-neutral-950 lg:py-10">
                <Card className="lg:flex lg:items-center lg:gap-8 lg:p-7">
                    <div className="flex flex-1 items-center gap-4">
                        {seller.avatar ? <Thumb path={seller.avatar} className="h-16 w-16 shrink-0 rounded-full" /> : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-neutral-100"><Store size={24} /></span>}
                        <div className="min-w-0"><h1 className="text-[20px] font-bold lg:text-[24px]">{seller.name}</h1><p className="flex items-center gap-1.5 text-[13px] text-neutral-600"><Clock size={13} /> สมาชิกตั้งแต่ {day(seller.member_since)}{seller.province && ` · ${seller.province}`}</p></div>
                    </div>
                    <dl className="mt-4 grid grid-cols-3 gap-2 lg:mt-0 lg:w-[420px]">{stats.map(([k, v]) => <div key={k} className="rounded-xl bg-neutral-100 px-3 py-2.5"><dt className="text-[11.5px] text-neutral-600">{k}</dt><dd className="text-[17px] font-bold">{v}</dd></div>)}</dl>
                </Card>
                {seller.bio && <p className="max-w-2xl whitespace-pre-line text-[14px] leading-relaxed text-neutral-700">{seller.bio}</p>}
                <section>
                    <h2 className="mb-4 text-[18px] font-bold">สินค้าในร้าน</h2>
                    {items.data.length ? <ItemGrid items={items.data} /> : <Empty icon={Package} title="ยังไม่มีสินค้าที่กำลังขาย" />}
                    {items.last_page > 1 && <div className="mt-5 flex justify-center gap-2">{items.prev_page_url && <Btn size="sm" variant="outline" href={items.prev_page_url}>ก่อนหน้า</Btn>}{items.next_page_url && <Btn size="sm" variant="outline" href={items.next_page_url}>ถัดไป</Btn>}</div>}
                </section>
            </div>
        </StealthTradeLayout>
    );
}
