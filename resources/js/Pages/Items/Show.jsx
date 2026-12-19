import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { ConfidenceBar, Icon, Mono, PrimaryButton, ProofPill, SecondaryButton, thaiDate } from '@/Components/Proof/ui';

function formatPrice(price) {
    return Number(price).toLocaleString('th-TH', { maximumFractionDigits: 2 });
}

function ItemCard({ item }) {
    const cover = item.images?.[0]?.path;
    return (
        <Link
            href={route('items.show', item.id)}
            className="group bg-white rounded-2xl border border-neutral-200 shadow-sm hover:shadow-md hover:border-neutral-300 transition-all overflow-hidden flex flex-col"
        >
            <div className="aspect-square bg-neutral-100 overflow-hidden">
                {cover ? (
                    <img src={`/images/${cover}`} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" />
                ) : (
                    <div className="w-full h-full flex items-center justify-center text-neutral-300">ไม่มีรูป</div>
                )}
            </div>
            <div className="p-3 flex flex-col gap-1">
                <div className="text-sm font-semibold text-neutral-800 truncate">{item.name}</div>
                <div className="text-neutral-900 font-bold">฿{formatPrice(item.price)}</div>
            </div>
        </Link>
    );
}

function ProofCard({ proof }) {
    if (proof.status === 'proofed') {
        return (
            <div className="bg-[#0a0a0a] text-white rounded-3xl p-5">
                <div className="flex items-center justify-between gap-3">
                    <Mono className="text-white/60">PROOF OF STOCK · {thaiDate(proof.proofed_at)}</Mono>
                    <Icon name="verified_user" size={22} fill />
                </div>
                <div className="text-lg font-bold mt-2">Stock Verifier ยืนยันว่ามีของจริง</div>
                <div className="flex items-center gap-3 mt-3">
                    <ConfidenceBar value={proof.confidence} dark className="flex-1" />
                    <span className="font-mono text-sm font-bold">{proof.confidence}%</span>
                </div>
                <div className="text-xs text-white/60 mt-2">ตรวจจากรูปถ่ายสดในแอป มีลายน้ำรหัสทุกรูป</div>
            </div>
        );
    }
    if (proof.status === 'pending') {
        return (
            <div className="bg-[#efefef] rounded-3xl p-5">
                <div className="flex items-center gap-2 text-neutral-900">
                    <Icon name="schedule" size={20} />
                    <span className="font-semibold">อยู่ระหว่างตรวจ proof</span>
                </div>
                <div className="text-xs text-neutral-500 mt-1">ความมั่นใจจะแสดงหลังตรวจเสร็จ</div>
            </div>
        );
    }
    return (
        <div className="rounded-3xl p-5 border-2 border-dashed border-[#d0d0d0] bg-white">
            <div className="font-semibold text-neutral-900">สินค้านี้ยังไม่ได้พิสูจน์</div>
            <div className="flex items-center gap-3 mt-3">
                <ConfidenceBar value={0} className="flex-1" />
                <span className="font-mono text-sm font-bold text-neutral-400">0%</span>
            </div>
            <div className="text-xs text-neutral-500 mt-2">ผู้ขายยังไม่ได้ถ่ายสดยืนยันว่ามีของอยู่จริง</div>
        </div>
    );
}

