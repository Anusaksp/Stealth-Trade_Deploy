import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { Card, CheckRow, Code, Icon, Mono, PrimaryButton, thaiTime } from '@/Components/Proof/ui';

const REVIEWER_CHECKS = [
    'เป็นของชิ้นเดียวกับรูปตอนลงขาย',
    'เห็นลายน้ำรหัสชัดทุกรูป',
    'สภาพตรงกับรายละเอียดที่แจ้ง',
    'ไม่ใช่การถ่ายจากหน้าจอหรือรูปพิมพ์',
];

const DECISIONS = [
    { key: 'approve', label: 'อนุมัติ', desc: 'ได้ป้าย + เก็บชุดนี้เป็นรูปต้นแบบ', icon: 'verified_user' },
    { key: 'needs_more', label: 'ขอถ่ายเพิ่ม', desc: 'ผู้ขายถ่ายสดใหม่ รหัสใหม่', icon: 'add_a_photo' },
    { key: 'reject', label: 'ไม่อนุมัติ', desc: 'ต้องใส่เหตุผล', icon: 'block' },
];

function Toggle({ checked, onChange, children }) {
    return (
        <label className="flex items-start gap-2.5 text-sm text-neutral-800 cursor-pointer select-none">
            <input
                type="checkbox"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                className="mt-0.5 w-5 h-5 rounded-md border-neutral-400 text-neutral-900 focus:ring-neutral-900"
            />
            <span>{children}</span>
        </label>
    );
}

