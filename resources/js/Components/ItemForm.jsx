import { useForm } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { ImagePlus, ShieldCheck, X } from 'lucide-react';
import { Btn, Card, cx, Field, inputCls, SelectSheet } from '@/Components/ui';
import { compressImage } from '@/utils/compressImage';
import { PROVINCES } from '@/utils/constants';

const ACCESSORIES = ['กล่อง', 'สายชาร์จ', 'ใบเสร็จ', 'คู่มือ'];
const MAX_PHOTOS = 5;
const NO_WARRANTY = 'ไม่มีประกัน';

const splitWarranty = (w) => {
    const m = /^(ประกันศูนย์|ประกันร้าน) เหลือ (\d+) เดือน$/.exec(w ?? '');
    return m ? [m[1], m[2]] : [w || '', '3'];
};

/** เลือกรูปอะไรก็ได้ 1-5 รูป รูปแรกเป็นรูปหลัก */
function Photos({ photos, onChange, error }) {
    const [busy, setBusy] = useState(false);
    const [note, setNote] = useState(null);
    const urls = useRef(new Set());
    useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

    const add = async (list) => {
        const files = [...list].filter((f) => f.type.startsWith('image/'));
        const room = MAX_PHOTOS - photos.length;
        setNote(files.length > room ? `ใส่ได้สูงสุด ${MAX_PHOTOS} รูป จึงเพิ่มให้ ${room} รูปแรก` : null);
        setBusy(true);
        const added = await Promise.all(files.slice(0, room).map(async (f) => {
            const file = await compressImage(f);
            const url = URL.createObjectURL(file);
            urls.current.add(url);
            return { key: url, file, url };
        }));
        setBusy(false);
        if (added.length) onChange([...photos, ...added]);
    };

    return (
        <Card>
            <div className="flex items-center justify-between"><h2 className="text-[16px] font-bold">รูปสินค้า <span className="text-red-600">*</span></h2><b className="text-[13px]">{photos.length}/{MAX_PHOTOS}</b></div>
            <p className="mb-3 mt-0.5 text-[12.5px] text-neutral-600">เลือกรูปอะไรก็ได้ 1-{MAX_PHOTOS} รูป รูปแรกจะเป็นรูปหลัก</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!busy) add(e.dataTransfer.files); }}>
                {photos.map((p, i) => (
                    <div key={p.key} className="relative aspect-square overflow-hidden rounded-xl bg-neutral-100">
                        <img src={p.url} alt={`รูปสินค้า ${i + 1}`} className="h-full w-full object-cover" />
                        {i === 0 && <span className="absolute bottom-2 left-2 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white">รูปหลัก</span>}
                        <button type="button" aria-label={`ลบรูป ${i + 1}`} onClick={() => { setNote(null); onChange(photos.filter((x) => x.key !== p.key)); }} className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 hover:bg-white"><X size={16} /></button>
                    </div>
                ))}
                {photos.length < MAX_PHOTOS && (
                    <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-neutral-50 text-center focus-within:ring-2 focus-within:ring-neutral-950 hover:border-neutral-950">
                        <input type="file" accept="image/*" multiple disabled={busy} className="sr-only" onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; add(f); }} />
                        <ImagePlus size={22} strokeWidth={1.8} />
                        <span className="mt-1.5 text-[13px] font-semibold">{busy ? 'กำลังเตรียมรูป...' : 'เพิ่มรูป'}</span>
                        <span className="text-[11px] text-neutral-500">เลือกพร้อมกันหลายรูปได้</span>
                    </label>
                )}
            </div>
            {note && <p className="mt-2 text-[12px] text-amber-800">{note}</p>}
            {error && <p className="mt-2 text-[12px] text-red-600">{error}</p>}
        </Card>
    );
}

