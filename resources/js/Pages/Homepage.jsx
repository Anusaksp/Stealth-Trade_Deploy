import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { Camera, ChevronRight, Gamepad2, Headphones, LayoutGrid, Laptop, Package, Search, Shirt, Smartphone, Watch } from 'lucide-react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { Btn, Card, Empty, Eyebrow, ItemGrid } from '@/Components/ui';

const TILES = [
    ['mobile', 'มือถือ', Smartphone], ['computer', 'คอมพิวเตอร์', Laptop], ['audio', 'หูฟัง เครื่องเสียง', Headphones], ['camera', 'กล้อง', Camera],
    ['gaming', 'เกม คอนโซล', Gamepad2], ['clothing', 'แฟชั่น', Shirt], ['watches', 'นาฬิกา', Watch],
];

const STEPS = [
    ['เลือกสินค้าที่พิสูจน์แล้ว', 'สังเกตป้ายพิสูจน์แล้วและระดับความมั่นใจ'],
    ['ชาเลนจ์ก่อนซื้อ', 'ขอดูมุมที่ต้องการ ผู้ขายตอบด้วยรูปถ่ายสดภายใน 5 ชั่วโมง'],
    ['ชำระผ่านระบบ จัดส่งผ่านคนกลาง', 'ข้อมูลส่วนตัวของคุณไม่ถูกเปิดเผยต่อผู้ขาย'],
];

const Tile = ({ href, icon: Icon, label }) => (
    <Link href={href} className="group flex flex-col items-center gap-2 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-neutral-200/80 bg-white transition-colors group-hover:border-neutral-950 lg:h-16 lg:w-16"><Icon size={22} strokeWidth={1.8} /></span>
        <span className="text-[12px] font-medium leading-snug lg:text-[13px]">{label}</span>
    </Link>
);

const More = ({ href, children }) => <Link href={href} className="flex items-center gap-1 text-[13px] font-medium hover:underline">{children} <ChevronRight size={15} /></Link>;

export default function Homepage({ items, hasVerified, categories }) {
    const [q, setQ] = useState('');
    const bySlug = Object.fromEntries(categories.map((c) => [c.slug, c]));

    return (
        <StealthTradeLayout>
            <Head title="ซื้อขายของมือสอง มั่นใจได้ว่ามีของจริง" />
            <div className="text-neutral-950">
                <section className="bg-white">
                    <div className="mx-auto max-w-6xl px-4 py-7 lg:grid lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-14 lg:py-16">
                        <div>
                            <Eyebrow>Marketplace · Proof of Stock</Eyebrow>
                            <h1 className="mt-3 text-[27px] font-bold leading-[1.35] lg:text-[46px] lg:leading-[1.3]">ซื้อขายของมือสอง<br />มั่นใจได้ว่ามีของจริง</h1>
                            <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-neutral-600 lg:text-[17px]">สินค้าผ่านการตรวจสอบโดย AI และทีมงาน และขอดูรูปถ่ายสดจากผู้ขายได้ก่อน<span className="whitespace-nowrap">ตัดสินใจซื้อ</span></p>
                            <form className="relative mt-5 max-w-xl" onSubmit={(e) => { e.preventDefault(); router.get(route('items.index'), q ? { search: q } : {}); }}>
                                <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500" />
                                <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหาสินค้า" placeholder="ค้นหาสินค้า เช่น หูฟัง กล้อง" className="w-full rounded-2xl border border-neutral-200 py-3.5 pl-11 pr-4 text-[15px] placeholder:text-neutral-500 focus:border-neutral-950 focus:ring-neutral-950" />
                            </form>
                            <div className="mt-3 flex max-w-xl gap-2">
                                <Btn href={route('items.index')} className="flex-1">ดูสินค้า</Btn>
                                <Btn href={route('items.create')} variant="outline" className="flex-1">ลงขายสินค้า</Btn>
                            </div>
                        </div>
                        <img src="/images/homepage/testitem/04-turntable.jpg" alt="" className="hidden aspect-[5/4] w-full rounded-3xl object-cover lg:block" />
                    </div>
                </section>

                <div className="mx-auto max-w-6xl space-y-9 px-4 py-7 lg:space-y-14 lg:py-12">
                    <section>
                        <div className="mb-4 flex items-center justify-between"><h2 className="text-[18px] font-bold lg:text-[22px]">หมวดหมู่</h2><More href={route('items.index')}>ทั้งหมด</More></div>
                        <div className="grid grid-cols-4 gap-x-2 gap-y-5 lg:grid-cols-8">
                            {TILES.filter(([slug]) => bySlug[slug]).map(([slug, label, icon]) => (
                                <Tile key={slug} icon={icon} label={label} href={route('items.index', { item_type_id: bySlug[slug].id })} />
                            ))}
                            <Tile icon={LayoutGrid} label={`ดูทั้งหมด ${categories.length} หมวด`} href={route('items.index')} />
                        </div>
                    </section>

                    <section>
                        <div className="mb-4 flex items-center justify-between"><h2 className="text-[18px] font-bold lg:text-[22px]">{hasVerified ? 'สินค้าพิสูจน์แล้วล่าสุด' : 'สินค้าล่าสุด'}</h2><More href={route('items.index', hasVerified ? { verified: 1 } : {})}>ดูทั้งหมด</More></div>
                        {items.length ? <ItemGrid items={items} /> : <Empty icon={Package} title="ยังไม่มีสินค้า">เริ่มลงขายชิ้นแรกได้เลย</Empty>}
                    </section>

                    <div className="grid gap-5 lg:grid-cols-2">
                        <Card className="lg:p-8">
                            <h2 className="mb-4 text-[17px] font-bold lg:text-[20px]">ซื้ออย่างมั่นใจใน 3 ขั้นตอน</h2>
                            <ol className="space-y-4">
                                {STEPS.map(([t, d], i) => (
                                    <li key={t} className="flex gap-3">
                                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-[13px] font-bold text-white">{i + 1}</span>
                                        <div><div className="text-[14px] font-semibold">{t}</div><div className="text-[13px] leading-relaxed text-neutral-600">{d}</div></div>
                                    </li>
                                ))}
                            </ol>
                        </Card>
                        <section className="flex flex-col items-start justify-center rounded-2xl bg-neutral-950 p-5 text-white lg:p-8">
                            <Eyebrow className="!text-neutral-400">ZKP Lab</Eyebrow>
                            <h2 className="mt-2 text-[20px] font-bold leading-snug lg:text-[26px]">รู้จัก ZKP<br />เทคโนโลยีที่ปกป้องข้อมูลของคุณ</h2>
                            <p className="mt-2 text-[14px] text-neutral-300">เรียนรู้ผ่านมินิเกมและบทเรียนสั้น ๆ 6 บท</p>
                            <Btn href="/stealth-dashboard" variant="outline" className="mt-4 border-0"><ChevronRight size={16} /> เข้า ZKP Lab</Btn>
                        </section>
                    </div>
                </div>
            </div>
        </StealthTradeLayout>
    );
}
