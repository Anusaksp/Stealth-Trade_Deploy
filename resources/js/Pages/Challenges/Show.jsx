import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, Clock, Lock } from 'lucide-react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { Btn, Card, checkCls, Eyebrow, inputCls, Lightbox, LivePhoto, Sheet, Tag, Thumb } from '@/Components/ui';
import { angleLabel, baht, dayTime, remaining } from '@/utils/constants';

const STATUS = {
    pending: ['amber', 'รอผู้ขายตอบ'], answered: ['green', 'ตอบแล้ว'], expired: ['red', 'หมดเวลา'], declined: ['red', 'ถูกปฏิเสธ'], cancelled: ['gray', 'ยกเลิกแล้ว'],
};

function DeclineSheet({ open, onClose, id, options }) {
    const { data, setData, post, processing, errors } = useForm({ reasons: [], note: '' });
    const toggle = (k) => setData('reasons', data.reasons.includes(k) ? data.reasons.filter((x) => x !== k) : [...data.reasons, k]);
    const severe = data.reasons.some((k) => k in options.severe);
    const group = (title, list) => (
        <fieldset className="mb-4">
            <legend className="mb-1 text-[13px] font-semibold">{title}</legend>
            {Object.entries(list).map(([k, t]) => <label key={k} className="flex cursor-pointer items-center gap-2.5 py-1.5 text-[14px]"><input type="checkbox" checked={data.reasons.includes(k)} onChange={() => toggle(k)} className={checkCls} /> {t}</label>)}
        </fieldset>
    );
    return (
        <Sheet open={open} onClose={onClose} title="ปฏิเสธคำขอ">
            {group('เหตุผลทั่วไป (ไม่เลือกก็ได้)', options.normal)}
            {group('เหตุผลร้ายแรง (ไม่คืนสิทธิ์ให้ผู้ซื้อ)', options.severe)}
            <label htmlFor="decline-note" className="mb-1.5 block text-[13px] font-semibold">พิมพ์เหตุผล <span className="text-red-600">*</span></label>
            <textarea id="decline-note" rows={3} maxLength={500} value={data.note} onChange={(e) => setData('note', e.target.value)} placeholder="ผู้ซื้อจะเห็นข้อความนี้" className={inputCls} />
            {errors.note && <p role="alert" className="mt-1 text-[13px] text-red-600">{errors.note}</p>}
            <p className={`mt-3 rounded-xl px-4 py-3 text-[13px] ${severe ? 'bg-red-50 text-red-900' : 'bg-neutral-100'}`}>{severe ? 'ผู้ซื้อจะไม่ได้สิทธิ์คืน และเรื่องนี้จะส่งให้ทีมงานตรวจสอบ' : 'ผู้ซื้อจะได้สิทธิ์ชาเลนจ์คืน 1 ครั้ง'}</p>
            <Btn className="mt-4 w-full" disabled={processing || data.note.trim().length < 3} onClick={() => post(route('challenges.decline', id))}>ยืนยันการปฏิเสธ</Btn>
        </Sheet>
    );
}

