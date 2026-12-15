import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { compressImage } from '@/utils/compressImage';

const CONDITIONS = ['ใหม่', 'ดีมาก', 'ดี', 'พอใช้'];

const PHOTO_SLOTS = [
    { key: 'front', label: 'รูปด้านหน้า', hint: 'เห็นสินค้าทั้งชิ้น', required: true, accept: 'image/*' },
    { key: 'back', label: 'รูปด้านหลัง', hint: 'เห็นสินค้าทั้งชิ้น', required: true, accept: 'image/*' },
    { key: 'side', label: 'รูปด้านข้าง', hint: 'มุมเฉียง / ด้านข้าง', required: true, accept: 'image/*' },
    { key: 'detail', label: 'ตำหนิ / เลขซีเรียล', hint: 'โคลสอัปให้ชัด', required: true, accept: 'image/*' },
    { key: 'code', label: 'สินค้าคู่รหัสยืนยัน', hint: 'เขียนรหัสลงกระดาษถ่ายคู่สินค้า', required: true, accept: 'image/*' },
    { key: 'receipt', label: 'ใบเสร็จ', hint: 'ไม่บังคับ', required: false, accept: 'image/*' },
    { key: 'box', label: 'กล่อง', hint: 'ไม่บังคับ', required: false, accept: 'image/*' },
    { key: 'invoice', label: 'ใบกำกับภาษี', hint: 'ไม่บังคับ', required: false, accept: 'image/*' },
    { key: 'video', label: 'วิดีโอ', hint: 'ไม่บังคับ', required: false, accept: 'video/*' },
];

const inputCls =
    'w-full rounded-xl border border-neutral-300 bg-white text-neutral-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-500 focus:border-neutral-500';

function formatPrice(p) {
    return Number(p).toLocaleString('th-TH', { maximumFractionDigits: 2 });
}

function Header({ item }) {
    return (
        <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl overflow-hidden bg-neutral-100 shrink-0">
                {item.cover ? (
                    <img src={`/images/${item.cover}`} alt="" className="w-full h-full object-cover" />
                ) : (
                    <div className="w-full h-full flex items-center justify-center text-neutral-300">—</div>
                )}
            </div>
            <div className="min-w-0">
                <div className="text-sm font-semibold text-neutral-900 truncate">{item.name}</div>
                <div className="text-xs text-neutral-500">฿{formatPrice(item.price)}</div>
            </div>
        </div>
    );
}

