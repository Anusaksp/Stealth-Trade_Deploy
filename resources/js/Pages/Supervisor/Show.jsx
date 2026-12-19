import { Head, Link, useForm } from '@inertiajs/react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { Card, Icon, Mono, PrimaryButton, thaiDate, thaiTime } from '@/Components/Proof/ui';

const ITEM_STATUS = { available: 'ขายอยู่', reserved: 'จองแล้ว', sold: 'ขายแล้ว', closed: 'ปิดประกาศ', hidden: 'ถูกซ่อน (Flag)' };

function Stat({ label, value, strong = false }) {
    return (
        <div className="flex items-center justify-between text-sm py-1.5">
            <span className="text-neutral-500">{label}</span>
            <span className={strong ? 'font-bold text-neutral-900' : 'text-neutral-900'}>{value}</span>
        </div>
    );
}

export default function Show({ flag, item, proof, history, next }) {
    const { data, setData, post, processing, errors } = useForm({ action: '', note: '' });
    const open = flag.status === 'open';

    const submit = (e) => {
        e.preventDefault();
        post(route('supervisor.flags.decide', flag.id));
    };

    const photos = proof ? Object.entries(proof.proof_photos) : [];

    return (
        <StealthTradeLayout>
            <Head title={`Flag #${flag.label}`} />
            <div className="mx-auto w-full max-w-5xl px-4 py-6 text-neutral-900">
                <Link href={route('supervisor.index')} className="text-sm text-neutral-500 hover:text-neutral-900 inline-flex items-center gap-1">
                    <Icon name="arrow_back" size={18} /> คิว Supervisor
                </Link>

                <Mono className="text-neutral-500 mt-4">FLAG #{flag.label} · {flag.source_label}</Mono>
                <h1 className="text-[26px] font-bold mt-1">{item?.name ?? `ร้าน ${flag.seller_code}`}</h1>
                <div className="flex flex-wrap gap-2 mt-2">
                    <span className="inline-flex items-center rounded-full bg-[#0a0a0a] text-white px-3 py-1 text-xs font-semibold">ร้าน {flag.seller_code}</span>
                    <span className="inline-flex items-center rounded-full bg-[#ececec] px-3 py-1 text-xs font-semibold">{flag.reason}</span>
                    {flag.holds_shop && open && (
                        <span className="inline-flex items-center rounded-full bg-red-50 text-red-700 px-3 py-1 text-xs font-semibold">
                            ระงับร้านอยู่ · ตัดสินก่อน {thaiDate(flag.hold_deadline)} {thaiTime(flag.hold_deadline)}
                        </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#e2e2e2] px-3 py-1 text-xs text-neutral-600">
                        <Icon name="visibility_off" size={14} /> ไม่แสดงอีเมลและตัวตนผู้รายงาน
                    </span>
                </div>

                <div className="grid md:grid-cols-[1fr_340px] gap-5 mt-5">
                    <div className="space-y-4">
                        <Card className="p-5">
                            <div className="text-sm font-bold">เหตุผลที่ถูก Flag</div>
                            <div className="text-sm mt-2">{flag.reason}</div>
                            {flag.note ? (
                                <div className="text-sm text-neutral-600 mt-2 whitespace-pre-line bg-[#f6f6f6] rounded-xl p-3">{flag.note}</div>
                            ) : (
                                <div className="text-xs text-neutral-400 mt-2">ไม่มีหมายเหตุ</div>
                            )}
                            <div className="text-xs text-neutral-500 mt-2">
                                {flag.source_label} · {thaiDate(flag.created_at)} {thaiTime(flag.created_at)}
                            </div>
                        </Card>

                        {item && (
                            <Card className="p-5">
                                <div className="text-sm font-bold">ประกาศ</div>
                                <div className="text-sm mt-1">
                                    {item.type} · ฿{Number(item.price).toLocaleString('th-TH')} · {ITEM_STATUS[item.status] ?? item.status}
                                </div>
                                <div className="grid grid-cols-4 gap-2 mt-3">
                                    {item.images.map((p) => (
                                        <div key={p} className="aspect-square rounded-xl overflow-hidden bg-[#efefef]">
                                            <img src={`/images/${p}`} alt="" className="w-full h-full object-cover" />
                                        </div>
                                    ))}
                                </div>
                                {item.description && <p className="text-sm text-neutral-600 mt-3 whitespace-pre-line">{item.description}</p>}
                            </Card>
                        )}

                        {proof && (
                            <Card className="p-5">
                                <div className="text-sm font-bold">
                                    รูป proof #{proof.label} · ระบบให้ {proof.auto_score ?? '–'}%
                                </div>
                                <div className="grid grid-cols-4 gap-2 mt-3">
                                    {photos.map(([angle, p]) => (
                                        <div key={angle} className="aspect-square rounded-xl overflow-hidden bg-[#efefef]">
                                            <img src={p.url} alt={angle} className="w-full h-full object-cover" />
                                        </div>
                                    ))}
                                </div>
                            </Card>
                        )}
                    </div>

                    <div className="space-y-4">
                        <Card className="p-5">
                            <div className="text-sm font-bold mb-1">ประวัติร้าน {flag.seller_code}</div>
                            <Stat label={`strike ที่นับอยู่ (${next.window_days} วัน)`} value={history.active_strikes} strong />
                            <Stat label="strike ทั้งหมด" value={history.total_strikes} />
                            <Stat label="Flag ที่ยืนยัน / ยกเลิก" value={`${history.flags_confirmed} / ${history.flags_dismissed}`} />
                            <Stat label="proof ผ่าน / ตัดสินแล้ว" value={`${history.proofs_approved} / ${history.proofs_decided}`} />
                            <Stat label="ถูกตีกลับ 7 วันล่าสุด" value={history.returns_recent} />
                            <Stat label="สินค้าที่ขายอยู่" value={history.items_listed} />
                            {history.banned && <div className="text-xs font-semibold text-red-700 mt-2">ร้านนี้ถูกแบนแล้ว</div>}
                        </Card>

                        {open ? (
                            <Card className="p-5">
                                <form onSubmit={submit} className="space-y-3">
                                    <div className="text-sm font-bold">ตัดสิน</div>
                                    {[
                                        { key: 'confirm', icon: 'gavel', label: 'ยืนยัน Flag', desc: `strike ครั้งที่ ${next.number}: ${next.effect}` },
                                        { key: 'dismiss', icon: 'undo', label: 'ยกเลิก Flag', desc: 'ไม่นับโทษ · ถ้ามาจาก proof ผู้ขายถ่ายใหม่ได้' },
                                    ].map((o) => (
                                        <button
                                            key={o.key}
                                            type="button"
                                            onClick={() => setData('action', o.key)}
                                            className={`w-full text-left rounded-2xl border p-3 flex gap-3 ${
                                                data.action === o.key ? 'border-[#0a0a0a] bg-[#f6f6f6]' : 'border-[#e2e2e2] hover:border-neutral-400'
                                            }`}
                                        >
                                            <Icon name={o.icon} size={20} className="shrink-0 mt-0.5" />
                                            <span>
                                                <span className="block text-sm font-semibold">{o.label}</span>
                                                <span className="block text-xs text-neutral-500 mt-0.5">{o.desc}</span>
                                            </span>
                                        </button>
                                    ))}
                                    {errors.action && <div className="text-sm text-red-600">{errors.action}</div>}
                                    <textarea
                                        value={data.note}
                                        onChange={(e) => setData('note', e.target.value)}
                                        rows={3}
                                        maxLength={1000}
                                        placeholder="หมายเหตุ (ไม่บังคับ)"
                                        className="w-full rounded-2xl border-[#e2e2e2] bg-white text-neutral-900 text-sm focus:border-neutral-900 focus:ring-neutral-900"
                                    />
                                    <PrimaryButton type="submit" disabled={processing || !data.action} className="w-full">
                                        {processing ? 'กำลังบันทึก...' : 'บันทึกผล'}
                                    </PrimaryButton>
                                </form>
                            </Card>
                        ) : (
                            <Card className="p-5 text-sm">
                                <div className="font-bold">
                                    {flag.status === 'confirmed' ? `ยืนยันแล้ว · strike ครั้งที่ ${flag.strike?.number ?? ''}` : 'ยกเลิกแล้ว · ไม่นับโทษ'}
                                </div>
                                {flag.strike && <div className="text-neutral-600 mt-1">{flag.strike.effect}</div>}
                                {flag.decision_note && <div className="text-neutral-600 mt-2 whitespace-pre-line">{flag.decision_note}</div>}
                                <div className="text-xs text-neutral-500 mt-2">{thaiDate(flag.decided_at)} {thaiTime(flag.decided_at)}</div>
                            </Card>
                        )}
                    </div>
                </div>
            </div>
        </StealthTradeLayout>
    );
}