export default function ItemForm({ item, itemTypes, conditions, action, submitLabel, children }) {
    const w0 = splitWarranty(item?.warranty);
    const [warranty, setWarranty] = useState(w0[0]);
    const [months, setMonths] = useState(w0[1]);
    const [other, setOther] = useState(null);
    const top = useRef(null);
    const { data, setData, post, transform, processing, errors, progress, clearErrors } = useForm({
        name: item?.name ?? '', price: item ? Number(item.price) : '', description: item?.description ?? '',
        item_type_id: item?.item_type_id ?? '', condition: item?.condition ?? '',
        accessories: item?.accessories ?? [], ship_from_province: item?.ship_from_province ?? '',
        photos: item?.images.map((x) => ({ key: `saved-${x.id}`, id: x.id, url: `/images/${x.path}` })) ?? [],
    });

    // แก้ช่องไหน ข้อความผิดพลาดของช่องนั้นหายทันที
    const set = (k, v) => { clearErrors(k); setData(k, v); };
    const toggle = (a) => setData('accessories', data.accessories.includes(a) ? data.accessories.filter((x) => x !== a) : [...data.accessories, a]);
    const addOther = () => {
        const v = other?.trim();
        if (v && !data.accessories.includes(v)) setData('accessories', [...data.accessories, v]);
        setOther(null);
    };

    const submit = (e) => {
        e.preventDefault();
        transform(({ photos, ...d }) => ({
            ...d,
            keep: photos.filter((p) => p.id).map((p) => p.id),
            images: photos.filter((p) => p.file).map((p) => p.file),
            warranty: warranty.startsWith('ประกัน') && !warranty.includes('เหลือ') ? `${warranty} เหลือ ${months || 1} เดือน` : warranty,
        }));
        post(action, { forceFormData: true, preserveScroll: true, onError: () => top.current?.scrollIntoView({ behavior: 'smooth' }) });
    };
    const bad = Object.keys(errors).length;
    const pair = 'grid grid-cols-2 gap-3';

    return (
        <form onSubmit={submit} ref={top} className="scroll-mt-24">
            {bad > 0 && <div role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-[13px] text-red-800">ยังมีข้อมูลที่ต้องแก้ {bad} จุด ตรวจช่องที่มีข้อความสีแดง</div>}
            <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5 lg:space-y-0">
                <div className="space-y-4 lg:sticky lg:top-24">
                    <Photos photos={data.photos} error={errors.images ?? Object.entries(errors).find(([k]) => k.startsWith('images.'))?.[1]} onChange={(v) => { clearErrors(...Object.keys(errors).filter((k) => k.startsWith('images'))); setData('photos', v); }} />
                </div>

                <div className="space-y-4">
                    <Card className="space-y-4">
                        <h2 className="text-[16px] font-bold">ข้อมูลสินค้า</h2>
                        <Field label="ชื่อสินค้า" required error={errors.name}><input value={data.name} maxLength={255} onChange={(e) => set('name', e.target.value)} placeholder="เช่น iPhone 13 128GB สีดำ" className={inputCls} /></Field>
                        <div className={pair}>
                            <Field label="ราคา (บาท)" required error={errors.price}><input type="number" min="1" step="any" inputMode="decimal" value={data.price} onChange={(e) => set('price', e.target.value)} placeholder="1,500" className={inputCls} /></Field>
                            <div>
                                <div className="mb-1.5 text-[13px] font-semibold">หมวดหมู่ <span className="text-red-600">*</span></div>
                                <SelectSheet title="เลือกหมวดหมู่" searchable value={data.item_type_id} onChange={(v) => set('item_type_id', v)} options={itemTypes.map((t) => ({ value: t.id, label: t.name }))} />
                                {errors.item_type_id && <span className="mt-1 block text-[12px] text-red-600">{errors.item_type_id}</span>}
                            </div>
                        </div>
                        <Field label="รายละเอียด" required error={errors.description}><textarea rows={4} value={data.description} onChange={(e) => set('description', e.target.value)} placeholder="สเปก อุปกรณ์ที่ให้ไปด้วย และตำหนิ (ถ้ามี)" className={inputCls} /></Field>
                        <Field label="สภาพสินค้า" required error={errors.condition}>
                            <select value={data.condition} onChange={(e) => set('condition', e.target.value)} className={inputCls}><option value="">เลือก</option>{conditions.map((c) => <option key={c}>{c}</option>)}</select>
                        </Field>
                        <div className={warranty.startsWith('ประกัน') ? 'grid grid-cols-[1fr_120px] gap-3' : ''}>
                            <Field label="การรับประกัน" required error={errors.warranty}>
                                <select value={warranty} onChange={(e) => { clearErrors('warranty'); setWarranty(e.target.value); }} className={inputCls}><option value="">เลือก</option>{[NO_WARRANTY, 'ประกันศูนย์', 'ประกันร้าน'].map((c) => <option key={c}>{c}</option>)}</select>
                            </Field>
                            {warranty.startsWith('ประกัน') && <Field label="เหลือ (เดือน)"><input type="number" min="1" max="120" value={months} onChange={(e) => setMonths(e.target.value)} className={inputCls} /></Field>}
                        </div>
                        <div>
                            <div className="mb-1.5 text-[13px] font-semibold">อุปกรณ์ที่ได้รับ</div>
                            <div className="flex flex-wrap gap-2">
                                {[...new Set([...ACCESSORIES, ...data.accessories])].map((a) => {
                                    const on = data.accessories.includes(a);
                                    return <button key={a} type="button" aria-pressed={on} onClick={() => toggle(a)} className={cx('rounded-full border px-3.5 py-2 text-[12.5px] font-medium', on ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-neutral-200 hover:border-neutral-400')}>{a}</button>;
                                })}
                                {other === null
                                    ? <button type="button" onClick={() => setOther('')} className="rounded-full border border-neutral-200 px-3.5 py-2 text-[12.5px] font-medium hover:border-neutral-400">+ อื่น ๆ</button>
                                    : <input autoFocus maxLength={50} aria-label="อุปกรณ์อื่น" value={other} onChange={(e) => setOther(e.target.value)} onBlur={addOther} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOther(); } }} className="w-32 rounded-full border-neutral-950 px-3 py-1.5 text-[12.5px]" />}
                            </div>
                        </div>
                        <Field label="ส่งจากจังหวัด" hint="แสดงเฉพาะจังหวัด" error={errors.ship_from_province}>
                            <select value={data.ship_from_province} onChange={(e) => set('ship_from_province', e.target.value)} className={inputCls}>
                                <option value="">ไม่ระบุ</option>
                                {[...new Set([...PROVINCES, data.ship_from_province].filter(Boolean))].map((p) => <option key={p}>{p}</option>)}
                            </select>
                        </Field>
                    </Card>

                    {children ?? <div className="flex gap-2.5 rounded-xl bg-neutral-200/50 px-4 py-3 text-[13px] leading-relaxed"><ShieldCheck size={18} className="mt-0.5 shrink-0" /><span>ขั้นตอนถัดไป: ถ่ายรูปพิสูจน์สินค้าบนมือถือ ใช้เวลาประมาณ 5 นาที เพื่อรับป้าย <b>พิสูจน์แล้ว</b></span></div>}
                    <Btn type="submit" disabled={processing} className="w-full">{processing ? `กำลังอัปโหลด ${progress?.percentage ?? 0}%` : submitLabel}</Btn>
                    <Btn variant="ghost" href={route('account.items')} className="w-full">ยกเลิก</Btn>
                </div>
            </div>
        </form>
    );
}