function Stepper({ step }) {
    const steps = ['รายละเอียดและตำหนิ', 'รูปถ่ายและรหัสยืนยัน', 'ทบทวนและส่ง'];
    return (
        <div className="flex items-center gap-2">
            {steps.map((s, i) => {
                const n = i + 1;
                const active = n === step;
                const done = n < step;
                return (
                    <div key={s} className="flex items-center gap-2">
                        <div className={`flex items-center gap-1.5 ${active ? 'text-neutral-900' : done ? 'text-neutral-500' : 'text-neutral-300'}`}>
                            <span
                                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                    active ? 'bg-neutral-900 text-white' : done ? 'bg-neutral-200 text-neutral-700' : 'bg-neutral-100 text-neutral-400'
                                }`}
                            >
                                {done ? '✓' : n}
                            </span>
                            <span className={`text-xs font-medium ${active ? '' : 'hidden sm:inline'}`}>{s}</span>
                        </div>
                        {n < 3 && <span className="w-6 h-px bg-neutral-200" />}
                    </div>
                );
            })}
        </div>
    );
}

function Intro({ item }) {
    const [agree, setAgree] = useState(false);
    return (
        <StealthTradeLayout>
            <Head title="พิสูจน์สินค้า" />
            <div className="mx-auto max-w-2xl px-4 py-8">
                <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden">
                    <div className="px-6 py-5 border-b border-neutral-200 flex items-center gap-3">
                        <span className="material-symbols-outlined text-neutral-900">verified_user</span>
                        <div>
                            <h1 className="text-lg font-bold text-neutral-900">Proof Stock</h1>
                            <p className="text-xs text-neutral-400">พิสูจน์สินค้า</p>
                        </div>
                    </div>

                    <div className="p-6">
                        <Header item={item} />
                        <div className="mt-5 space-y-3 text-sm text-neutral-600">
                            <p className="text-neutral-900 font-semibold">ยืนยันว่าสินค้ามีอยู่จริงและตรงตามที่ลงขาย</p>
                            <ul className="space-y-2 list-disc pl-5">
                                <li>ถ่ายรูปสินค้าจริงอย่างน้อย 4 มุม (หน้า / หลัง / ข้าง / ตำหนิหรือเลขซีเรียล)</li>
                                <li>เขียนรหัสยืนยันลงกระดาษ แล้วถ่ายรูปคู่กับสินค้า</li>
                                <li>กรอกสภาพสินค้าตามความเป็นจริง</li>
                            </ul>
                            <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3 text-xs text-neutral-500">
                                ใช้เวลากรอกประมาณ 5 นาที แอดมินจะตรวจภายใน 24 ชั่วโมง
                            </div>
                        </div>
                    </div>

                    <div className="px-6 py-5 border-t border-neutral-200 flex flex-col gap-3">
                        <label className="flex items-start gap-2 text-sm text-neutral-600">
                            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5" />
                            ฉันเข้าใจข้อกำหนดและพร้อมส่งหลักฐานจริงของสินค้า
                        </label>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                disabled={!agree}
                                onClick={() => router.post(route('items.proof.start', item.id))}
                                className="px-5 py-2.5 bg-neutral-900 hover:bg-black disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors"
                            >
                                เริ่มยืนยัน
                            </button>
                            <Link
                                href={route('account.items')}
                                className="px-5 py-2.5 border border-neutral-300 text-neutral-700 text-sm font-semibold rounded-xl hover:border-neutral-500 transition-colors"
                            >
                                ทำทีหลัง
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </StealthTradeLayout>
    );
}

function Row({ label, value }) {
    return (
        <div className="flex items-start justify-between gap-4">
            <span className="text-neutral-400 shrink-0">{label}</span>
            <span className="text-neutral-800 text-right break-words">{value}</span>
        </div>
    );
}

function Wizard({ item, proof }) {
    const [step, setStep] = useState(1);
    const [previews, setPreviews] = useState({});
    const [agree, setAgree] = useState(false);
    const { data, setData, post, processing, errors } = useForm({
        brand: proof.brand ?? '',
        model: proof.model ?? '',
        serial_number: proof.serial_number ?? '',
        condition: proof.condition ?? '',
        included_items: proof.included_items ?? '',
        defects: proof.defects ?? '',
        note: proof.note ?? '',
        photos: { front: [], back: [], side: [], detail: [], code: [], receipt: [], box: [], invoice: [], video: [] },
    });

    const onFiles = async (slot, e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        const compressed = await Promise.all(files.map(compressImage));
        setPreviews((p) => ({ ...p, [slot]: compressed.map((f) => URL.createObjectURL(f)) }));
        setData('photos', { ...data.photos, [slot]: compressed });
    };

    const countPhotos = (slot) => (data.photos[slot] || []).length;

    const confidence = () => {
        let s = 0;
        for (const k of ['front', 'back', 'side', 'detail']) if (countPhotos(k)) s += 10;
        if (countPhotos('code')) s += 30;
        if (countPhotos('receipt') || countPhotos('box') || countPhotos('invoice')) s += 15;
        return s;
    };

    const requiredDone = ['front', 'back', 'side', 'detail', 'code'].every((k) => countPhotos(k) > 0);

    const submit = (e) => {
        e.preventDefault();
        post(route('items.proof.store', item.id));
    };

    const totalPhotos = Object.values(data.photos).reduce((a, b) => a + (b || []).length, 0);

    return (
        <StealthTradeLayout>
            <Head title="พิสูจน์สินค้า" />
            <div className="mx-auto max-w-2xl px-4 py-8">
                <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden">
                    <div className="px-6 py-5 border-b border-neutral-200 flex items-center justify-between gap-4">
                        <Header item={item} />
                        <span className="text-xs text-neutral-400 shrink-0">ขั้นที่ {step} / 3</span>
                    </div>

                    <div className="px-6 py-4 border-b border-neutral-100 overflow-x-auto">
                        <Stepper step={step} />
                    </div>

                    <form onSubmit={submit}>
                        {step === 1 && (
                            <div className="p-6 space-y-4">
                                <h2 className="text-base font-bold text-neutral-900">รายละเอียดและตำหนิ</h2>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-sm font-medium text-neutral-700 mb-1">ยี่ห้อ</label>
                                        <input value={data.brand} onChange={(e) => setData('brand', e.target.value)} className={inputCls} placeholder="เช่น Olympus" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-neutral-700 mb-1">รุ่น</label>
                                        <input value={data.model} onChange={(e) => setData('model', e.target.value)} className={inputCls} placeholder="เช่น Mju II" />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-neutral-700 mb-1">เลขซีเรียล</label>
                                    <input value={data.serial_number} onChange={(e) => setData('serial_number', e.target.value)} className={inputCls} placeholder="เช่น 1234567" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-neutral-700 mb-1">
                                        สภาพสินค้า <span className="text-red-500">*</span>
                                    </label>
                                    <select value={data.condition} onChange={(e) => setData('condition', e.target.value)} className={inputCls}>
                                        <option value="">— เลือกสภาพ —</option>
                                        {CONDITIONS.map((c) => (
                                            <option key={c} value={c}>
                                                {c}
                                            </option>
                                        ))}
                                    </select>
                                    {errors.condition && <p className="text-sm text-red-500 mt-1">{errors.condition}</p>}
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-neutral-700 mb-1">สิ่งที่แถมมาด้วย</label>
                                    <input value={data.included_items} onChange={(e) => setData('included_items', e.target.value)} className={inputCls} placeholder="เช่น กล้อง + สายคล้อง" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-neutral-700 mb-1">ตำหนิ</label>
                                    <textarea
                                        rows={3}
                                        value={data.defects}
                                        onChange={(e) => setData('defects', e.target.value)}
                                        className={inputCls}
                                        placeholder="เช่น รอยขีดเล็ก ๆ ใกล้ช่องฟิล์ม, สีลอกที่มุมกล้อง"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-neutral-700 mb-1">หมายเหตุ</label>
                                    <textarea
                                        rows={2}
                                        value={data.note}
                                        onChange={(e) => setData('note', e.target.value)}
                                        className={inputCls}
                                        placeholder="เช่น เลนส์ใส ใช้งานได้ปกติ"
                                    />
                                </div>
                            </div>
                        )}

                        {step === 2 && (
                            <div className="p-6 space-y-4">
                                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 flex items-center justify-between gap-4">
                                    <div>
                                        <div className="text-xs text-neutral-400">รหัสยืนยัน (ใช้ได้ 24 ชั่วโมง)</div>
                                        <div className="font-mono text-xl font-bold tracking-widest text-neutral-900">{proof.verification_code}</div>
                                    </div>
                                    <div className="text-xs text-neutral-500 max-w-[220px] text-right">เขียนรหัสนี้ลงกระดาษ แล้วถ่ายรูปคู่กับสินค้าจริง</div>
                                </div>

                                {PHOTO_SLOTS.map((slot) => {
                                    const previewList = previews[slot.key] || [];
                                    const count = countPhotos(slot.key);
                                    return (
                                        <div key={slot.key}>
                                            <label className="block text-sm font-medium text-neutral-700 mb-1">
                                                {slot.label} {slot.required && <span className="text-red-500">*</span>}
                                            </label>
                                            {slot.hint && <p className="text-xs text-neutral-400 mb-1">{slot.hint}</p>}
                                            <input
                                                type="file"
                                                accept={slot.accept}
                                                multiple
                                                onChange={(e) => onFiles(slot.key, e)}
                                                className="block w-full text-sm text-neutral-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-neutral-100 file:text-neutral-900 file:font-medium hover:file:bg-neutral-200"
                                            />
                                            {errors[`photos.${slot.key}`] && <p className="text-sm text-red-500 mt-1">{errors[`photos.${slot.key}`]}</p>}
                                            {count > 0 && (
                                                <div className="mt-2 flex gap-2 flex-wrap">
                                                    {previewList.map((src, i) =>
                                                        slot.key === 'video' ? (
                                                            <span key={i} className="text-xs text-neutral-500 bg-neutral-100 rounded-lg px-3 py-2">
                                                                🎬 วิดีโอ {i + 1}
                                                            </span>
                                                        ) : (
                                                            <img key={i} src={src} alt="" className="w-16 h-16 rounded-lg object-cover border border-neutral-200" />
                                                        )
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {step === 3 && (
                            <div className="p-6 space-y-4">
                                <h2 className="text-base font-bold text-neutral-900">ทบทวนก่อนส่ง</h2>
                                <div className="rounded-xl border border-neutral-200 p-4 space-y-2 text-sm">
                                    <Row label="สภาพ" value={data.condition || '—'} />
                                    <Row label="ยี่ห้อ / รุ่น" value={[data.brand, data.model].filter(Boolean).join(' ') || '—'} />
                                    <Row label="เลขซีเรียล" value={data.serial_number ? `${data.serial_number.slice(-3)}` : '—'} />
                                    <Row label="สิ่งที่แถม" value={data.included_items || '—'} />
                                    <Row label="ตำหนิ" value={data.defects || '—'} />
                                    <Row label="หมายเหตุ" value={data.note || '—'} />
                                    <Row label="รูปที่อัปโหลด" value={`${totalPhotos} รูป`} />
                                </div>

                                <div className="rounded-xl border border-neutral-200 p-4 flex items-center justify-between">
                                    <div className="text-sm text-neutral-600">ระดับความมั่นใจโดยประมาณ</div>
                                    <div className="text-xl font-bold text-neutral-900">{confidence()}%</div>
                                </div>

                                <label className="flex items-start gap-2 text-sm text-neutral-600">
                                    <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5" />
                                    ฉันยืนยันว่าข้อมูลและรูปภาพทั้งหมดเป็นความจริง
                                </label>
                            </div>
                        )}

                        <div className="px-6 py-5 border-t border-neutral-200 flex items-center justify-between">
                            <button
                                type="button"
                                onClick={() => setStep((s) => Math.max(1, s - 1))}
                                className="px-4 py-2.5 border border-neutral-300 text-neutral-700 text-sm font-semibold rounded-xl hover:border-neutral-500 transition-colors disabled:opacity-40"
                                disabled={step === 1}
                            >
                                ย้อนกลับ
                            </button>

                            {step < 3 ? (
                                <button
                                    type="button"
                                    onClick={() => setStep((s) => s + 1)}
                                    disabled={step === 1 ? !data.condition : !requiredDone}
                                    className="px-5 py-2.5 bg-neutral-900 hover:bg-black disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition-colors"
                                >
                                    {step === 1 ? 'ไปถ่ายรูปหลายมุม' : 'ทบทวนและส่ง'}
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    disabled={processing || !agree}
                                    className="px-5 py-2.5 bg-neutral-900 hover:bg-black disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition-colors"
                                >
                                    {processing ? 'กำลังส่ง...' : 'ส่งให้แอดมินตรวจ'}
                                </button>
                            )}
                        </div>
                    </form>
                </div>
            </div>
        </StealthTradeLayout>
    );
}

function StatusView({ item, proof }) {
    const code = `PR-${String(proof.id).padStart(4, '0')}`;
    const isVerified = proof.status === 'verified';
    const isPending = proof.status === 'pending';
    const isRejected = proof.status === 'rejected';
    const isMoreInfo = proof.status === 'need_more_info';

    return (
        <StealthTradeLayout>
            <Head title="สถานะการพิสูจน์สินค้า" />
            <div className="mx-auto max-w-2xl px-4 py-8">
                <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-6">
                    <Header item={item} />

                    <div className="mt-6 flex flex-col items-center text-center py-4">
                        {isVerified ? (
                            <>
                                <span className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-3xl">✓</span>
                                <h2 className="text-lg font-bold text-neutral-900 mt-3">ยืนยันสินค้าแล้ว</h2>
                                <p className="text-sm text-neutral-500 mt-1">ระดับความมั่นใจ {proof.confidence_score}%</p>
                            </>
                        ) : isPending ? (
                            <>
                                <span className="w-14 h-14 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-3xl material-symbols-outlined">
                                    hourglass_top
                                </span>
                                <h2 className="text-lg font-bold text-neutral-900 mt-3">ส่งคำขอแล้ว</h2>
                                <p className="text-sm text-neutral-500 mt-1">หมายเลขคำขอ {code}</p>
                            </>
                        ) : (
                            <>
                                <span className="w-14 h-14 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-3xl material-symbols-outlined">
                                    close
                                </span>
                                <h2 className="text-lg font-bold text-neutral-900 mt-3">{isMoreInfo ? 'ขอข้อมูลเพิ่มเติม' : 'คำขอถูกปฏิเสธ'}</h2>
                                <p className="text-sm text-neutral-500 mt-1">หมายเลขคำขอ {code}</p>
                            </>
                        )}
                    </div>

                    {isPending && (
                        <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 text-sm text-neutral-600 space-y-1">
                            <p>แอดมินกำลังตรวจหลักฐาน คาดว่าจะเสร็จภายใน 24 ชั่วโมง</p>
                            <p>ผลการตรวจจะแจ้งทางแชทและอีเมล</p>
                        </div>
                    )}

                    {proof.admin_note && (
                        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700 mt-4">
                            <p className="font-semibold">ความคิดเห็นจากแอดมิน</p>
                            <p className="mt-1">{proof.admin_note}</p>
                        </div>
                    )}

                    {(isRejected || isMoreInfo) && (
                        <button
                            type="button"
                            onClick={() => router.post(route('items.proof.start', item.id))}
                            className="mt-4 w-full px-5 py-2.5 bg-neutral-900 hover:bg-black text-white text-sm font-semibold rounded-xl transition-colors"
                        >
                            แก้ไขและส่งใหม่
                        </button>
                    )}

                    <div className="mt-6">
                        <Link href={route('account.items')} className="text-sm text-neutral-500 hover:text-neutral-700">
                            ← กลับไปสินค้าของฉัน
                        </Link>
                    </div>
                </div>
            </div>
        </StealthTradeLayout>
    );
}

export default function Proof({ item, proof }) {
    if (proof && proof.status !== 'draft') {
        return <StatusView item={item} proof={proof} />;
    }
    return proof ? <Wizard item={item} proof={proof} /> : <Intro item={item} />;
}