export default function Show({ challenge: c, item, isSeller, photos, declineOptions }) {
    const [zoom, setZoom] = useState(null);
    const [declining, setDeclining] = useState(false);
    const [tone, text] = STATUS[c.status];
    return (
        <StealthTradeLayout>
            <Head title="ชาเลนจ์" />
            <div className="mx-auto max-w-2xl space-y-4 px-4 py-6 text-neutral-950 lg:py-10">
                {isSeller && <Link href={route('challenges.item', item.id)} className="inline-flex items-center gap-1 text-[13px] text-neutral-600 hover:text-neutral-950"><ChevronLeft size={15} /> ชาเลนจ์ทั้งหมดของสินค้านี้</Link>}
                <div>
                    <Eyebrow>Challenge</Eyebrow>
                    <div className="mt-1 flex items-center justify-between gap-3"><h1 className="text-[22px] font-bold lg:text-[28px]">{isSeller ? 'ผู้ซื้อขอดูสินค้าเพิ่ม' : 'ชาเลนจ์ของคุณ'}</h1><Tag tone={tone}>{text}</Tag></div>
                </div>
                <Link href={route('items.show', item.id)} className="flex items-center gap-3 rounded-2xl border border-neutral-200/80 bg-white p-3.5 hover:border-neutral-400">
                    <Thumb path={item.cover_image} className="h-14 w-14 shrink-0 rounded-xl" />
                    <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold">{item.name}</span><span className="text-[13px] text-neutral-600">{baht(item.price)}</span></span>
                    <ChevronRight size={18} className="text-neutral-500" />
                </Link>
                <Card>
                    <div className="text-[13px] text-neutral-600">สิ่งที่ขอ</div>
                    <p className="mt-1 text-[16px] font-semibold leading-relaxed">{c.body}</p>
                    <p className="mt-2 text-[13px] text-neutral-600">{c.photo_count} รูป · ส่งเมื่อ {dayTime(c.created_at)}</p>
                    {c.status === 'pending' && <p className="mt-3 flex items-center gap-2 rounded-xl bg-amber-100 px-3.5 py-2.5 text-[13px] font-medium text-amber-950"><Clock size={15} /> {isSeller ? 'ต้องตอบภายใน' : 'ผู้ขายมีเวลาอีก'} {remaining(c.due_at)}</p>}
                    {c.status === 'pending' && isSeller && <Btn href={route('challenges.camera', c.id)} className="mt-3 w-full"><Camera size={17} /> ถ่ายรูปตอบ</Btn>}
                    {declineOptions && <Btn variant="outline" className="mt-2 w-full" onClick={() => setDeclining(true)}>ปฏิเสธคำขอ</Btn>}
                    {c.status === 'declined' && (
                        <div className="mt-3 rounded-xl bg-red-50 px-3.5 py-3 text-[13.5px]">
                            <b>เหตุผลที่ปฏิเสธ</b>
                            {c.decline_reasons.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1.5">{c.decline_reasons.map((r) => <Tag key={r} tone="red" className="!whitespace-normal">{r}</Tag>)}</div>}
                            <p className="mt-1.5 whitespace-pre-line break-words">{c.decline_note}</p>
                            <p className="mt-2 text-[12.5px] text-neutral-600">{c.refunded ? (isSeller ? 'ผู้ซื้อได้สิทธิ์ชาเลนจ์คืนแล้ว' : 'คืนสิทธิ์ชาเลนจ์ให้คุณแล้ว') : 'ไม่คืนสิทธิ์ เพราะเป็นเหตุผลร้ายแรง และทีมงานได้รับรายงานแล้ว'}</p>
                        </div>
                    )}
                    {c.status === 'expired' && <p className="mt-3 text-[13px]">{isSeller ? 'เลยกำหนดตอบแล้ว อัตราตอบตรงเวลาของร้านจะลดลง' : 'ผู้ขายไม่ได้ตอบภายใน 5 ชั่วโมง'}</p>}
                    {c.status === 'cancelled' && <p className="mt-3 text-[13px]">สินค้าขายแล้วหรือถูกนำออกก่อนที่ผู้ขายจะตอบ</p>}
                </Card>
                {photos.length > 0 && (
                    <Card>
                        <h2 className="text-[16px] font-bold">รูปถ่ายสด</h2>
                        <p className="mb-3 text-[13px] text-neutral-600">ตอบเมื่อ {dayTime(c.answered_at)} · รหัสบนรูปต้องเป็น <b className="font-label">{c.code}</b></p>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{photos.map((p) => <LivePhoto key={p.id} photo={p} label={angleLabel(p.angle)} onOpen={setZoom} />)}</div>
                    </Card>
                )}
                {!isSeller && item.status === 'available' && c.status !== 'pending' && <Btn href={route('orders.checkout', item.id)} className="w-full">ซื้อเลย</Btn>}
                <p className="flex items-center justify-center gap-1.5 text-[12px] text-neutral-600"><Lock size={12} /> เห็นเฉพาะผู้ซื้อและผู้ขายในชาเลนจ์นี้</p>
            </div>
            {declineOptions && <DeclineSheet open={declining} onClose={() => setDeclining(false)} id={c.id} options={declineOptions} />}
            <Lightbox photo={zoom} onClose={() => setZoom(null)} />
        </StealthTradeLayout>
    );
}
