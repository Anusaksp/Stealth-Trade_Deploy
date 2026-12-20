import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { Card, CheckRow, Code, Icon, Mono, PrimaryButton, thaiDate, thaiTime } from '@/Components/Proof/ui';

const REVIEWER_CHECKS = [
    'เป็นของชิ้นเดียวกับรูปตอนลงขาย',
    'เห็นลายน้ำรหัสชัดทุกรูป',
    'สภาพตรงกับรายละเอียดที่แจ้ง',
    'ไม่ใช่การถ่ายจากหน้าจอหรือรูปพิมพ์',
];

const DECISIONS = [
    { key: 'approve', label: 'ผ่าน', desc: 'ได้ป้าย + เก็บชุดนี้เป็นรูปต้นแบบ', icon: 'verified_user' },
    { key: 'return', label: 'ตีกลับ', desc: 'ส่งไม่ครบ/ไม่ชัด ถ่ายใหม่ได้ ไม่นับโทษ', icon: 'undo' },
    { key: 'flag', label: 'Flag', desc: 'สงสัยว่าตั้งใจโกง ส่ง Supervisor', icon: 'flag' },
];

const FACTOR_LABELS = {
    photos: { label: 'จำนวนรูป', max: 25 },
    watermark: { label: 'ลายน้ำรหัสตรง', max: 20 },
    quality: { label: 'ความคมชัดและแสง', max: 20 },
    match: { label: 'ตรงกับประกาศ', max: 25 },
    history: { label: 'ประวัติร้าน', max: 10 },
};

const MATCH = [
    { key: 'match', label: 'ตรง' },
    { key: 'unsure', label: 'ไม่แน่ใจ' },
    { key: 'mismatch', label: 'ไม่ตรง' },
];

const REVIEW_REASON = {
    low_score: 'ส่งมาเพราะคะแนนระบบต่ำ',
    watermark: 'ส่งมาเพราะมีรูปที่รหัสลายน้ำไม่ตรง',
    new_seller: 'ส่งมาเพราะเป็น proof แรก ๆ ของร้าน',
    random_sample: 'ส่งมาเพราะถูกสุ่มตรวจ',
};

const DECIDED = {
    approved: 'ผ่าน',
    returned: 'ตีกลับ',
    flagged: 'Flag',
    needs_more: 'ขอถ่ายเพิ่ม (ระบบเดิม)',
    rejected: 'ไม่อนุมัติ (ระบบเดิม)',
};

function ScoreCard({ assessment, matchOverride, cap }) {
    const factors = { ...assessment.factors };
    if (matchOverride !== undefined) factors.match = matchOverride;
    const total = Math.min(cap, Object.values(factors).reduce((a, b) => a + b, 0));
    const inputs = assessment.inputs || {};
    const detail = {
        photos: `${inputs.photo_count ?? 0} รูป`,
        watermark: `${Math.round((inputs.watermark_ratio ?? 0) * 100)}% ของรูป`,
        quality: `เฉลี่ย ${(inputs.quality_avg ?? 0).toFixed(2)}`,
        match: matchOverride !== undefined ? 'ตามที่คุณเลือก' : 'ระบบยังเทียบรูปไม่ได้ → ไม่แน่ใจ',
        history: inputs.history_rate === null || inputs.history_rate === undefined ? 'ร้านใหม่' : `ผ่าน ${Math.round(inputs.history_rate * 100)}% ใน 1 ปี`,
    };

    return (
        <Card className="p-5">
            <div className="flex items-baseline justify-between">
                <div className="text-sm font-bold text-neutral-900">ความมั่นใจที่ระบบคำนวณ</div>
                <span className="font-mono text-xl font-bold">{total}%</span>
            </div>
            <div className="mt-3 space-y-2">
                {Object.entries(FACTOR_LABELS).map(([k, f]) => (
                    <div key={k}>
                        <div className="flex justify-between text-xs">
                            <span className="text-neutral-700">{f.label} <span className="text-neutral-400">· {detail[k]}</span></span>
                            <span className="font-mono font-semibold">{factors[k] ?? 0}/{f.max}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#ececec] mt-1 overflow-hidden">
                            <div className="h-full bg-[#0a0a0a]" style={{ width: `${((factors[k] ?? 0) / f.max) * 100}%` }} />
                        </div>
                    </div>
                ))}
            </div>
            <p className="text-[11px] text-neutral-500 mt-3">รวม 5 ปัจจัยเต็ม 100 ตัดที่ {cap}% · ทุกการตัดสินบันทึกลง log แก้ไม่ได้</p>
        </Card>
    );
}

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

