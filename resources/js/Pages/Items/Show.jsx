import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, Clock, Flag, Lock, MessageCircle, Send, ShieldCheck, ShieldQuestion, Store, Truck, Wallet } from 'lucide-react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { Btn, Card, cx, Eyebrow, inputCls, ItemGrid, ProofBadge, Sheet, Tag, Thumb } from '@/Components/ui';
import { angleLabel, baht, day, remaining } from '@/utils/constants';

export const CHALLENGE_STATUS = {
    pending: ['amber', 'รอผู้ขายตอบ'], answered: ['green', 'ตอบแล้ว'], expired: ['red', 'หมดเวลา'], declined: ['red', 'ถูกปฏิเสธ'], cancelled: ['gray', 'ยกเลิกแล้ว'],
};

function ChallengeSheet({ open, onClose, item, quota, presets }) {
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({ kind: 'preset', preset: null, body: '', photo_count: 1 });
    const { left, limit } = quota[data.kind];
    const preset = data.kind === 'preset';
    const ready = preset ? !!data.preset : data.body.trim().length >= 5;
    const submit = () => post(route('challenges.store', item.id), { preserveScroll: true, onSuccess: () => { reset(); onClose(); } });
    const close = () => { clearErrors(); onClose(); };
    const seg = 'flex rounded-full bg-neutral-100 p-1';
    const opt = (on) => cx('flex-1 rounded-full py-2 text-[13px]', on ? 'bg-white font-bold shadow-sm' : 'text-neutral-600');
    return (
        <Sheet open={open} onClose={close} eyebrow="Challenge" title="ต้องการดูอะไรเพิ่มเติม?">
            <p className="mb-4 text-[13px] text-neutral-600">ผู้ขายจะถ่ายรูปสดตอบกลับภายใน 5 ชั่วโมง</p>
            <div className={cx(seg, 'mb-4')}>
                {[['preset', 'เลือกหัวข้อ'], ['custom', 'พิมพ์เอง']].map(([k, t]) => (
                    <button key={k} type="button" aria-pressed={data.kind === k} onClick={() => { clearErrors(); setData('kind', k); }} className={opt(data.kind === k)}>{t} <span className="font-normal opacity-70">เหลือ {quota[k].left}/{quota[k].limit}</span></button>
                ))}
            </div>
            {preset ? (
                <fieldset className="space-y-2">
                    <legend className="mb-1.5 text-[13px] font-semibold">อยากให้ผู้ขายถ่ายอะไร</legend>
                    {Object.entries(presets).map(([k, t]) => (
                        <label key={k} className={cx('flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-[14px]', data.preset === k ? 'border-neutral-950 font-semibold' : 'border-neutral-200 hover:border-neutral-400')}>
                            <input type="radio" name="preset" checked={data.preset === k} onChange={() => setData('preset', k)} className="text-neutral-950 focus:ring-neutral-950" /> {t}
                        </label>
                    ))}
                </fieldset>
            ) : (
                <>
                    <label htmlFor="ch-body" className="mb-1.5 block text-[13px] font-semibold">รายละเอียดคำขอ</label>
                    <textarea id="ch-body" rows={4} maxLength={200} value={data.body} onChange={(e) => setData('body', e.target.value)} placeholder="พิมพ์สิ่งที่อยากให้ผู้ขายถ่ายให้ดู" className={inputCls} />
                    <div className="mt-1 flex justify-between text-[12px] text-neutral-500"><span>ขอข้อมูลส่วนตัว เช่น เบอร์โทรหรือที่อยู่ ไม่ได้</span><span>{data.body.length}/200</span></div>
                </>
            )}
            {(errors.body || errors.preset) && <p role="alert" className="mt-2 text-[13px] text-red-600">{errors.body || errors.preset}</p>}
            <div className="mb-1.5 mt-5 text-[13px] font-semibold">จำนวนรูป</div>
            <div className={seg}>
                {[1, 2, 3].map((n) => <button key={n} type="button" aria-pressed={data.photo_count === n} onClick={() => setData('photo_count', n)} className={opt(data.photo_count === n)}>{n} รูป</button>)}
            </div>
            <div className="mt-4 rounded-xl bg-neutral-100 px-4 py-3 text-[13px]"><b>{preset ? 'เลือกหัวข้อ' : 'พิมพ์เอง'} เหลือ {left} จาก {limit} ครั้ง</b><div className="text-[12px] text-neutral-600">สิทธิ์รีเซ็ตทุกวันเวลา 22:00 น. · ถ้าผู้ขายปฏิเสธโดยไม่มีเหตุร้ายแรง จะได้สิทธิ์คืน</div></div>
            <Btn className="mt-4 w-full" disabled={processing || left < 1 || !ready} onClick={submit}><Send size={16} /> {left < 1 ? 'ใช้สิทธิ์แบบนี้ครบแล้ว' : 'ส่งชาเลนจ์'}</Btn>
        </Sheet>
    );
}