function ChallengeCard({ challenge, onOpen }) {
    const mine = challenge.mine;
    let action;
    if (mine) {
        action = (
            <PrimaryButton href={route('challenges.show', mine.id)} className="w-full">
                <Icon name={mine.status === 'pending' ? 'hourglass_top' : 'task_alt'} size={20} />
                {mine.status === 'pending' ? 'ดูสถานะชาเลนจ์' : 'ดูผลชาเลนจ์'}
            </PrimaryButton>
        );
    } else if (challenge.can_challenge) {
        action = (
            <PrimaryButton onClick={onOpen} className="w-full">
                <Icon name="casino" size={20} /> ชาเลนจ์ผู้ขาย
            </PrimaryButton>
        );
    } else if (!challenge.logged_in) {
        action = (
            <SecondaryButton href={route('login')} className="w-full">เข้าสู่ระบบเพื่อชาเลนจ์</SecondaryButton>
        );
    } else {
        action = (
            <>
                <PrimaryButton disabled className="w-full">
                    <Icon name="casino" size={20} /> ชาเลนจ์ผู้ขาย
                </PrimaryButton>
                {challenge.reason && <div className="text-xs text-neutral-500 mt-2 text-center">{challenge.reason}</div>}
            </>
        );
    }

    return (
        <div className="bg-white border-[3px] border-[#0a0a0a] rounded-3xl p-5">
            <div className="text-lg font-bold text-neutral-900">ยังมีของอยู่ "ตอนนี้" ไหม?</div>
            <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
                กดชาเลนจ์ ระบบจะสุ่มโจทย์ใหม่ให้ผู้ขายถ่ายรูปสดภายใน {challenge.response_hours} ชั่วโมง ผู้ขายไม่รู้ว่าใครเป็นคนกด
            </p>
            <div className="mt-4">{action}</div>
            <div className="text-xs text-neutral-500 mt-3 flex items-center justify-center gap-1">
                <Icon name="lock" size={14} /> ผลเห็นเฉพาะคุณ · ลบอัตโนมัติหลัง 24 ชม.
            </div>
        </div>
    );
}

