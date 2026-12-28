import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import { PackageSearch, Search, SlidersHorizontal } from 'lucide-react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { Btn, Card, Chip, ChipRow, cx, Empty, Field, inputCls, ItemGrid, Sheet, Toggle } from '@/Components/ui';
import { num } from '@/utils/constants';

const SORTS = { recommended: 'แนะนำ', latest: 'ล่าสุด', price_asc: 'ราคาต่ำไปสูง', price_desc: 'ราคาสูงไปต่ำ' };

function Filters({ values, set, conditions }) {
    return (
        <div className="space-y-5">
            <div>
                <div className="mb-1.5 text-[13px] font-semibold">ช่วงราคา (บาท)</div>
                <div className="flex items-center gap-2">
                    <input type="number" min="0" inputMode="numeric" aria-label="ราคาต่ำสุด" placeholder="ต่ำสุด" value={values.min_price} onChange={(e) => set({ min_price: e.target.value })} className={inputCls} />
                    <span className="text-neutral-400">–</span>
                    <input type="number" min="0" inputMode="numeric" aria-label="ราคาสูงสุด" placeholder="สูงสุด" value={values.max_price} onChange={(e) => set({ max_price: e.target.value })} className={inputCls} />
                </div>
            </div>
            <Field label="สภาพสินค้า">
                <select value={values.condition} onChange={(e) => set({ condition: e.target.value })} className={inputCls}>
                    <option value="">ทุกสภาพ</option>
                    {conditions.map((c) => <option key={c}>{c}</option>)}
                </select>
            </Field>
        </div>
    );
}

export default function Index({ items, total, limit, pageSize, itemTypes, conditions, filters }) {
    const [q, setQ] = useState(filters.search);
    const [draft, setDraft] = useState(filters);
    const [sheet, setSheet] = useState(false);
    const [loading, setLoading] = useState(false);

    const go = (over, opts = {}) => {
        const next = { ...filters, search: q, ...over };
        if (next.sort === 'recommended') delete next.sort;
        const params = Object.fromEntries(Object.entries(next).filter(([, v]) => v !== '' && v !== false && v != null).map(([k, v]) => [k, v === true ? 1 : v]));
        router.get(route('items.index'), params, { preserveState: true, preserveScroll: true, onStart: () => setLoading(true), onFinish: () => setLoading(false), ...opts });
    };
    const apply = () => { go({ min_price: draft.min_price, max_price: draft.max_price, condition: draft.condition }); setSheet(false); };
    const clear = { min_price: '', max_price: '', condition: '' };
    const count = ['min_price', 'max_price', 'condition'].filter((k) => filters[k] !== '').length;
    const patch = (v) => setDraft({ ...draft, ...v });
    const panel = (
        <>
            <Filters values={draft} set={patch} conditions={conditions} />
            <div className="mt-5 flex gap-2">
                <Btn variant="outline" size="sm" className="flex-1" onClick={() => { patch(clear); go(clear); setSheet(false); }}>ล้าง</Btn>
                <Btn size="sm" className="flex-1" onClick={apply}>ใช้ตัวกรอง</Btn>
            </div>
        </>
    );

    return (
        <StealthTradeLayout>
            <Head title="ตลาด" />
            <div className="mx-auto max-w-6xl px-4 py-6 text-neutral-950 lg:py-10">
                <h1 className="text-[24px] font-bold lg:text-[30px]">ตลาด</h1>
                <p className="text-[13px] text-neutral-600">{num(total)} รายการ</p>

                <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); go({}); }}>
                    <div className="relative flex-1">
                        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500" />
                        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหาสินค้า" placeholder="ค้นหาสินค้า เช่น หูฟัง กล้อง" className={cx(inputCls, 'pl-11')} />
                    </div>
                    <button type="button" onClick={() => setSheet(true)} className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-[14px] font-semibold lg:hidden"><SlidersHorizontal size={16} /> ตัวกรอง{count > 0 && ` (${count})`}</button>
                </form>

                <ChipRow className="mt-3">
                    <Chip active={!filters.item_type_id} onClick={() => go({ item_type_id: '' })}>ทั้งหมด</Chip>
                    {itemTypes.map((t) => <Chip key={t.id} active={String(filters.item_type_id) === String(t.id)} onClick={() => go({ item_type_id: t.id })}>{t.name}</Chip>)}
                </ChipRow>

                <div className="mt-5 lg:grid lg:grid-cols-[230px_1fr] lg:gap-6">
                    <aside className="hidden lg:block"><Card className="sticky top-24"><h2 className="mb-4 font-bold">ตัวกรอง</h2>{panel}</Card></aside>
                    <div>
                        <div className="mb-4 flex items-center justify-between gap-3">
                            <label className="flex items-center text-[13px] text-neutral-600">
                                เรียงตาม
                                <select value={filters.sort} onChange={(e) => go({ sort: e.target.value })} className="border-0 !bg-transparent py-1 pl-1.5 pr-8 text-[13px] font-semibold text-neutral-950 focus:ring-1 focus:ring-neutral-950">
                                    {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                </select>
                            </label>
                            <div className="flex items-center gap-2 text-[13px] font-medium">เฉพาะที่พิสูจน์แล้ว <Toggle label="เฉพาะที่พิสูจน์แล้ว" checked={filters.verified} onChange={(v) => go({ verified: v })} /></div>
                        </div>
                        <div className={cx('transition-opacity', loading && 'opacity-50')}>
                            {items.length ? <ItemGrid items={items} className="lg:!grid-cols-3 xl:!grid-cols-4" /> : <Empty icon={PackageSearch} title="ไม่พบสินค้าที่ตรงเงื่อนไข">ลองเปลี่ยนคำค้นหรือล้างตัวกรอง</Empty>}
                        </div>
                        {items.length < total && <Btn variant="outline" className="mt-5 w-full" disabled={loading} onClick={() => go({ limit: limit + pageSize }, { replace: true })}>ดูเพิ่มเติม</Btn>}
                    </div>
                </div>
            </div>
            <Sheet open={sheet} onClose={() => setSheet(false)} title="ตัวกรอง">{panel}</Sheet>
        </StealthTradeLayout>
    );
}