function ReportSheet({ open, onClose, item }) {
    const { data, setData, post, processing, errors, reset } = useForm({ reason: '' });
    return (
        <Sheet open={open} onClose={onClose} title="รายงานปัญหา">
            <textarea rows={4} maxLength={300} aria-label="รายละเอียดปัญหา" value={data.reason} onChange={(e) => setData('reason', e.target.value)} placeholder="เช่น รูปไม่ตรงกับสินค้า สงสัยว่าเป็นของปลอม" className={inputCls} />
            {errors.reason && <p className="mt-1 text-[13px] text-red-600">{errors.reason}</p>}
            <Btn className="mt-4 w-full" disabled={processing || !data.reason.trim()} onClick={() => post(route('items.report', item.id), { preserveScroll: true, onSuccess: () => { reset(); onClose(); } })}>ส่งรายงาน</Btn>
        </Sheet>
    );
}

function ProofPanel({ item, canManage }) {
    if (item.proof_status === 'verified') {
        const filled = Math.round(item.proof_score / 20);
        return (
            <section className="rounded-2xl bg-neutral-950 p-4 text-white sm:p-5">
                <div className="flex justify-between"><Eyebrow className="!text-neutral-400">Proof of Stock · {day(item.proof_verified_at)}</Eyebrow><ShieldCheck size={18} /></div>
                <h2 className="mt-2 text-[16px] font-bold">ยืนยันแล้วว่ามีสินค้าจริง</h2>
                <div className="mt-3 flex items-center gap-3" role="img" aria-label={`ความมั่นใจ ${item.proof_score}%`}>
                    <div className="flex flex-1 gap-1">{[1, 2, 3, 4, 5].map((n) => <span key={n} className={cx('h-1.5 flex-1 rounded-full', n <= filled ? 'bg-white' : 'bg-neutral-700')} />)}</div>
                    <b>{item.proof_score}%</b>
                </div>
                <p className="mt-2 text-[13px] text-neutral-300">ตรวจสอบจากรูปถ่ายสดครบ 4 ด้าน</p>
            </section>
        );
    }
    const pending = item.proof_status === 'pending';
    return (
        <Card className="flex items-start gap-3">
            {pending ? <Clock size={20} className="mt-0.5 shrink-0" /> : <ShieldQuestion size={20} className="mt-0.5 shrink-0" />}
            <div className="flex-1">
                <h2 className="text-[15px] font-bold">{pending ? 'กำลังตรวจสอบหลักฐาน' : 'สินค้านี้ยังไม่ได้พิสูจน์'}</h2>
                <p className="mt-0.5 text-[13px] text-neutral-600">{pending ? 'ผู้ขายส่งรูปถ่ายสดแล้ว กำลังตรวจสอบ อาจใช้เวลาถึง 1-2 วัน' : canManage ? 'ถ่ายรูปสด 4 ด้าน ใช้เวลาประมาณ 5 นาที' : 'ขอดูรูปถ่ายสดจากผู้ขายก่อนตัดสินใจซื้อได้'}</p>
                {canManage && <Btn size="sm" href={route('proofs.show', item.id)} className="mt-3">{pending ? 'ดูสถานะ' : 'พิสูจน์สินค้า'}</Btn>}
            </div>
        </Card>
    );
}