export default function Show({ request, item, sellerCode, angles, listingPhotos, proofPhotos, watermark }) {
    const [tab, setTab] = useState(angles[0].key);
    const [defectChecks, setDefectChecks] = useState({});
    const [reviewChecks, setReviewChecks] = useState({});
    const reviewable = request.status === 'submitted';

    const { data, setData, post, processing, errors, transform } = useForm({ decision: '', confidence: 0, note: '' });

    const submit = (e) => {
        e.preventDefault();
        transform((d) => ({ ...d, confidence: d.decision === 'approve' && d.confidence ? d.confidence : null }));
        post(route('admin.proofs.decide', request.id), {
            // ถ้าไม่ผ่าน อย่าเด้งขึ้นบนสุด — บนมือถือจะดูเหมือนกดแล้วไม่เกิดอะไร
            preserveScroll: true,
        });
    };

    // บอกตรงปุ่มเลยว่ายังขาดอะไร
    const missing = !data.decision
        ? 'เลือกผลการตรวจก่อน'
        : data.decision === 'approve' && !data.confidence
          ? 'เลือกระดับความมั่นใจก่อนอนุมัติ'
          : data.decision !== 'approve' && !data.note.trim()
            ? 'ใส่หมายเหตุถึงผู้ขายก่อน'
            : null;

    const current = angles.find((a) => a.key === tab);
    const listing = listingPhotos[tab];
    const live = proofPhotos[tab];

    return (
        <StealthTradeLayout>
            <Head title={`ตรวจ #${request.label}`} />
            <div className="mx-auto w-full max-w-4xl px-4 py-6 space-y-4 text-neutral-900">
                <Link href={route('admin.proofs.index')} className="text-sm text-neutral-500 hover:text-neutral-900 inline-flex items-center gap-1">
                    <Icon name="arrow_back" size={18} /> คิวตรวจ
                </Link>

                <div>
                    <Mono className="text-neutral-500">REQUEST #{request.label} · ตรวจครั้งแรก</Mono>
                    <h1 className="text-[24px] font-bold text-neutral-900 mt-1 leading-tight">{item.name}</h1>
                    <div className="flex flex-wrap gap-2 mt-2">
                        <span className="rounded-full bg-[#0a0a0a] text-white px-3 py-1 text-xs font-semibold">ผู้ขาย {sellerCode}</span>
                        <span className="rounded-full bg-[#ececec] text-neutral-700 px-3 py-1 text-xs font-semibold inline-flex items-center gap-1">
                            <Icon name="visibility_off" size={14} /> ซ่อนข้อมูลส่วนตัวแล้ว
                        </span>
                    </div>
                </div>

                <div className="grid lg:grid-cols-[1fr_340px] gap-4">
                    <div className="space-y-4">
                        {/* เทียบ ลงขาย ↔ ถ่ายสด */}
                        <Card className="p-4">
                            <div className="flex gap-1.5 bg-[#f2f2f2] rounded-full p-1">
                                {angles.map((a) => (
                                    <button
                                        key={a.key}
                                        type="button"
                                        onClick={() => setTab(a.key)}
                                        className={`flex-1 h-9 rounded-full text-sm font-semibold ${tab === a.key ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-500'}`}
                                    >
                                        {a.short}
                                    </button>
                                ))}
                            </div>
                            <div className="grid grid-cols-2 gap-3 mt-3">
                                {[
                                    { t: 'ลงขาย', src: listing ? `/images/${listing}` : null },
                                    { t: 'ถ่ายสด', src: live?.url, meta: live ? `${live.code} · ${thaiTime(live.captured_at)}` : null },
                                ].map((x) => (
                                    <div key={x.t}>
                                        <div className="text-xs font-semibold text-neutral-500 mb-1.5">{x.t} · {current.label}</div>
                                        <div className="aspect-square rounded-2xl overflow-hidden bg-[#efefef] border border-[#e2e2e2]">
                                            {x.src ? (
                                                <a href={x.src} target="_blank" rel="noreferrer">
                                                    <img src={x.src} alt={x.t} className="w-full h-full object-cover" />
                                                </a>
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-xs text-neutral-400">ไม่มีรูป</div>
                                            )}
                                        </div>
                                        {x.meta && <div className="font-mono text-[11px] text-neutral-500 mt-1">{x.meta}</div>}
                                    </div>
                                ))}
                            </div>
                        </Card>

                        <div className="bg-[#0a0a0a] text-white rounded-3xl p-5">
                            <Mono className="text-white/60">WATERMARK CHECK · อัตโนมัติ</Mono>
                            <Code className="text-[22px] block mt-2">{request.code}</Code>
                            <div className="mt-3 space-y-2">
                                <CheckRow dark ok={watermark.matched === watermark.total}>ลายน้ำครบ {watermark.matched}/{watermark.total}</CheckRow>
                                <CheckRow dark ok={watermark.in_window}>ถ่ายภายในอายุรหัส 15 นาที</CheckRow>
                            </div>
                            <div className="text-xs text-white/60 mt-3">
                                ออกรหัส {thaiTime(request.code_issued_at)} · ถ่าย {thaiTime(request.first_captured_at)} · ถ่ายในแอป · ไม่มี GPS
                            </div>
                        </div>

                        <Card className="p-5">
                            <div className="text-sm font-bold text-neutral-900">ตำหนิที่ผู้ขายแจ้ง</div>
                            <div className="mt-3 space-y-2.5">
                                {item.no_defects ? (
                                    <Toggle checked={!!defectChecks.none} onChange={(v) => setDefectChecks({ ...defectChecks, none: v })}>
                                        ผู้ขายแจ้งว่าไม่มีตำหนิ — ไม่พบตำหนิในรูปถ่ายสด
                                    </Toggle>
                                ) : (
                                    item.defects.map((d, i) => (
                                        <Toggle key={i} checked={!!defectChecks[i]} onChange={(v) => setDefectChecks({ ...defectChecks, [i]: v })}>
                                            {d.description}
                                            {d.position && <span className="text-neutral-500"> · {d.position}</span>}
                                        </Toggle>
                                    ))
                                )}
                            </div>
                            {item.description && <p className="text-xs text-neutral-500 mt-3 whitespace-pre-line">{item.description}</p>}
                        </Card>
                    </div>

                    {/* ผล */}
                    <form onSubmit={submit} className="space-y-4">
                        <Card className="p-5">
                            <div className="text-sm font-bold text-neutral-900">เช็กลิสต์ผู้ตรวจ</div>
                            <div className="mt-3 space-y-2.5">
                                {REVIEWER_CHECKS.map((c) => (
                                    <Toggle key={c} checked={!!reviewChecks[c]} onChange={(v) => setReviewChecks({ ...reviewChecks, [c]: v })}>
                                        {c}
                                    </Toggle>
                                ))}
                            </div>
                        </Card>

                        {reviewable ? (
                            <Card className="p-5 space-y-4">
                                <div className="space-y-2">
                                    {DECISIONS.map((d) => (
                                        <button
                                            key={d.key}
                                            type="button"
                                            onClick={() => setData('decision', d.key)}
                                            className={`w-full text-left rounded-2xl border px-4 py-3 flex items-center gap-3 transition-colors ${
                                                data.decision === d.key
                                                    ? 'border-[#0a0a0a] bg-[#0a0a0a] text-white'
                                                    : 'border-[#e2e2e2] bg-white text-neutral-900 hover:border-neutral-500'
                                            }`}
                                        >
                                            <Icon name={d.icon} size={20} />
                                            <div>
                                                <div className="text-sm font-semibold">{d.label}</div>
                                                <div className={`text-xs ${data.decision === d.key ? 'text-white/70' : 'text-neutral-500'}`}>{d.desc}</div>
                                            </div>
                                        </button>
                                    ))}
                                    {errors.decision && <p className="text-xs text-neutral-900">{errors.decision}</p>}
                                </div>

                                {data.decision === 'approve' && (
                                <div className="si-fade">
                                    <div className="flex items-baseline justify-between">
                                        <div className="text-sm font-bold text-neutral-900">ระดับความมั่นใจ</div>
                                        <span className="font-mono text-sm font-bold">{data.confidence * 20}%</span>
                                    </div>
                                    <div className="flex gap-1.5 mt-2">
                                        {[1, 2, 3, 4, 5].map((n) => (
                                            <button
                                                key={n}
                                                type="button"
                                                onClick={() => setData('confidence', n)}
                                                className={`flex-1 h-11 rounded-xl text-xs font-semibold ${
                                                    n <= data.confidence ? 'bg-[#0a0a0a] text-white' : 'bg-[#e2e2e2] text-neutral-600 hover:bg-[#d0d0d0]'
                                                }`}
                                                aria-label={`${n * 20}%`}
                                            >
                                                {n * 20}%
                                            </button>
                                        ))}
                                    </div>
                                    {errors.confidence && <p className="text-xs text-neutral-900 mt-1">{errors.confidence}</p>}
                                </div>
                                )}

                                <div>
                                    <label className="text-sm font-bold text-neutral-900">
                                        หมายเหตุถึงผู้ขาย{data.decision && data.decision !== 'approve' ? ' *' : ''}
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={data.note}
                                        onChange={(e) => setData('note', e.target.value)}
                                        className="mt-1.5 w-full rounded-2xl border border-[#e2e2e2] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900"
                                        placeholder={data.decision === 'reject' ? 'เหตุผลที่ไม่อนุมัติ' : 'เช่น ขอรูปด้านหลังที่เห็น serial ชัดขึ้น'}
                                    />
                                    {errors.note && <p className="text-xs text-neutral-900 mt-1">{errors.note}</p>}
                                </div>

                                <div>
                                    <PrimaryButton type="submit" disabled={processing || !!missing} className="w-full">
                                        {processing ? 'กำลังบันทึก...' : 'บันทึกผล'}
                                    </PrimaryButton>
                                    {missing && !processing && (
                                        <p className="text-xs text-neutral-500 text-center mt-2 flex items-center justify-center gap-1">
                                            <Icon name="info" size={14} />
                                            {missing}
                                        </p>
                                    )}
                                </div>
                            </Card>
                        ) : (
                            <Card className="p-5 text-sm text-neutral-600">
                                ตรวจแล้ว · {request.status}
                                {request.confidence ? ` · ${request.confidence}%` : ''}
                                {request.admin_note && <div className="mt-2 whitespace-pre-line">{request.admin_note}</div>}
                            </Card>
                        )}

                        <p className="text-xs text-neutral-500 text-center">
                            แอดมินตรวจสินค้าละ 1 ครั้ง · ชาเลนจ์หลังจากนี้ระบบตรวจเองโดยเทียบกับรูปต้นแบบชุดนี้
                        </p>
                    </form>
                </div>
            </div>
        </StealthTradeLayout>
    );
}
