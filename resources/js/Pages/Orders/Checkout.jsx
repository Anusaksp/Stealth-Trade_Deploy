import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { EyeOff, MapPin, Plus, TriangleAlert, Wallet } from 'lucide-react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import AddressForm from '@/Components/AddressForm';
import { Btn, Card, checkCls, cx, Eyebrow, Sheet, Thumb } from '@/Components/ui';
import { baht } from '@/utils/constants';

export default function Checkout({ item, addresses, balance }) {
    const [sheet, setSheet] = useState(false);
    const { data, setData, post, transform, processing, errors } = useForm({ item_id: item.id, address_id: null, accept: false });
    const picked = addresses.find((a) => a.id === data.address_id) ?? addresses[0];
    const total = Number(item.price);
    const missing = Math.ceil(Math.max(0, total - Number(balance)));
    const todo = [!picked && 'เพิ่มที่อยู่จัดส่ง', missing > 0 && 'เติมพอยท์', !data.accept && 'ยอมรับข้อกำหนด'].filter(Boolean);
    const submit = () => { transform((d) => ({ ...d, address_id: picked.id })); post(route('orders.store')); };
    const problem = errors.item_id || errors.balance || errors.address_id;

    return (
        <StealthTradeLayout>
            <Head title="ยืนยันคำสั่งซื้อ" />
            <div className="mx-auto max-w-5xl px-4 py-6 text-neutral-950 lg:py-10">
                <h1 className="text-[22px] font-bold lg:text-[28px]">ยืนยันคำสั่งซื้อ</h1>
                <p className="mb-4 text-[13px] text-neutral-600">โปรดตรวจสอบรายละเอียดก่อนยืนยัน</p>
                <div className="space-y-4 lg:grid lg:grid-cols-[1.4fr_1fr] lg:items-start lg:gap-5 lg:space-y-0">
                    <div className="space-y-4">
                        <Card className="flex items-center gap-3">
                            <Thumb path={item.cover_image} className="h-14 w-14 shrink-0 rounded-xl" />
                            <div className="min-w-0 flex-1"><div className="line-clamp-2 text-[14px] font-semibold">{item.name}</div><div className="text-[12px] text-neutral-600">{item.seller_name} · 1 ชิ้น</div></div>
                            <b>{baht(total)}</b>
                        </Card>
                        <Card>
                            <h2 className="mb-3 text-[16px] font-bold">ที่อยู่จัดส่ง</h2>
                            <div className="space-y-2">
                                {addresses.map((a) => (
                                    <label key={a.id} className={cx('flex cursor-pointer gap-3 rounded-xl border p-3.5', picked?.id === a.id ? 'border-neutral-950' : 'border-neutral-200')}>
                                        <input type="radio" name="address" checked={picked?.id === a.id} onChange={() => setData('address_id', a.id)} className="mt-1 text-neutral-950 focus:ring-neutral-950" />
                                        <span className="text-[13.5px]"><b>{a.recipient_name}</b>{a.phone && ` · ${a.phone}`}<span className="block text-neutral-600">{[a.address_line, a.province, a.postal_code].filter(Boolean).join(' ')}</span></span>
                                    </label>
                                ))}
                                <div className="flex items-center gap-3 rounded-xl border border-dashed border-neutral-300 px-3.5 py-3"><MapPin size={18} className="text-neutral-600" /><span className="flex-1 text-[13px] text-neutral-600">{addresses.length ? 'ใช้ที่อยู่อื่น' : 'ยังไม่มีที่อยู่จัดส่ง'}</span><Btn size="sm" onClick={() => setSheet(true)}><Plus size={14} /> เพิ่ม</Btn></div>
                            </div>
                            <p className="mt-3 flex items-center gap-1.5 text-[12px] text-neutral-600"><EyeOff size={13} /> ที่อยู่ของคุณจะไม่แสดงต่อผู้ขาย</p>
                        </Card>
                        <Card>
                            <h2 className="mb-3 text-[16px] font-bold">ชำระเงิน</h2>
                            <div className="rounded-xl border-[1.5px] border-neutral-950 p-3.5">
                                <div className="flex items-center gap-2.5 text-[14px]"><Wallet size={18} /><b className="flex-1">Wallet (พอยท์)</b><span className="text-[13px] text-neutral-600">คงเหลือ {baht(balance)}</span></div>
                                {missing > 0 && (
                                    <>
                                        <div className="mt-3 flex gap-2.5 rounded-lg bg-amber-100 px-3.5 py-2.5 text-[13px] text-amber-950"><TriangleAlert size={16} className="mt-0.5 shrink-0" /><span><b>พอยท์ไม่เพียงพอ ต้องเติมอีก {baht(missing)}</b><br />เติมพอยท์เพื่อดำเนินการต่อ</span></div>
                                        <Btn variant="outline" size="sm" className="mt-3 w-full" href={route('wallet.checkout', { points: missing })}><Plus size={15} /> เติมพอยท์ {baht(missing)}</Btn>
                                    </>
                                )}
                            </div>
                        </Card>
                    </div>
                    <Card className="lg:sticky lg:top-24">
                        <Eyebrow className="mb-3">สรุปคำสั่งซื้อ</Eyebrow>
                        <dl className="space-y-2 text-[14px]">
                            <div className="flex justify-between"><dt className="text-neutral-600">ยอดรวมสินค้า</dt><dd>{baht(total)}</dd></div>
                            <div className="flex justify-between"><dt className="text-neutral-600">ค่าจัดส่ง</dt><dd>ฟรี</dd></div>
                            <div className="flex justify-between border-t border-neutral-200 pt-3 text-[16px] font-bold"><dt>ยอดชำระทั้งสิ้น</dt><dd>{baht(total)}</dd></div>
                        </dl>
                        <label className="mt-4 flex gap-2.5 text-[13px]"><input type="checkbox" checked={data.accept} onChange={(e) => setData('accept', e.target.checked)} className={checkCls} /><span>ฉันยอมรับ<Link href="/about/termsofuse" className="underline">ข้อกำหนดและเงื่อนไข</Link>การซื้อขาย</span></label>
                        {problem && <p role="alert" className="mt-3 text-[13px] text-red-600">{problem}</p>}
                        <Btn className="mt-4 w-full" disabled={processing || todo.length > 0} onClick={submit}>สั่งซื้อ · {baht(total)}</Btn>
                        <p className="mt-2 text-center text-[12px] text-neutral-600">{todo.length ? `${todo.join(' และ ')}เพื่อดำเนินการต่อ` : 'ผู้ขายได้รับเงินเมื่อคุณยืนยันรับสินค้า'}</p>
                    </Card>
                </div>
            </div>
            <Sheet open={sheet} onClose={() => setSheet(false)} title="เพิ่มที่อยู่"><AddressForm onDone={() => setSheet(false)} /></Sheet>
        </StealthTradeLayout>
    );
}