export default function Show({ item, seller, canManage, related, challenge }) {
    const { auth } = usePage().props;
    const [at, setAt] = useState(0);
    const [sheet, setSheet] = useState(null);
    const available = item.status === 'available';

    const shots = [
        ...item.images.map((i, n) => ({ path: i.path, label: i.angle ? angleLabel(i.angle) : `รูป ${n + 1}` })),
        ...item.defects.map((d, n) => d.image_path && { path: d.image_path, label: `ตำหนิ ${n + 1}` }).filter(Boolean),
    ];
    const shot = shots[at] ?? shots[0];
    const move = (d) => setAt((at + d + shots.length) % shots.length);
    const facts = [
        ['สภาพ', item.condition], ['การรับประกัน', item.warranty], ['อุปกรณ์ที่ได้รับ', item.accessories.join(', ')],
        ['ส่งจาก', item.ship_from_province], ['ลงขายเมื่อ', day(item.created_at)],
    ].filter(([, v]) => v);

    const gallery = (
        <div>
            <div className="relative">
                <Thumb path={shot?.path} alt={`${item.name} ${shot?.label ?? ''}`} className="aspect-square rounded-2xl" />
                <ProofBadge item={item} className="absolute left-3 top-3" />
                {shots.length > 1 && (
                    <>
                        <button type="button" aria-label="รูปก่อนหน้า" onClick={() => move(-1)} className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 hover:bg-white"><ChevronLeft size={18} /></button>
                        <button type="button" aria-label="รูปถัดไป" onClick={() => move(1)} className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 hover:bg-white"><ChevronRight size={18} /></button>
                        <span className="absolute bottom-3 right-3 rounded-full bg-black/75 px-2.5 py-1 text-[12px] font-semibold text-white">{at + 1} / {shots.length}</span>
                    </>
                )}
            </div>
            {shots.length > 1 && (
                <div className="mt-2.5 grid grid-cols-5 gap-2">
                    {shots.map((s, i) => (
                        <button key={s.path} type="button" onClick={() => setAt(i)} aria-current={i === at} className="text-center">
                            <Thumb path={s.path} className={cx('aspect-square rounded-xl border-2', i === at ? 'border-neutral-950' : 'border-transparent')} />
                            <span className={cx('mt-1 block text-[11px]', i === at ? 'font-bold' : 'text-neutral-600')}>{s.label}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );

    return (
        <StealthTradeLayout>
            <Head title={item.name} />
            <div className="mx-auto max-w-6xl px-4 py-4 text-neutral-950 lg:py-8">
                <Link href={route('items.index', { item_type_id: item.item_type_id })} className="mb-4 inline-flex items-center gap-1 text-[13px] text-neutral-600 hover:text-neutral-950"><ChevronLeft size={15} /> ตลาด / {item.item_type}</Link>

                <div className="lg:grid lg:grid-cols-[1.1fr_1fr] lg:items-start lg:gap-10">
                    <div className="lg:sticky lg:top-24">{gallery}</div>

                    <div className="mt-5 space-y-3 lg:mt-0">
                        <div className="pb-1">
                            <Eyebrow>{item.item_type}</Eyebrow>
                            <h1 className="mt-1 text-[20px] font-bold leading-snug lg:text-[28px]">{item.name}</h1>
                            <div className="mt-1 text-[26px] font-bold lg:text-[32px]">{baht(item.price)}</div>
                        </div>

                        <Link href={route('sellers.show', seller.id)} className="flex items-center gap-3 rounded-2xl border border-neutral-200/80 bg-white p-3.5 hover:border-neutral-400">
                            {seller.avatar ? <Thumb path={seller.avatar} className="h-10 w-10 rounded-full" /> : <span className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100"><Store size={18} /></span>}
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-[14px] font-semibold">{seller.name}</span>
                                <span className="flex items-center gap-1 text-[12px] text-neutral-600"><Clock size={12} /> {seller.on_time === null ? 'ยังไม่เคยได้รับชาเลนจ์' : `ตอบชาเลนจ์ตรงเวลา ${seller.on_time}%`}</span>
                            </span>
                            <ChevronRight size={18} className="text-neutral-500" />
                        </Link>

                        {canManage ? (
                            <Btn href={route('items.edit', item.id)} className="w-full">แก้ไขสินค้า</Btn>
                        ) : available ? (
                            <Btn href={route('orders.checkout', item.id)} className="w-full">ซื้อเลย</Btn>
                        ) : (
                            <Btn disabled className="w-full">{item.status === 'reserved' ? 'ติดจองแล้ว' : 'ขายแล้ว'}</Btn>
                        )}

                        <div className="space-y-1.5 rounded-xl bg-neutral-200/50 px-4 py-3 text-[12.5px] text-neutral-700">
                            <div className="flex items-center gap-2"><Wallet size={15} className="shrink-0" /> ชำระด้วยพอยท์ ผู้ขายได้รับเงินเมื่อคุณได้รับสินค้า</div>
                            <div className="flex items-center gap-2"><Truck size={15} className="shrink-0" /> จัดส่งผ่านคนกลาง ข้อมูลส่วนตัวของคุณปลอดภัย</div>
                        </div>

                        <ProofPanel item={item} canManage={canManage} />

                        {!canManage && available && (
                            <section className="rounded-2xl border-[1.5px] border-neutral-950 bg-white p-4 sm:p-5">
                                <h2 className="text-[16px] font-bold">อยากดูสินค้าเพิ่มเติม?</h2>
                                <p className="mt-1 text-[13px] leading-relaxed text-neutral-600">ขอให้ผู้ขายถ่ายรูปสดในมุมที่คุณต้องการ ผู้ขายจะตอบกลับภายใน 5 ชั่วโมง</p>
                                {auth.user
                                    ? <Btn className="mt-3 w-full" onClick={() => setSheet('challenge')}><Camera size={17} /> ชาเลนจ์ผู้ขาย</Btn>
                                    : <Btn className="mt-3 w-full" href={route('login')}><Camera size={17} /> เข้าสู่ระบบเพื่อชาเลนจ์</Btn>}
                                <p className="mt-2 flex items-center justify-center gap-1.5 text-[12px] text-neutral-600"><Lock size={12} /> ฟรีวันละ {challenge.quota.preset.limit + challenge.quota.custom.limit} ครั้ง · ผลแสดงเฉพาะคุณ</p>
                            </section>
                        )}

                        {challenge.mine.length > 0 && (
                            <Card>
                                <h2 className="mb-1 text-[15px] font-bold">ชาเลนจ์ของคุณ</h2>
                                <ul className="divide-y divide-neutral-100">
                                    {challenge.mine.map((c) => (
                                        <li key={c.id}>
                                            <Link href={route('challenges.show', c.id)} className="flex items-center gap-3 py-3">
                                                <span className="min-w-0 flex-1"><span className="block truncate text-[14px]">{c.body}</span><span className="text-[12px] text-neutral-600">{c.status === 'pending' ? `เหลือ ${remaining(c.due_at)}` : day(c.created_at)}</span></span>
                                                <Tag tone={CHALLENGE_STATUS[c.status][0]}>{CHALLENGE_STATUS[c.status][1]}</Tag>
                                                <ChevronRight size={16} className="text-neutral-500" />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </Card>
                        )}

                        {item.defects.length > 0 && (
                            <Card>
                                <div className="flex items-center justify-between"><h2 className="text-[16px] font-bold">ตำหนิ</h2><Tag>{item.defects.length} จุด</Tag></div>
                                {item.defects.map((d) => (
                                    <div key={d.id} className="mt-3 flex items-center gap-3">
                                        {d.image_path && <Thumb path={d.image_path} className="h-12 w-12 shrink-0 rounded-lg" />}
                                        <div><div className="text-[14px] font-semibold">{d.description}</div>{d.position && <div className="text-[12px] text-neutral-600">ตำแหน่ง: {d.position}</div>}</div>
                                    </div>
                                ))}
                            </Card>
                        )}

                        <Card>
                            <h2 className="text-[16px] font-bold">รายละเอียดสินค้า</h2>
                            {item.description && <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed">{item.description}</p>}
                            <dl className="mt-2 divide-y divide-neutral-100">
                                {facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-3 text-[13.5px]"><dt className="shrink-0 text-neutral-600">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
                            </dl>
                        </Card>

                        {!canManage && (
                            <div className="flex justify-center gap-6 py-2 text-[13px] text-neutral-600">
                                <Link href={route('chat.start', item.id)} method="post" as="button" className="flex items-center gap-1.5 hover:text-neutral-950"><MessageCircle size={14} /> <span className="underline">แชทกับผู้ขาย</span></Link>
                                <button type="button" onClick={() => (auth.user ? setSheet('report') : (window.location.href = route('login')))} className="flex items-center gap-1.5 hover:text-neutral-950"><Flag size={14} /> <span className="underline">รายงานปัญหา</span></button>
                            </div>
                        )}
                    </div>
                </div>

                {related.length > 0 && (
                    <section className="mt-8 lg:mt-14">
                        <div className="mb-4 flex items-center justify-between"><h2 className="text-[18px] font-bold">สินค้าอื่นจากร้านนี้</h2><Link href={route('sellers.show', seller.id)} className="flex items-center gap-1 text-[13px] font-medium">ดูร้าน <ChevronRight size={15} /></Link></div>
                        <ItemGrid items={related} />
                    </section>
                )}
            </div>
            <ChallengeSheet open={sheet === 'challenge'} onClose={() => setSheet(null)} item={item} quota={challenge.quota} presets={challenge.presets} />
            <ReportSheet open={sheet === 'report'} onClose={() => setSheet(null)} item={item} />
        </StealthTradeLayout>
    );
}