/** B2 — bottom sheet ยืนยันชาเลนจ์ */
function ChallengeSheet({ item, challenge, onClose }) {
    const { errors } = usePage().props;
    const [sending, setSending] = useState(false);

    const send = () => {
        setSending(true);
        router.post(route('challenges.store', item.id), {}, { preserveScroll: true, onFinish: () => setSending(false) });
    };

    const points = [
        { icon: 'casino', title: 'ระบบสุ่มโจทย์ใหม่', desc: 'รหัสลายน้ำ + มุมที่ต้องถ่าย ไม่ซ้ำครั้งก่อน' },
        { icon: 'timer', title: `ผู้ขายมีเวลา ${challenge.response_hours} ชั่วโมง`, desc: 'ถ่ายสดในแอปบนมือถือเท่านั้น' },
        { icon: 'lock', title: 'ผลแจ้งเฉพาะคุณคนเดียว', desc: 'คนอื่นไม่เห็น · ลบหลัง 24 ชม.' },
    ];

    return (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
            <div className="absolute inset-0 bg-black/50" onClick={onClose} />
            <div className="relative w-full sm:max-w-[480px] bg-white rounded-t-3xl sm:rounded-3xl p-6 pb-[max(env(safe-area-inset-bottom),24px)] max-h-[92dvh] overflow-y-auto">
                <div className="w-10 h-1 rounded-full bg-[#e2e2e2] mx-auto mb-5 sm:hidden" />
                <div className="w-14 h-14 rounded-full bg-[#0a0a0a] text-white flex items-center justify-center">
                    <Icon name="casino" size={28} />
                </div>
                <Mono className="text-neutral-500 mt-4">CHALLENGE</Mono>
                <div className="text-[22px] font-bold text-neutral-900 leading-tight mt-1">ส่งชาเลนจ์ให้ผู้ขาย</div>

                <div className="mt-5 space-y-4">
                    {points.map((p) => (
                        <div key={p.title} className="flex gap-3">
                            <span className="w-9 h-9 rounded-full bg-[#f2f2f2] flex items-center justify-center shrink-0">
                                <Icon name={p.icon} size={18} />
                            </span>
                            <div>
                                <div className="text-sm font-semibold text-neutral-900">{p.title}</div>
                                <div className="text-xs text-neutral-500 mt-0.5">{p.desc}</div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="bg-[#efefef] rounded-2xl px-4 py-3.5 text-sm text-neutral-600 mt-5 flex gap-3">
                    <Icon name="visibility_off" size={20} className="text-neutral-900 shrink-0" />
                    <span>ผู้ขายเห็นคุณเป็น "ผู้ซื้อนิรนาม" · คุณจะได้ดูรูปที่ผู้ขายถ่ายตอบ (ลบ GPS แล้ว) แต่ไม่เห็นข้อมูลส่วนตัวของผู้ขาย</span>
                </div>

                <div className="flex items-center justify-between text-sm mt-4">
                    <span className="text-neutral-600">สิทธิ์ชาเลนจ์สินค้านี้วันนี้</span>
                    <span className="font-semibold text-neutral-900">เหลือ {challenge.remaining_today} ครั้ง</span>
                </div>

                {errors?.challenge && <div className="text-sm text-neutral-900 mt-3 flex gap-1.5"><Icon name="error" size={18} />{errors.challenge}</div>}

                <div className="grid grid-cols-[1fr_2fr] gap-3 mt-5">
                    <SecondaryButton onClick={onClose}>ยกเลิก</SecondaryButton>
                    <PrimaryButton onClick={send} disabled={sending || challenge.remaining_today < 1}>
                        {sending ? 'กำลังส่ง...' : 'ส่งชาเลนจ์'}
                    </PrimaryButton>
                </div>
            </div>
        </div>
    );
}

function ReportSheet({ item, report, onClose }) {
    const { data, setData, post, processing, errors } = useForm({ reason_code: '', note: '' });

    const submit = (e) => {
        e.preventDefault();
        post(route('items.report', item.id), { preserveScroll: true, onSuccess: onClose });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
            <div className="absolute inset-0 bg-black/50" onClick={onClose} />
            <form
                onSubmit={submit}
                className="relative w-full sm:max-w-[480px] bg-white rounded-t-3xl sm:rounded-3xl p-6 pb-[max(env(safe-area-inset-bottom),24px)] max-h-[92dvh] overflow-y-auto"
            >
                <div className="w-10 h-1 rounded-full bg-[#e2e2e2] mx-auto mb-5 sm:hidden" />
                <Mono className="text-neutral-500">REPORT</Mono>
                <div className="text-[22px] font-bold text-neutral-900 leading-tight mt-1">รายงานร้านนี้</div>
                <p className="text-sm text-neutral-500 mt-1">
                    Supervisor จะตรวจสอบก่อนลงโทษร้าน · ร้านจะไม่รู้ว่าใครรายงาน
                </p>

                <div className="mt-4 space-y-2">
                    {Object.entries(report.reasons).map(([code, label]) => (
                        <label
                            key={code}
                            className={`flex items-center gap-3 rounded-2xl border px-4 py-3 cursor-pointer text-sm ${
                                data.reason_code === code ? 'border-[#0a0a0a] bg-[#f6f6f6]' : 'border-[#e2e2e2]'
                            }`}
                        >
                            <input
                                type="radio"
                                name="reason_code"
                                value={code}
                                checked={data.reason_code === code}
                                onChange={() => setData('reason_code', code)}
                                className="text-neutral-900 focus:ring-neutral-900"
                            />
                            <span className="text-neutral-900">{label}</span>
                        </label>
                    ))}
                </div>
                {errors.reason_code && <div className="text-sm text-red-600 mt-2">{errors.reason_code}</div>}

                <textarea
                    value={data.note}
                    onChange={(e) => setData('note', e.target.value)}
                    maxLength={500}
                    rows={3}
                    placeholder={data.reason_code === 'F5' ? 'อธิบายสิ่งที่พบ (จำเป็น)' : 'รายละเอียดเพิ่มเติม (ไม่บังคับ)'}
                    className="mt-3 w-full rounded-2xl border-[#e2e2e2] text-sm focus:border-neutral-900 focus:ring-neutral-900"
                />
                {errors.note && <div className="text-sm text-red-600 mt-1">{errors.note}</div>}
                {errors.report && <div className="text-sm text-red-600 mt-2">{errors.report}</div>}

                <div className="grid grid-cols-[1fr_2fr] gap-3 mt-5">
                    <SecondaryButton type="button" onClick={onClose}>ยกเลิก</SecondaryButton>
                    <PrimaryButton type="submit" disabled={processing || !data.reason_code}>
                        {processing ? 'กำลังส่ง...' : 'ส่งรายงาน'}
                    </PrimaryButton>
                </div>
            </form>
        </div>
    );
}

export default function Show({ item, canManage, related, challenge, report }) {
    const { flash } = usePage().props;
    const [idx, setIdx] = useState(0);
    const [sheet, setSheet] = useState(false);
    const [reportOpen, setReportOpen] = useState(false);
    const images = item.images ?? [];
    const active = images[idx] ?? images[0];
    const proof = item.proof ?? { status: 'unproven', confidence: 0 };

    return (
        <StealthTradeLayout>
            <Head title={item.name} />

            <div className="mx-auto w-full max-w-5xl px-4 py-6">
                <div className="grid md:grid-cols-2 gap-6 md:gap-8">
                    {/* Gallery */}
                    <div className="md:sticky md:top-24 md:self-start">
                        <div className="relative aspect-square bg-[#efefef] rounded-3xl overflow-hidden border border-[#e2e2e2]">
                            {active ? (
                                <img src={`/images/${active.path}`} alt={item.name} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-neutral-300">ไม่มีรูป</div>
                            )}
                            <ProofPill status={proof.status} confidence={proof.confidence} className="absolute left-3 top-3 shadow-sm" />
                        </div>
                        {images.length > 1 && (
                            <div className="mt-3 flex gap-2 overflow-x-auto">
                                {images.map((img, i) => (
                                    <button
                                        key={img.id ?? i}
                                        type="button"
                                        onClick={() => setIdx(i)}
                                        className={`w-16 h-16 shrink-0 rounded-xl overflow-hidden border-2 ${i === idx ? 'border-[#0a0a0a]' : 'border-transparent'}`}
                                    >
                                        <img src={`/images/${img.path}`} alt="" className="w-full h-full object-cover" />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Info */}
                    <div className="space-y-4">
                        <div>
                            <div className="text-xs text-neutral-500 font-semibold uppercase tracking-wide">{item.item_type}</div>
                            <h1 className="text-2xl font-bold text-neutral-900 mt-1">{item.name}</h1>
                            <div className="text-3xl font-bold text-neutral-900 mt-2">฿{formatPrice(item.price)}</div>
                        </div>

                        <div className="flex items-center flex-wrap gap-2 text-sm text-neutral-500">
                            <span>ขายโดย</span>
                            <Link href={route('sellers.show', item.seller_id)} className="font-semibold text-neutral-900 underline underline-offset-2 hover:opacity-80">
                                {item.seller_name}
                            </Link>
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#e2e2e2] bg-white px-2 py-0.5 text-[11px] font-medium text-neutral-600">
                                <Icon name="visibility_off" size={13} /> นามแฝง · ไม่เปิดเผยตัวตน
                            </span>
                        </div>

                        <ProofCard proof={proof} />

                        {!canManage && <ChallengeCard challenge={challenge} onOpen={() => setSheet(true)} />}

                        {/* ตำหนิ */}
                        <div className="bg-white border border-[#e2e2e2] rounded-3xl p-5">
                            <div className="text-sm font-bold text-neutral-900">ตำหนิที่ผู้ขายแจ้ง</div>
                            {item.no_defects ? (
                                <div className="text-sm text-neutral-600 mt-2 flex items-center gap-1.5">
                                    <Icon name="check" size={16} /> ผู้ขายแจ้งว่าไม่มีตำหนิ
                                </div>
                            ) : item.defects?.length ? (
                                <ul className="mt-2 space-y-2">
                                    {item.defects.map((d, i) => (
                                        <li key={i} className="flex gap-2 text-sm">
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#0a0a0a] mt-2 shrink-0" />
                                            <span className="text-neutral-800">
                                                {d.description}
                                                {d.position && <span className="text-neutral-500"> · {d.position}</span>}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <div className="text-sm text-neutral-500 mt-2">ไม่มีข้อมูล</div>
                            )}
                        </div>

                        {item.description && (
                            <div>
                                <h2 className="text-sm font-bold text-neutral-900 mb-1">รายละเอียด</h2>
                                <p className="text-sm text-neutral-600 whitespace-pre-line">{item.description}</p>
                            </div>
                        )}

                        {canManage ? (
                            <div className="flex flex-wrap gap-2 pt-1">
                                {item.proof?.can_start && (
                                    <PrimaryButton href={route('items.proof.intro', item.id)}>
                                        <Icon name="verified_user" size={18} /> พิสูจน์สินค้า
                                    </PrimaryButton>
                                )}
                                <Link
                                    href={route('items.edit', item.id)}
                                    className="h-[52px] px-5 inline-flex items-center bg-white border border-[#d6d6d6] hover:border-neutral-500 text-sm font-semibold rounded-full transition-colors text-neutral-800"
                                >
                                    แก้ไข
                                </Link>
                                <DeleteButton itemId={item.id} />
                            </div>
                        ) : (
                            item.status === 'available' && (
                                <PrimaryButton href={route('orders.checkout', item.id)} className="w-full">
                                    ซื้อเลย
                                </PrimaryButton>
                            )
                        )}

                        <div className="bg-[#efefef] rounded-2xl p-4 space-y-3">
                            <div className="flex items-start gap-3">
                                <Icon name="account_balance_wallet" size={20} className="text-neutral-900 shrink-0" />
                                <div>
                                    <div className="text-sm font-semibold text-neutral-900">เงินพักไว้ในระบบ</div>
                                    <div className="text-xs text-neutral-500 mt-0.5">ชำระด้วย Point ในแพลตฟอร์ม</div>
                                </div>
                            </div>
                            <div className="flex items-start gap-3">
                                <Icon name="local_shipping" size={20} className="text-neutral-900 shrink-0" />
                                <div>
                                    <div className="text-sm font-semibold text-neutral-900">ส่งผ่านคนกลาง</div>
                                    <div className="text-xs text-neutral-500 mt-0.5">ผู้ขายไม่เห็นชื่อและที่อยู่ของคุณ</div>
                                </div>
                            </div>
                        </div>

                        {flash?.success && !canManage && (
                            <div className="rounded-2xl bg-[#0a0a0a] text-white text-sm px-4 py-3 flex gap-2">
                                <Icon name="check_circle" size={18} /> {flash.success}
                            </div>
                        )}

                        {report?.can_report && (
                            <div className="text-center">
                                {report.already ? (
                                    <span className="text-xs text-neutral-500 inline-flex items-center gap-1">
                                        <Icon name="flag" size={14} /> คุณรายงานร้านนี้แล้ว · รอ Supervisor ตรวจสอบ
                                    </span>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => setReportOpen(true)}
                                        className="text-xs text-neutral-500 underline underline-offset-2 hover:text-neutral-900 inline-flex items-center gap-1"
                                    >
                                        <Icon name="flag" size={14} /> รายงานร้านนี้
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Related */}
                {related && related.length > 0 && (
                    <div className="mt-10">
                        <h2 className="text-lg font-bold text-neutral-900 mb-3">สินค้าอื่นของร้าน</h2>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {related.map((r) => (
                                <ItemCard key={r.id} item={r} />
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {sheet && <ChallengeSheet item={item} challenge={challenge} onClose={() => setSheet(false)} />}
            {reportOpen && report && <ReportSheet item={item} report={report} onClose={() => setReportOpen(false)} />}
        </StealthTradeLayout>
    );
}

function DeleteButton({ itemId }) {
    const { delete: destroy, processing } = useForm();

    const onDelete = () => {
        if (confirm('ต้องการลบสินค้านี้หรือไม่?')) {
            destroy(route('items.destroy', itemId));
        }
    };

    return (
        <button
            type="button"
            onClick={onDelete}
            disabled={processing}
            className="h-[52px] px-5 bg-white border border-[#d6d6d6] hover:border-neutral-900 text-neutral-800 text-sm font-semibold rounded-full transition-colors"
        >
            ลบสินค้า
        </button>
    );
}
