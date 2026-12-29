import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Bot, Check, ChevronLeft, Clock, Info, SlidersHorizontal, TriangleAlert, X } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import AiProgress from '@/Components/AiProgress';
import { Btn, Card, cx, Eyebrow, inputCls, Lightbox, LivePhoto, Tag, Thumb } from '@/Components/ui';
import { angleLabel, baht, clock, dayTime, sidesText } from '@/utils/constants';

const AI = { approve: ['green', 'ผ่าน'], reject: ['red', 'ไม่ผ่าน'], unsure: ['amber', 'ไม่แน่ใจ'] };
const LABELS = [['yes', 'ตรง'], ['unsure', 'ไม่แน่ใจ'], ['no', 'ไม่ตรง']];

/** คะแนน 5 ปัจจัยที่รวมเป็น % แอดมินปรับรายข้อได้ คะแนนของระบบไม่หาย */
function ScorePanel({ proof, max, passMark, editable }) {
    const system = proof.score_detail.map((r) => r.got);
    const current = proof.admin_score_detail ?? system;
    const [open, setOpen] = useState(false);
    const { data, setData, patch, transform, processing, errors, clearErrors } = useForm({ factors: current, note: proof.admin_score_note ?? '' });
    const shown = open ? data.factors : current;
    const total = open ? Math.min(max, data.factors.reduce((a, b) => a + b, 0)) : proof.score;
    const adjusted = proof.admin_score !== null;

    const start = () => { clearErrors(); setData({ factors: current, note: proof.admin_score_note ?? '' }); setOpen(true); };
    const save = (factors) => {
        transform((d) => ({ note: d.note, factors }));
        patch(route('admin.proofs.score', proof.id), { preserveScroll: true, preserveState: true, onSuccess: () => setOpen(false) });
    };
    const set = (i, v) => { clearErrors(); setData('factors', data.factors.map((x, n) => (n === i ? Math.max(0, Math.min(proof.score_detail[i].max, Math.round(Number(v) || 0))) : x))); };
    const error = Object.values(errors)[0];

    return (
        <Card>
            <div className="flex items-center justify-between"><Eyebrow>คะแนนความมั่นใจ</Eyebrow>{open ? <Tag tone="amber">กำลังปรับ</Tag> : adjusted && <Tag tone="black">แอดมินปรับ</Tag>}</div>
            <div className="mt-1 flex items-baseline gap-3"><span aria-live="polite" className="text-[40px] font-bold leading-tight">{total}%</span><span className="text-[12px] text-neutral-600">{open || adjusted ? `ระบบคิดได้ ${proof.system_score}%` : `เกณฑ์แนะนำ ${passMark}%`}</span></div>
            {!open && adjusted && <p className="text-[13px] text-neutral-600">ปรับเมื่อ {dayTime(proof.admin_score_at)}{proof.admin_score_note && <span className="block">เหตุผล: {proof.admin_score_note}</span>}</p>}
            {editable && !open && proof.score_detail.length > 0 && (
                <div className="mt-2 flex gap-2">
                    <Btn size="sm" variant="outline" className="flex-1" onClick={start}><SlidersHorizontal size={14} /> ปรับคะแนน</Btn>
                    {adjusted && <Btn size="sm" variant="ghost" disabled={processing} onClick={() => save(null)}>ใช้คะแนนระบบ</Btn>}
                </div>
            )}
            <h3 className="mt-4 text-[12.5px] text-neutral-600">รวมจาก 5 ปัจจัย สูงสุด {max}%</h3>
            <div className="mt-2 space-y-3">
                {proof.score_detail.map((r, i) => {
                    const changed = shown[i] !== system[i];
                    return (
                        <div key={r.label}>
                            <div className="flex items-center justify-between gap-2 text-[13px]">
                                <span><b>{r.label}</b> <span className="text-neutral-600">· {r.note}</span></span>
                                {open
                                    ? <span className="flex shrink-0 items-center gap-1 font-bold"><input type="number" min="0" max={r.max} value={shown[i]} onChange={(e) => set(i, e.target.value)} onFocus={(e) => e.target.select()} aria-label={`คะแนน${r.label}`} className="w-[54px] rounded-lg border-neutral-300 px-1.5 py-1 text-center text-[13px] font-bold focus:border-neutral-950 focus:ring-neutral-950" />/{r.max}</span>
                                    : <b className="shrink-0">{shown[i]}/{r.max}</b>}
                            </div>
                            {open
                                ? <input type="range" min="0" max={r.max} value={shown[i]} onChange={(e) => set(i, e.target.value)} aria-label={`เลื่อนปรับ${r.label}`} className="mt-1 w-full accent-neutral-950" />
                                : <div className="mt-1.5 h-1.5 rounded-full bg-neutral-200"><div className="h-full rounded-full bg-neutral-950" style={{ width: `${(100 * shown[i]) / r.max}%` }} /></div>}
                            {changed && <div className="mt-0.5 text-[11.5px] text-neutral-600">ระบบให้ {system[i]} · {shown[i] > system[i] ? 'เพิ่ม' : 'ลด'} {Math.abs(shown[i] - system[i])}</div>}
                        </div>
                    );
                })}
            </div>
            {open && (
                <div className="mt-4">
                    <input value={data.note} maxLength={300} onChange={(e) => setData('note', e.target.value)} placeholder="เหตุผลที่ปรับ (ไม่บังคับ เห็นเฉพาะแอดมิน)" aria-label="เหตุผลที่ปรับ" className={cx(inputCls, '!py-2.5 !text-[13px]')} />
                    {error && <p role="alert" className="mt-1 text-[12px] text-red-600">{error}</p>}
                    <div className="mt-2.5 flex gap-2">
                        <Btn size="sm" variant="ghost" onClick={() => setOpen(false)}>ยกเลิก</Btn>
                        <Btn size="sm" className="flex-1" disabled={processing} onClick={() => save(data.factors)}>บันทึก {total}%</Btn>
                    </div>
                </div>
            )}
            <p className="mt-4 flex gap-2 rounded-xl bg-neutral-100 px-3 py-2.5 text-[12px] leading-relaxed text-neutral-700"><Info size={15} className="mt-0.5 shrink-0" /> ผู้ซื้อเห็นแค่ตัวเลขใหญ่ ส่วนคะแนนของระบบและที่แอดมินปรับเก็บไว้ทั้งคู่</p>
        </Card>
    );
}