export default function Show({ request, assessment, item, sellerCode, angles, listingPhotos, proofPhotos, photoQuality, watermark, options }) {
    const [tab, setTab] = useState(angles[0].key);
    const [defectChecks, setDefectChecks] = useState({});
    const [reviewChecks, setReviewChecks] = useState({});
    const reviewable = request.status === 'submitted';

    const { data, setData, post, processing, errors, transform } = useForm({
        decision: '',
        listing_match: '',
        score: '',
        override_reason: '',
        reason_code: '',
        note: '',
    });

    const matchPoints = data.listing_match ? options.match_points[data.listing_match] : undefined;
    const suggested = Math.min(
        options.cap,
        Object.entries(assessment.factors).reduce((sum, [k, v]) => sum + (k === 'match' && matchPoints !== undefined ? matchPoints : v), 0),
    );
    const finalScore = data.score === '' ? suggested : Number(data.score);
    const overridden = data.decision === 'approve' && data.score !== '' && finalScore !== suggested;
    const bigOverride = overridden && Math.abs(finalScore - suggested) > options.note_threshold;

    const submit = (e) => {
        e.preventDefault();
        transform((d) => ({
            decision: d.decision,
            listing_match: d.listing_match || null,
            score: d.decision === 'approve' && d.score !== '' ? Number(d.score) : null,
            override_reason: d.decision === 'approve' && overridden ? d.override_reason || null : null,
            reason_code: d.decision !== 'approve' ? d.reason_code || null : null,
            note: d.note,
        }));
        post(route('verifier.proofs.decide', request.id), { preserveScroll: true });
    };

    // บอกตรงปุ่มเลยว่ายังขาดอะไร
    const missing = !data.decision
        ? 'เลือกผลการตรวจก่อน'
        : data.decision === 'approve' && !data.listing_match
          ? 'เลือกว่าของในรูปตรงกับประกาศไหม'
          : data.decision === 'approve' && data.listing_match === 'mismatch'
            ? 'ของไม่ตรงประกาศ ให้ตีกลับด้วย R4 แทน'
            : data.decision === 'approve' && overridden && !data.override_reason
              ? 'ปรับคะแนนแล้ว ต้องเลือกเหตุผล'
              : data.decision === 'approve' && bigOverride && !data.note.trim()
                ? `ปรับคะแนนต่างเกิน ${options.note_threshold} ต้องพิมพ์หมายเหตุ`
                : data.decision !== 'approve' && !data.reason_code
                  ? 'เลือกเหตุผลก่อน'
                  : data.reason_code === 'F5' && !data.note.trim()
                    ? 'Flag แบบ "อื่น ๆ" ต้องพิมพ์เหตุผล'
                    : null;

    const reasonOptions = data.decision === 'flag' ? options.flag_reasons : options.return_reasons;

    const current = angles.find((a) => a.key === tab);
    const listing = listingPhotos[tab];
    const live = proofPhotos[tab];

    return (
        <StealthTradeLayout>
            <Head title={`ตรวจ #${request.label}`} />
            <div className="mx-auto w-full max-w-4xl px-4 py-6 space-y-4 text-neutral-900">
                <Link href={route('verifier.proofs.index')} className="text-sm text-neutral-500 hover:text-neutral-900 inline-flex items-center gap-1">
                    <Icon name="arrow_back" size={18} /> คิวตรวจ
                </Link>

                <div>
                    <Mono className="text-neutral-500">REQUEST #{request.label} · STOCK VERIFIER</Mono>
                    <h1 className="text-[24px] font-bold text-neutral-900 mt-1 leading-tight">{item.name}</h1>
                    <div className="flex flex-wrap gap-2 mt-2">
                        <span className="rounded-full bg-[#0a0a0a] text-white px-3 py-1 text-xs font-semibold">ร้าน {sellerCode}</span>
                        {request.review_reason && (
                            <span className="rounded-full bg-[#ececec] text-neutral-700 px-3 py-1 text-xs font-semibold">{REVIEW_REASON[request.review_reason]}</span>
                        )}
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
                                    {
                                        t: 'ถ่ายสด',
                                        src: live?.url,
                                        meta: live
                                            ? `${live.code} · ${thaiTime(live.captured_at)}${photoQuality[tab] !== null && photoQuality[tab] !== undefined ? ` · คุณภาพ ${Number(photoQuality[tab]).toFixed(2)}` : ''}`
                                            : null,
                                    },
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
                        <ScoreCard
                            assessment={assessment}
                            matchOverride={reviewable ? matchPoints : undefined}
                            cap={options.cap}
                        />

                        <Card className="p-5">
                            <div className="text-sm font-bold text-neutral-900">เช็กลิสต์ผู้ตรวจ</div>
                            <div className="mt-3 space-y-2.5">
                                {REVIEWER_CHECKS.map((c) => (
                                    <Toggle key={c} checked={!!reviewChecks[c]} onChange={(v) => setReviewChecks({ ...reviewChecks, [c]: v })}>
                                        {c}
                                    </Toggle>
                                ))}
                            </div>
                            <p className="text-[11px] text-neutral-500 mt-3">ตรวจแค่ว่า "มีของจริง" ไม่ได้ตรวจว่าแท้หรือราคาเหมาะสม</p>
                        </Card>

                        {reviewable ? (
                            <Card className="p-5 space-y-4">
                                <div className="space-y-2">
                                    {DECISIONS.map((d) => (
                                        <button
                                            key={d.key}
                                            type="button"
                                            onClick={() => {
                                                setData((prev) => ({ ...prev, decision: d.key, reason_code: '' }));
                                            }}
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
                                    <div className="si-fade space-y-4">
                                        <div>
                                            <div className="text-sm font-bold text-neutral-900">ของในรูปตรงกับประกาศไหม</div>
                                            <div className="flex gap-1.5 mt-2">
                                                {MATCH.map((m) => (
                                                    <button
                                                        key={m.key}
                                                        type="button"
                                                        onClick={() => setData('listing_match', m.key)}
                                                        className={`flex-1 h-10 rounded-xl text-xs font-semibold ${
                                                            data.listing_match === m.key ? 'bg-[#0a0a0a] text-white' : 'bg-[#e2e2e2] text-neutral-600 hover:bg-[#d0d0d0]'
                                                        }`}
                                                    >
                                                        {m.label} ({options.match_points[m.key]})
                                                    </button>
                                                ))}
                                            </div>
                                            {errors.listing_match && <p className="text-xs text-neutral-900 mt-1">{errors.listing_match}</p>}
                                        </div>

                                        <div>
                                            <div className="flex items-baseline justify-between">
                                                <div className="text-sm font-bold text-neutral-900">คะแนนสุดท้าย</div>
                                                <span className="font-mono text-sm font-bold">{finalScore}%</span>
                                            </div>
                                            <input
                                                type="range"
                                                min={0}
                                                max={options.cap}
                                                value={finalScore}
                                                onChange={(e) => setData('score', e.target.value)}
                                                className="w-full mt-2 accent-neutral-900"
                                            />
                                            <div className="flex justify-between text-[11px] text-neutral-500">
                                                <span>ระบบแนะนำ {suggested}%</span>
                                                {data.score !== '' && (
                                                    <button type="button" className="underline" onClick={() => setData('score', '')}>
                                                        ใช้ค่าที่ระบบแนะนำ
                                                    </button>
                                                )}
                                            </div>
                                            {errors.score && <p className="text-xs text-neutral-900 mt-1">{errors.score}</p>}
                                        </div>

                                        {overridden && (
                                            <div>
                                                <label className="text-sm font-bold text-neutral-900">เหตุผลที่ปรับคะแนน *</label>
                                                <select
                                                    value={data.override_reason}
                                                    onChange={(e) => setData('override_reason', e.target.value)}
                                                    className="mt-1.5 w-full rounded-2xl border border-[#e2e2e2] px-4 py-2.5 text-sm focus:ring-2 focus:ring-neutral-900"
                                                >
                                                    <option value="">เลือกเหตุผล</option>
                                                    {Object.entries(options.override_reasons).map(([k, v]) => (
                                                        <option key={k} value={k}>{v}</option>
                                                    ))}
                                                </select>
                                                {errors.override_reason && <p className="text-xs text-neutral-900 mt-1">{errors.override_reason}</p>}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {(data.decision === 'return' || data.decision === 'flag') && (
                                    <div className="si-fade">
                                        <label className="text-sm font-bold text-neutral-900">
                                            {data.decision === 'flag' ? 'เหตุผลที่ Flag *' : 'เหตุผลที่ตีกลับ *'}
                                        </label>
                                        <select
                                            value={data.reason_code}
                                            onChange={(e) => setData('reason_code', e.target.value)}
                                            className="mt-1.5 w-full rounded-2xl border border-[#e2e2e2] px-4 py-2.5 text-sm focus:ring-2 focus:ring-neutral-900"
                                        >
                                            <option value="">เลือกเหตุผล</option>
                                            {Object.entries(reasonOptions).map(([k, v]) => (
                                                <option key={k} value={k}>{k} {v}</option>
                                            ))}
                                        </select>
                                        {errors.reason_code && <p className="text-xs text-neutral-900 mt-1">{errors.reason_code}</p>}
                                    </div>
                                )}

                                <div>
                                    <label className="text-sm font-bold text-neutral-900">
                                        หมายเหตุ{bigOverride || data.reason_code === 'F5' ? ' *' : ''}
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={data.note}
                                        onChange={(e) => setData('note', e.target.value)}
                                        className="mt-1.5 w-full rounded-2xl border border-[#e2e2e2] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900"
                                        placeholder={data.decision === 'return' ? 'เช่น ขอรูปด้านหลังที่เห็น serial ชัดขึ้น' : 'ไม่บังคับ'}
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
                            <Card className="p-5 text-sm text-neutral-600 space-y-1">
                                <div className="font-semibold text-neutral-900">
                                    {DECIDED[request.status] ?? request.status}
                                    {request.confidence !== null ? ` · ${request.confidence}%` : ''}
                                    {' · '}
                                    {request.decided_by === 'system' ? 'ระบบตัดสิน' : 'คนตรวจ'}
                                </div>
                                {request.reason && <div>เหตุผล: {request.reason}</div>}
                                {request.admin_note && <div className="whitespace-pre-line">{request.admin_note}</div>}
                                <div className="text-xs">{request.released_at ? `แจ้งผู้ขายแล้ว ${thaiDate(request.released_at)}` : 'รอปล่อยผลรอบถัดไป'}</div>
                            </Card>
                        )}

                        <p className="text-xs text-neutral-500 text-center">
                            ผู้ขายเห็นผลในรอบปล่อยผลถัดไป (วันละ 2 รอบ) · ชาเลนจ์หลังจากนี้เทียบกับรูปชุดนี้
                        </p>
                    </form>
                </div>
            </div>
        </StealthTradeLayout>
    );
}
