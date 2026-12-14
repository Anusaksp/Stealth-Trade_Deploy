import { Head, Link, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { compressImage } from '@/utils/compressImage';
import { Card, GrayBox, Icon, PrimaryButton, SecondaryButton } from '@/Components/Proof/ui';

const ANGLES = [
    { key: 'front', label: 'ด้านหน้า' },
    { key: 'back', label: 'ด้านหลัง' },
    { key: 'side', label: 'ด้านข้าง' },
    { key: 'defect_serial', label: 'ตำหนิ / Serial' },
];

const inputCls =
    'w-full rounded-2xl border border-[#e2e2e2] bg-white text-neutral-900 px-4 py-3 text-[15px] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-neutral-900';

function Field({ label, required, hint, error, children }) {
    return (
        <div>
            <div className="flex items-baseline justify-between mb-1.5">
                <label className="text-sm font-semibold text-neutral-900">
                    {label}
                    {required && <span className="text-neutral-400"> *</span>}
                </label>
                {hint && <span className="text-xs text-neutral-500">{hint}</span>}
            </div>
            {children}
            {error && <p className="text-sm text-neutral-900 mt-1.5 flex items-center gap-1"><Icon name="error" size={16} />{error}</p>}
        </div>
    );
}

function PhotoSlot({ angle, file, error, onPick }) {
    const [url, setUrl] = useState(null);

    useEffect(() => {
        if (!file) return setUrl(null);
        const u = URL.createObjectURL(file);
        setUrl(u);
        return () => URL.revokeObjectURL(u);
    }, [file]);

    return (
        <label
            className={`relative aspect-square rounded-2xl overflow-hidden cursor-pointer flex items-center justify-center transition-colors ${
                url ? 'border border-[#e2e2e2]' : `border-2 border-dashed ${error ? 'border-neutral-900' : 'border-[#d6d6d6]'} bg-[#fafafa] hover:border-neutral-500`
            }`}
        >
            {/* รูปตอนลงขาย อัปโหลดจากเครื่องได้ (ไม่ใช่ฟังก์ชันพิสูจน์) */}
            <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) onPick(await compressImage(f));
                    e.target.value = '';
                }}
            />
            {url ? (
                <img src={url} alt={angle.label} className="w-full h-full object-cover" />
            ) : (
                <div className="flex flex-col items-center gap-1 text-neutral-400">
                    <Icon name="add_photo_alternate" size={28} />
                </div>
            )}
            <span
                className={`absolute left-2 bottom-2 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    url ? 'bg-[#0a0a0a] text-white' : 'bg-white border border-[#e2e2e2] text-neutral-700'
                }`}
            >
                {url && <Icon name="check" size={12} className="mr-0.5 align-[-2px]" />}
                {angle.label}
            </span>
        </label>
    );
}

export default function Create({ itemTypes, addresses }) {
    const { data, setData, post, processing, errors, transform } = useForm({
        name: '',
        price: '',
        item_type_id: '',
        description: '',
        pickup_address_id: '',
        no_defects: false,
        defects: [{ description: '', position: '' }],
        photos: { front: null, back: null, side: null, defect_serial: null },
    });

    const photoCount = ANGLES.filter((a) => data.photos[a.key]).length;

    const setDefect = (i, key, value) => {
        const next = data.defects.map((d, idx) => (idx === i ? { ...d, [key]: value } : d));
        setData('defects', next);
    };

    const submit = (e) => {
        e.preventDefault();
        transform((d) => ({
            ...d,
            no_defects: d.no_defects ? 1 : 0,
            defects: d.no_defects ? [] : d.defects.filter((x) => x.description.trim() !== ''),
        }));
        post(route('items.store'), { forceFormData: true });
    };

    return (
        <StealthTradeLayout>
            <Head title="ขายสินค้า" />

            <div className="mx-auto w-full max-w-[560px] px-4 py-6">
                {/* breadcrumb */}
                <nav className="text-xs text-neutral-500 flex items-center gap-1.5 mb-3">
                    <Link href={route('items.index')} className="hover:text-neutral-900">ตลาด</Link>
                    <span>/</span>
                    <Link href={route('account.items')} className="hover:text-neutral-900">สินค้าของฉัน</Link>
                    <span>/</span>
                    <span className="text-neutral-900 font-medium">ขายสินค้า</span>
                </nav>

                <h1 className="text-[28px] font-bold text-neutral-900 leading-tight">ขายสินค้า</h1>
                <p className="text-sm text-neutral-500 mt-1 mb-5">กรอกให้ครบ แล้วพิสูจน์สินค้าในขั้นถัดไป</p>

                <form onSubmit={submit} className="space-y-4">
                    <Card className="p-5 space-y-4">
                        <Field label="ชื่อสินค้า" required error={errors.name}>
                            <input
                                type="text"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                className={inputCls}
                                placeholder="เช่น iPhone 13 128GB สีดำ"
                            />
                        </Field>

                        <div className="grid grid-cols-2 gap-3">
                            <Field label="ราคา (บาท)" required error={errors.price}>
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    min="0.01"
                                    step="0.01"
                                    value={data.price}
                                    onChange={(e) => setData('price', e.target.value)}
                                    className={inputCls}
                                    placeholder="1500"
                                />
                            </Field>
                            <Field label="ประเภท" required error={errors.item_type_id}>
                                <select
                                    value={data.item_type_id}
                                    onChange={(e) => setData('item_type_id', e.target.value)}
                                    className={inputCls}
                                >
                                    <option value="">เลือก</option>
                                    {itemTypes.map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.name}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                        </div>

                        <Field label="รายละเอียด" required error={errors.description}>
                            <textarea
                                rows={4}
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                                className={inputCls}
                                placeholder="สภาพสินค้า สเปก อุปกรณ์ที่ให้ไปด้วย"
                            />
                        </Field>

                        <Field label="จุดส่งสินค้า (ไม่บังคับ)" hint="ผู้ซื้อเห็นแค่จังหวัด" error={errors.pickup_address_id}>
                            <select
                                value={data.pickup_address_id}
                                onChange={(e) => setData('pickup_address_id', e.target.value)}
                                className={inputCls}
                            >
                                <option value="">ไม่ระบุ</option>
                                {addresses.map((a) => (
                                    <option key={a.id} value={a.id}>
                                        {a.label} · {a.province}
                                    </option>
                                ))}
                            </select>
                        </Field>
                    </Card>

                    {/* ตำหนิ */}
                    <Card className="p-5">
                        <div className="flex items-baseline justify-between mb-3">
                            <div className="text-sm font-semibold text-neutral-900">
                                ตำหนิ<span className="text-neutral-400"> *</span>
                            </div>
                            <span className="text-xs font-semibold text-neutral-900">ต้องแจ้งตามจริง</span>
                        </div>

                        {!data.no_defects && (
                            <div className="space-y-2.5 mb-3">
                                {data.defects.map((d, i) => (
                                    <div key={i} className="rounded-2xl border border-[#e2e2e2] p-3 flex gap-2 items-start">
                                        <div className="flex-1 space-y-2 min-w-0">
                                            <input
                                                type="text"
                                                value={d.description}
                                                onChange={(e) => setDefect(i, 'description', e.target.value)}
                                                className={`${inputCls} py-2.5`}
                                                placeholder="คำอธิบาย เช่น รอยขีดข่วนเล็ก"
                                            />
                                            <input
                                                type="text"
                                                value={d.position}
                                                onChange={(e) => setDefect(i, 'position', e.target.value)}
                                                className={`${inputCls} py-2.5`}
                                                placeholder="ตำแหน่ง เช่น มุมขวาล่างด้านหลัง"
                                            />
                                            {errors[`defects.${i}.description`] && (
                                                <p className="text-xs text-neutral-900">{errors[`defects.${i}.description`]}</p>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setData('defects', data.defects.filter((_, idx) => idx !== i))}
                                            className="w-10 h-10 rounded-full flex items-center justify-center text-neutral-500 hover:bg-[#f2f2f2] hover:text-neutral-900 shrink-0"
                                            aria-label="ลบตำหนิ"
                                        >
                                            <Icon name="delete" size={20} />
                                        </button>
                                    </div>
                                ))}

                                <button
                                    type="button"
                                    onClick={() => setData('defects', [...data.defects, { description: '', position: '' }])}
                                    className="w-full h-12 rounded-2xl border-2 border-dashed border-[#d6d6d6] text-sm font-semibold text-neutral-700 hover:border-neutral-500 flex items-center justify-center gap-1.5"
                                >
                                    <Icon name="add" size={18} /> เพิ่มตำหนิ
                                </button>
                            </div>
                        )}

                        <label className="flex items-center gap-2.5 text-sm text-neutral-900 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={data.no_defects}
                                onChange={(e) => setData('no_defects', e.target.checked)}
                                className="w-5 h-5 rounded-md border-neutral-400 text-neutral-900 focus:ring-neutral-900"
                            />
                            สินค้าไม่มีตำหนิ
                        </label>
                        {errors.defects && (
                            <p className="text-sm text-neutral-900 mt-2 flex items-center gap-1"><Icon name="error" size={16} />{errors.defects}</p>
                        )}
                    </Card>

                    {/* รูป 4 มุม */}
                    <Card className="p-5">
                        <div className="flex items-baseline justify-between mb-3">
                            <div className="text-sm font-semibold text-neutral-900">
                                รูปสินค้า 4 มุม<span className="text-neutral-400"> *</span>
                            </div>
                            <span className="font-mono text-sm font-bold text-neutral-900">{photoCount}/4</span>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            {ANGLES.map((a) => (
                                <div key={a.key}>
                                    <PhotoSlot
                                        angle={a}
                                        file={data.photos[a.key]}
                                        error={errors[`photos.${a.key}`]}
                                        onPick={(f) => setData('photos', { ...data.photos, [a.key]: f })}
                                    />
                                    {errors[`photos.${a.key}`] && (
                                        <p className="text-xs text-neutral-900 mt-1">{errors[`photos.${a.key}`]}</p>
                                    )}
                                </div>
                            ))}
                        </div>
                        <p className="text-xs text-neutral-500 mt-3">
                            รูปตอนลงขายเลือกจากเครื่องได้ · ระบบลบตำแหน่ง GPS ออกให้อัตโนมัติ
                        </p>
                        {errors.photos && <p className="text-sm text-neutral-900 mt-1">{errors.photos}</p>}
                    </Card>

                    <GrayBox icon="verified_user">
                        <div className="font-semibold text-neutral-900">หลังลงขาย สินค้าขึ้นสถานะ "ยังไม่พิสูจน์"</div>
                        <div className="mt-0.5">ระบบจะพาไปหน้าแนะนำการพิสูจน์ ทำบนมือถือ ใช้เวลาประมาณ 5 นาที</div>
                    </GrayBox>

                    <div className="grid grid-cols-[1fr_2fr] gap-3 pt-1">
                        <SecondaryButton href={route('account.items')}>ยกเลิก</SecondaryButton>
                        <PrimaryButton type="submit" disabled={processing}>
                            {processing ? 'กำลังบันทึก...' : 'ลงขายสินค้า'}
                        </PrimaryButton>
                    </div>
                </form>
            </div>
        </StealthTradeLayout>
    );
}