export default function Show({ proof, item, seller, own, reasons, passMark, maxScore, queue }) {
    const [zoom, setZoom] = useState(null);
    const open = proof.reviewable && !own;
    const byAi = proof.decided_by === 'ai';
    const { data, setData, post, processing, errors } = useForm({ decision: null, match_label: proof.match_label, reject_reason: proof.reject_reason, note: byAi ? '' : proof.note ?? '' });
    const retry = useForm({});
    const aiBusy = retry.processing || (proof.status === 'pending' && proof.ai_status === 'running');
    const wrong = proof.photos.filter((p) => !p.code_ok);
    const facts = [['ชื่อสินค้า', item.name], ['ราคา', baht(item.price)], ['หมวดหมู่', item.item_type], ['สภาพ', item.condition ?? '-'], ...(item.defects.length ? [['ตำหนิ', item.defects.join(', ')]] : []), ['ผู้ขาย', `${seller} (นามแฝง)`]];
    const seg = (on) => cx('flex flex-1 items-center justify-center gap-2 rounded-xl border py-2.5 text-[13px] font-semibold disabled:cursor-not-allowed', on ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-neutral-200 hover:border-neutral-400 disabled:opacity-50');
    const reject = data.decision === 'reject';

    return (
        <AdminLayout>
            <Head title={`ตรวจ ${proof.number}`} />
            <div className="mx-auto max-w-6xl px-4 py-6 text-neutral-950 lg:py-8">
                <Link href={route('admin.proofs.index')} className="mb-3 inline-flex items-center gap-1 text-[13px] text-neutral-600 hover:text-neutral-950"><ChevronLeft size={15} /> คิวตรวจ</Link>
                <Eyebrow>Request {proof.number} · ส่งเมื่อ {dayTime(proof.submitted_at)}</Eyebrow>
                <h1 className="mt-1 text-[22px] font-bold lg:text-[26px]">{item.name}</h1>
                <div className="mb-5 mt-2 flex flex-wrap items-center gap-2">
                    {proof.status === 'pending' ? <Tag tone="amber"><Clock size={12} /> รอคนตรวจ</Tag> : <Tag tone={proof.status === 'approved' ? 'green' : 'red'}>{proof.status === 'approved' ? 'อนุมัติแล้ว' : 'ตีกลับแล้ว'}{byAi && ' โดย AI'} · {dayTime(proof.reviewed_at)}</Tag>}
                    {proof.appealed && proof.status === 'pending' && <Tag tone="amber">ผู้ขายขอตรวจซ้ำ</Tag>}
                    {wrong.length > 0 && <Tag tone="red"><TriangleAlert size={12} /> รหัสลายน้ำไม่ตรง</Tag>}
                    <span className="ml-auto text-[13px] text-neutral-600">เหลือในคิว {queue} รายการ</span>
                </div>
                <div className="space-y-4 lg:grid lg:grid-cols-[1fr_340px] lg:items-start lg:gap-5 lg:space-y-0">
                    <div className="space-y-4">
                        <Card>
                            <div className="mb-3 flex items-center justify-between"><h2 className="text-[16px] font-bold">รูปพิสูจน์</h2><Tag tone={wrong.length ? 'red' : 'green'}>{sidesText(proof.photos.filter((p) => p.code_ok))}{wrong.length > 0 && ` · ${wrong.length} รูปรหัสไม่ตรง`}</Tag></div>
                            <div className={cx('grid grid-cols-2 gap-3', proof.photos.length > 4 ? 'sm:grid-cols-3' : 'sm:grid-cols-4')}>{proof.photos.map((p) => <div key={p.id}><LivePhoto photo={p} label={angleLabel(p.angle)} onOpen={setZoom} /><div className="mt-0.5 text-[11px] text-neutral-500">ถ่ายเมื่อ {clock(p.taken_at)}</div></div>)}</div>
                            <p className="mt-3 text-[12.5px] text-neutral-600">รหัสที่พิมพ์บนรูปต้องเป็น <b className="font-label text-neutral-950">{proof.code}</b> กดรูปเพื่อขยาย</p>
                        </Card>
                        <Card>
                            <h2 className="mb-3 text-[16px] font-bold">รูปในประกาศ</h2>
                            <div className="grid grid-cols-4 gap-3">{item.images.map((i, n) => <button key={i.id} type="button" onClick={() => setZoom(`/images/${i.path}`)} className="text-center text-[11px] text-neutral-600"><Thumb path={i.path} className="mb-1 aspect-square rounded-xl" />{i.angle ? angleLabel(i.angle) : `รูป ${n + 1}`}</button>)}</div>
                        </Card>
                        <Card>
                            <h2 className="mb-1 text-[16px] font-bold">ข้อมูลที่ประกาศ</h2>
                            <dl className="divide-y divide-neutral-100">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5 text-[13.5px]"><dt className="shrink-0 text-neutral-600">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl>
                            {item.description && <p className="mt-2 whitespace-pre-line border-t border-neutral-100 pt-3 text-[13px] text-neutral-700">{item.description}</p>}
                        </Card>
                    </div>
                    <div className="space-y-4">
                        {(proof.ai_decision || proof.ai_status) && (
                            <Card>
                                <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 text-[15px] font-bold"><Bot size={18} /> ความเห็นของ AI</h2>{proof.ai_decision && <Tag tone={AI[proof.ai_decision][0]}>{AI[proof.ai_decision][1]} · มั่นใจ {proof.ai_confidence}%</Tag>}</div>
                                {aiBusy ? (
                                    <div className="mt-3 rounded-xl bg-neutral-100 p-4">
                                        {/* กดสั่งเอง: หน้านี้เปลี่ยนให้เองเมื่อเสร็จ, คนอื่นสั่ง: โหลดผลใหม่เมื่อเสร็จ */}
                                        <AiProgress proofId={proof.id} onDone={retry.processing ? undefined : () => router.reload()} />
                                    </div>
                                ) : (
                                    <>
                                        <p className="mt-2 text-[13.5px] leading-relaxed text-neutral-700">{proof.ai_reason || (proof.ai_status === 'failed' ? 'เรียก AI ไม่สำเร็จ คำขอนี้จึงต้องให้คนตรวจ' : proof.ai_decision ? 'AI ไม่ได้ให้เหตุผล' : 'AI ยังไม่ได้เริ่มตรวจ คุณตัดสินเองได้เลย')}</p>
                                        {proof.can_retry_ai && <Btn size="sm" variant="outline" className="mt-3 w-full" onClick={() => retry.post(route('admin.proofs.ai', proof.id), { preserveScroll: true })}>{proof.ai_status === 'failed' ? 'ให้ AI ตรวจอีกครั้ง' : 'ให้ AI ตรวจตอนนี้'}</Btn>}
                                    </>
                                )}
                            </Card>
                        )}
                        <ScorePanel proof={proof} max={maxScore} passMark={passMark} editable={proof.score_adjustable && !own} />
                        <Card>
                            <h2 className="mb-2 text-[15px] font-bold">ของในรูปตรงกับประกาศไหม</h2>
                            <div className="flex gap-2">{LABELS.map(([k, t]) => <button key={k} type="button" disabled={!open} aria-pressed={data.match_label === k} onClick={() => setData('match_label', k)} className={seg(data.match_label === k)}>{t}</button>)}</div>
                            {errors.match_label && <p className="mt-2 text-[12px] text-red-600">{errors.match_label}</p>}
                        </Card>
                        {open ? (
                            <Card>
                                <h2 className="mb-2 text-[15px] font-bold">{byAi ? 'กลับผลหรือยืนยันผลของ AI' : 'ตัดสิน'}</h2>
                                {byAi && <p className="mb-3 text-[12.5px] text-neutral-600">ตอนนี้{proof.status === 'approved' ? 'อนุมัติแล้ว ถ้าตีกลับ ป้ายจะหายจากหน้าสินค้าทันที' : 'ตีกลับแล้ว ถ้าอนุมัติ สินค้าจะได้ป้ายทันที'}</p>}
                                <div className="flex gap-2">
                                    <button type="button" aria-pressed={data.decision === 'approve'} onClick={() => setData('decision', 'approve')} className={seg(data.decision === 'approve')}><Check size={15} /> อนุมัติ</button>
                                    <button type="button" aria-pressed={reject} onClick={() => setData((d) => ({ ...d, decision: 'reject', reject_reason: d.reject_reason ?? (wrong.length ? 'R2' : null) }))} className={seg(reject)}><X size={15} /> ตีกลับ</button>
                                </div>
                                {reject && (
                                    <fieldset className="mt-4">
                                        <legend className="mb-1 text-[13px] font-semibold">เหตุผลที่ตีกลับ</legend>
                                        {Object.entries(reasons).map(([k, t]) => <label key={k} className="flex items-center gap-2.5 py-1.5 text-[13.5px]"><input type="radio" name="reason" checked={data.reject_reason === k} onChange={() => setData('reject_reason', k)} className="text-neutral-950 focus:ring-neutral-950" /> {k} {t}</label>)}
                                        {errors.reject_reason && <p className="text-[12px] text-red-600">{errors.reject_reason}</p>}
                                        <label htmlFor="note" className="mb-1.5 mt-3 block text-[13px] font-semibold">หมายเหตุถึงผู้ขาย</label>
                                        <textarea id="note" rows={3} maxLength={500} value={data.note} onChange={(e) => setData('note', e.target.value)} placeholder="เช่น รูปด้านซ้ายใช้รหัสเก่า กรุณาถ่ายใหม่" className={inputCls} />
                                    </fieldset>
                                )}
                                <Btn className="mt-4 w-full" disabled={processing || retry.processing || !data.decision || !data.match_label || (reject && !data.reject_reason)} onClick={() => post(route('admin.proofs.decide', proof.id))}>{reject ? 'ยืนยันการตีกลับ' : 'ยืนยันอนุมัติ'}</Btn>
                            </Card>
                        ) : own && proof.status === 'pending' ? <Card className="text-[13px]">นี่คือสินค้าของคุณ ต้องให้แอดมินคนอื่นตรวจ</Card>
                            : proof.status === 'rejected' && <Card className="text-[13px]"><b>เหตุผล:</b> {reasons[proof.reject_reason]}{proof.note && <p className="mt-1">{proof.note}</p>}</Card>}
                    </div>
                </div>
            </div>
            <Lightbox photo={zoom} onClose={() => setZoom(null)} />
        </AdminLayout>
    );
}
