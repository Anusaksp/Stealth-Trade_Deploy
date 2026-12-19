import { Head, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import {
    BlackBanner, Card, CheckRow, Code, FlowContainer, GrayBox, Icon, Mono, PrimaryButton, SecondaryButton,
    fmtHMS, thaiTime, useCountdown,
} from '@/Components/Proof/ui';

function isToday(iso) {
    const d = new Date(iso);
    const n = new Date();
    return d.toDateString() === n.toDateString();
}

function durationText(fromIso, toIso) {
    const mins = Math.max(1, Math.round((new Date(toIso) - new Date(fromIso)) / 60000));
    if (mins < 60) return `${mins} นาที`;
    const h = Math.floor(mins / 60);
    return `${h} ชม. ${mins % 60} นาที`;
}

/** B3 — รอผล */
function Waiting({ challenge, responseHours, justSent }) {
    const paused = challenge.status === 'reported';
    const left = useCountdown(challenge.expires_at);
    const total = responseHours * 3600 * 1000;
    const progress = Math.min(100, Math.max(0, ((total - left) / total) * 100));

    // ระหว่างรอ ดึงสถานะใหม่ทุก 30 วินาที
    useEffect(() => {
        if (paused) return undefined;
        const t = setInterval(() => router.reload({ only: ['challenge'] }), 30000);
        return () => clearInterval(t);
    }, []);

    const steps = [
        { t: 'ส่งชาเลนจ์แล้ว', done: true },
        { t: 'แจ้งผู้ขายแล้ว · ไม่บอกว่าใครกด', done: true },
        paused
            ? { t: 'ผู้ขายขอให้ Supervisor ตรวจคำขอ · เวลาหยุดนับ', active: true }
            : { t: 'ผู้ขายถ่ายรูปสดตามคำขอ', active: true },
        challenge.typed
            ? { t: 'ระบบตรวจรหัสและเวลา แล้วคุณดูรูปและตัดสินเอง' }
            : { t: 'ระบบตรวจ แล้วแจ้งผลให้คุณคนเดียว' },
    ];

    return (
        <>
            {justSent && <BlackBanner>ส่งชาเลนจ์แล้ว · แจ้งผู้ขายแล้ว</BlackBanner>}

            <div className="bg-[#0a0a0a] text-white rounded-3xl p-6">
                <Mono className="text-white/60">
                    CHALLENGE #{challenge.label}{!paused && challenge.expires_at && <> · หมดอายุ {thaiTime(challenge.expires_at)}</>}
                </Mono>
                <div className="font-mono text-[44px] font-bold leading-none mt-4 tabular-nums">
                    {paused ? fmtHMS((challenge.paused_seconds ?? 0) * 1000) : fmtHMS(left)}
                </div>
                <div className="text-sm text-white/60 mt-2">{paused ? 'หยุดนับไว้ รอ Supervisor ตรวจคำขอ' : 'เวลาที่ผู้ขายเหลือตอบ'}</div>
                <div className="h-1.5 rounded-full bg-white/15 mt-4 overflow-hidden">
                    <div className="h-full bg-white rounded-full transition-all" style={{ width: `${progress}%` }} />
                </div>
            </div>

            <Card className="p-6">
                <ol>
                    {steps.map((s, i) => (
                        <li key={s.t} className="flex gap-3">
                            <div className="flex flex-col items-center">
                                <span
                                    className={`w-6 h-6 rounded-full flex items-center justify-center ${
                                        s.done ? 'bg-[#0a0a0a] text-white' : s.active ? 'border-2 border-[#0a0a0a]' : 'border-2 border-[#d6d6d6]'
                                    }`}
                                >
                                    {s.done && <Icon name="check" size={14} />}
                                    {s.active && <span className="w-2 h-2 rounded-full bg-[#0a0a0a] animate-pulse" />}
                                </span>
                                {i < steps.length - 1 && <span className={`w-0.5 flex-1 min-h-[22px] ${s.done ? 'bg-[#0a0a0a]' : 'bg-[#e2e2e2]'}`} />}
                            </div>
                            <div className={`pb-4 text-sm ${s.done || s.active ? 'text-neutral-900 font-semibold' : 'text-neutral-400'}`}>{s.t}</div>
                        </li>
                    ))}
                </ol>
            </Card>

            <Card className="p-5">
                <div className="flex items-center gap-2">
                    <Icon name="lock" size={20} />
                    <div className="text-sm font-bold text-neutral-900">{challenge.typed ? 'คำขอถูกล็อกไว้แล้ว' : 'โจทย์ถูกล็อกไว้แล้ว'}</div>
                </div>
                {challenge.typed && (
                    <div className="mt-3 text-sm text-neutral-900">
                        “{challenge.request_text}” · {challenge.photo_count} รูป
                    </div>
                )}
                <div className="mt-3 bg-[#f5f5f5] rounded-2xl px-4 py-3">
                    <div className="text-[11px] text-neutral-500">commitment hash</div>
                    <Code className="text-lg text-neutral-900">{challenge.commitment_short}</Code>
                </div>
                <p className="text-xs text-neutral-500 mt-2">
                    ระบบเปิดเผยรหัสลายน้ำหลังผู้ขายตอบ · ตรวจได้ว่าไม่มีใครแก้คำขอระหว่างทาง
                </p>
            </Card>

            <GrayBox icon="info">
                ถ้าผู้ขายไม่ตอบภายใน {responseHours} ชม. ชาเลนจ์หมดอายุ คุณได้สิทธิ์คืน
                {challenge.fee_points > 0 && <> และได้ {challenge.fee_points} Points คืน</>} · ผลทุกแบบเห็นเฉพาะคุณ และลบหลัง 24 ชม.
            </GrayBox>
        </>
    );
}

const OTHER = {
    expired: { icon: 'timer_off', title: 'หมดเวลา', desc: 'ผู้ขายไม่ตอบภายในเวลา ชาเลนจ์หมดอายุ · คุณได้สิทธิ์ชาเลนจ์คืน' },
    failed: { icon: 'report', title: 'ไม่ผ่าน', desc: 'ระบบตรวจไม่ผ่าน ส่งต่อให้ Supervisor ดู · ระหว่างนี้ซ่อนป้ายพิสูจน์ของสินค้านี้' },
    withdrawn: { icon: 'inventory', title: 'ผู้ขายแจ้งว่าไม่มีของแล้ว', desc: 'ประกาศนี้ถูกปิดอัตโนมัติ' },
    rejected: { icon: 'block', title: 'คำขอถูกยกเลิก', desc: 'Supervisor ตรวจแล้วเห็นว่าคำขอนี้ไม่เหมาะสม (เช่น ขอข้อมูลส่วนตัวของผู้ขาย) · ค่าชาเลนจ์ไม่คืน' },
};

const FAILED_BY_BUYER = {
    icon: 'report',
    title: 'คุณบอกว่ารูปไม่ตรงคำขอ',
    desc: 'ส่งต่อให้ Supervisor ดู · ระหว่างนี้ซ่อนป้ายพิสูจน์ของสินค้านี้',
};

/** คิว — สินค้านี้มีชาเลนจ์เปิดอยู่ครบแล้ว */
function Queued({ challenge, justSent }) {
    useEffect(() => {
        const t = setInterval(() => router.reload({ only: ['challenge'] }), 30000);
        return () => clearInterval(t);
    }, []);

    return (
        <>
            {justSent && <BlackBanner>ส่งชาเลนจ์แล้ว · อยู่ในคิว</BlackBanner>}
            <Card className="p-6">
                <div className="w-12 h-12 rounded-full bg-[#ececec] flex items-center justify-center">
                    <Icon name="schedule" size={26} />
                </div>
                <Mono className="text-neutral-500 mt-4">CHALLENGE #{challenge.label} · คิวที่ {challenge.queue_position}</Mono>
                <div className="text-[22px] font-bold text-neutral-900 mt-1 leading-tight">รอคิว</div>
                <div className="text-sm text-neutral-600 mt-2">
                    สินค้านี้มีชาเลนจ์ที่ผู้ขายต้องตอบครบแล้ว ระบบจะส่งคำขอของคุณให้ผู้ขายทันทีที่ว่าง
                    และเริ่มนับเวลาตอนนั้น
                </div>
                <div className="mt-4 bg-[#f5f5f5] rounded-2xl px-4 py-3 text-sm text-neutral-900">
                    “{challenge.request_text}” · {challenge.photo_count} รูป
                </div>
            </Card>
        </>
    );
}

/** ผู้ขายตอบแล้ว → ผู้ซื้อดูรูปแล้วตัดสินว่าตรงคำขอไหม */
function Answered({ challenge }) {
    const left = useCountdown(challenge.verdict_due_at);
    const [busy, setBusy] = useState(null);
    const r = challenge.revealed;

    const decide = (verdict) => {
        setBusy(verdict);
        router.post(route('challenges.verdict', challenge.id), { verdict }, { onFinish: () => setBusy(null) });
    };

    return (
        <>
            <div className="bg-[#0a0a0a] text-white rounded-3xl p-6">
                <Mono className="text-white/60">CHALLENGE #{challenge.label} · ผู้ขายตอบแล้ว</Mono>
                <div className="text-[24px] font-bold mt-1 leading-tight">รูปตรงกับคำขอไหม?</div>
                <div className="mt-3 bg-white/10 rounded-2xl px-4 py-3 text-sm">“{challenge.request_text}”</div>
                <div className="text-xs text-white/60 mt-3">
                    ตัดสินภายใน <span className="font-mono font-bold text-white">{fmtHMS(left)}</span> · ถ้าไม่กด ระบบถือว่าผ่าน
                </div>
            </div>

            {challenge.checks && (
                <Card className="p-5 space-y-2.5">
                    <div className="text-sm font-bold text-neutral-900 mb-1">ระบบตรวจแล้ว</div>
                    <CheckRow ok={challenge.checks.watermark && challenge.checks.all_angles}>
                        รหัสลายน้ำ {r && <Code>{r.code}</Code>} ครบทุกรูป
                    </CheckRow>
                    <CheckRow ok={challenge.checks.in_app_session && challenge.checks.in_time}>ถ่ายสดในแอปบนมือถือ ภายในเวลา</CheckRow>
                    <CheckRow ok={challenge.checks.commitment}>คำขอตรงกับที่ล็อกไว้ <Code>{challenge.commitment_short}</Code></CheckRow>
                </Card>
            )}

            <ChallengePhotos photos={challenge.photos ?? []} code={r?.code} />

            <div className="grid grid-cols-2 gap-3">
                <SecondaryButton onClick={() => decide('mismatch')} disabled={busy !== null}>
                    <Icon name="close" size={20} /> ไม่ตรง
                </SecondaryButton>
                <PrimaryButton onClick={() => decide('match')} disabled={busy !== null}>
                    <Icon name="check" size={20} /> ตรงคำขอ
                </PrimaryButton>
            </div>
            <GrayBox icon="info">
                กด "ไม่ตรง" เฉพาะเมื่อรูปไม่ได้ทำตามคำขอจริง · Supervisor จะดูซ้ำ และระหว่างนั้นป้ายพิสูจน์ของสินค้าจะถูกซ่อน
                {challenge.fee_points > 0 && <> · ถ้าไม่ตรง คุณได้ {challenge.fee_points} Points คืน</>}
            </GrayBox>
        </>
    );
}

/** รูปที่ผู้ขายถ่ายตอบ — กดเพื่อดูเต็มจอ เลื่อนซ้าย/ขวาได้ */
function ChallengePhotos({ photos, code }) {
    const [open, setOpen] = useState(null);

    useEffect(() => {
        if (open === null) return undefined;
        const onKey = (e) => {
            if (e.key === 'Escape') setOpen(null);
            if (e.key === 'ArrowRight') setOpen((i) => (i + 1) % photos.length);
            if (e.key === 'ArrowLeft') setOpen((i) => (i - 1 + photos.length) % photos.length);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, photos.length]);

    if (!photos.length) return null;
    const cur = open !== null ? photos[open] : null;

    return (
        <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-bold text-neutral-900">รูปที่ผู้ขายถ่ายตอบ</div>
                <span className="text-xs text-neutral-500">{photos.length} รูป · ถ่ายสด</span>
            </div>
            <div className="text-xs text-neutral-500 mt-1">
                ดูสภาพสินค้าได้ · ทุกรูปมีลายน้ำรหัส {code && <Code>{code}</Code>} · ลบ GPS/ข้อมูลกล้องแล้ว
            </div>

            <div className={`grid gap-2 mt-3 ${photos.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {photos.map((p, i) => (
                    <button
                        key={p.id}
                        type="button"
                        onClick={() => setOpen(i)}
                        className="group relative aspect-square rounded-2xl overflow-hidden bg-[#f0f0f0] text-left si-fade"
                        style={{ animationDelay: `${i * 60}ms` }}
                    >
                        <img
                            src={p.url}
                            alt={p.label}
                            loading="lazy"
                            className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <span className="absolute left-2 bottom-2 rounded-full bg-black/70 text-white text-[11px] font-semibold px-2.5 py-1">
                            {p.label}
                        </span>
                        <span className="absolute right-2 top-2 w-7 h-7 rounded-full bg-white/90 text-neutral-900 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <Icon name="zoom_in" size={16} />
                        </span>
                    </button>
                ))}
            </div>

            {cur && (
                <div className="fixed inset-0 z-50 bg-black/90 flex flex-col si-fade" onClick={() => setOpen(null)}>
                    <div className="flex items-center justify-between px-4 py-3 text-white" onClick={(e) => e.stopPropagation()}>
                        <div className="min-w-0">
                            <div className="text-sm font-semibold">{cur.label}</div>
                            <div className="text-[11px] text-white/60">
                                รูป {open + 1}/{photos.length}
                                {cur.captured_at && <> · ถ่ายเมื่อ {thaiTime(cur.captured_at)}</>}
                            </div>
                        </div>
                        <button type="button" onClick={() => setOpen(null)} aria-label="ปิด" className="w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center">
                            <Icon name="close" size={22} />
                        </button>
                    </div>
                    <div className="relative flex-1 min-h-0 flex items-center justify-center px-3 pb-6">
                        <img key={cur.id} src={cur.url} alt={cur.label} className="max-w-full max-h-full object-contain rounded-xl si-fade" onClick={(e) => e.stopPropagation()} />
                        {photos.length > 1 && (
                            <>
                                <button
                                    type="button"
                                    aria-label="รูปก่อนหน้า"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setOpen((i) => (i - 1 + photos.length) % photos.length);
                                    }}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25"
                                >
                                    <Icon name="chevron_left" size={26} />
                                </button>
                                <button
                                    type="button"
                                    aria-label="รูปถัดไป"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setOpen((i) => (i + 1) % photos.length);
                                    }}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25"
                                >
                                    <Icon name="chevron_right" size={26} />
                                </button>
                            </>
                        )}
                    </div>
                </div>
            )}
        </Card>
    );
}

/** B4 — ผล (เห็นเฉพาะผู้กด) */
function Result({ challenge, item, creditDays }) {
    const visibleLeft = useCountdown(challenge.result_visible_until);
    const passed = challenge.status === 'passed';
    const other = challenge.status === 'failed' && challenge.buyer_verdict === 'mismatch' ? FAILED_BY_BUYER : OTHER[challenge.status];
    const r = challenge.revealed;

    return (
        <>
            {passed ? (
                <div className="bg-[#0a0a0a] text-white rounded-3xl p-6">
                    <div className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center">
                        <Icon name="check" size={28} />
                    </div>
                    <Mono className="text-white/60 mt-4">CHALLENGE #{challenge.label} · ผ่าน</Mono>
                    <div className="text-[24px] font-bold mt-1 leading-tight">ผู้ขายยังมีของอยู่จริง</div>
                    <div className="text-sm text-white/60 mt-2">
                        ยืนยันเมื่อ {thaiTime(challenge.responded_at)} {isToday(challenge.responded_at) ? 'วันนี้' : ''} · ตอบภายใน{' '}
                        {durationText(challenge.created_at, challenge.responded_at)}
                    </div>
                    {challenge.typed && (
                        <div className="text-xs text-white/60 mt-2">
                            {challenge.buyer_verdict === 'auto' ? 'ระบบถือว่าผ่านเพราะไม่ได้กดตัดสินภายในเวลา' : 'คุณยืนยันว่ารูปตรงคำขอ'}
                            {challenge.fee_points > 0 && <> · ซื้อภายใน {creditDays} วัน ได้ {challenge.fee_points} Points คืนเป็นส่วนลด</>}
                        </div>
                    )}
                </div>
            ) : (
                <Card className="p-6">
                    <div className="w-12 h-12 rounded-full bg-[#ececec] text-neutral-900 flex items-center justify-center">
                        <Icon name={other.icon} size={26} />
                    </div>
                    <Mono className="text-neutral-500 mt-4">CHALLENGE #{challenge.label}</Mono>
                    <div className="text-[22px] font-bold text-neutral-900 mt-1 leading-tight">{other.title}</div>
                    <div className="text-sm text-neutral-600 mt-2">{other.desc}</div>
                </Card>
            )}

            <GrayBox icon="visibility_off">
                เห็นเฉพาะคุณ ผู้ซื้อคนอื่นไม่เห็นผลนี้ · ลบอัตโนมัติใน <span className="font-mono font-bold text-neutral-900">{fmtHMS(visibleLeft)}</span>
            </GrayBox>

            {challenge.checks && (
                <Card className="p-5 space-y-2.5">
                    <div className="text-sm font-bold text-neutral-900 mb-1">ระบบตรวจแล้ว</div>
                    <CheckRow ok={challenge.checks.watermark && challenge.checks.all_angles}>ลายน้ำรหัสครบทุกรูป</CheckRow>
                    <CheckRow ok={challenge.checks.in_app_session && challenge.checks.in_time}>ถ่ายสดในแอปบนมือถือ ภายในเวลา</CheckRow>
                    {r && (
                        <div className="mt-3 bg-[#f5f5f5] rounded-2xl px-4 py-3">
                            <div className="text-[11px] text-neutral-500">{challenge.typed ? 'คำขอและรหัสที่เปิดเผยแล้ว' : 'โจทย์ที่เปิดเผยแล้ว'}</div>
                            <div className="text-sm font-semibold text-neutral-900 mt-0.5">
                                {challenge.typed
                                    ? <>“{challenge.request_text}” · {challenge.photo_count} รูป · รหัส <Code>{r.code}</Code></>
                                    : <>{r.angles.map((a) => a.short).join(' + ')} · เอียง {r.tilt}° · รหัส <Code>{r.code}</Code></>}
                            </div>
                            <div className="text-xs text-neutral-600 mt-1 flex items-center gap-1">
                                <Icon name={r.commitment_ok ? 'check' : 'close'} size={14} />
                                {r.commitment_ok ? 'ตรงกับรหัสล็อก' : 'ไม่ตรงกับรหัสล็อก'} <Code>{challenge.commitment_short}</Code>
                            </div>
                        </div>
                    )}
                </Card>
            )}

            {r && !challenge.checks && (
                <Card className="p-5">
                    <div className="text-sm font-bold text-neutral-900">โจทย์ที่เปิดเผยแล้ว</div>
                    <div className="text-sm text-neutral-700 mt-1">
                        {challenge.typed ? `“${challenge.request_text}”` : `${r.angles.map((a) => a.short).join(' + ')} · เอียง ${r.tilt}°`}{' '}
                        — {r.commitment_ok ? 'ตรงกับรหัสล็อก' : 'ไม่ตรง'} <Code>{challenge.commitment_short}</Code>
                    </div>
                </Card>
            )}

            {/* รูปคำตอบ — ให้ผู้ซื้อดูสภาพสินค้าเอง (TODO เฟสถัดไป: ตัดพื้นหลังอัตโนมัติ) */}
            <ChallengePhotos photos={challenge.photos ?? []} code={r?.code} />

            <div className="grid grid-cols-2 gap-3">
                <SecondaryButton href={route('items.show', item.id)}>ดูสินค้า</SecondaryButton>
                {item.available ? (
                    <PrimaryButton href={route('orders.checkout', item.id)}>ซื้อเลย</PrimaryButton>
                ) : (
                    <PrimaryButton disabled>ปิดการขายแล้ว</PrimaryButton>
                )}
            </div>
        </>
    );
}

export default function Show({ challenge, item, justSent, responseHours, creditDays }) {
    const waiting = challenge.status === 'pending' || challenge.status === 'reported';

    return (
        <StealthTradeLayout>
            <Head title={`ชาเลนจ์ #${challenge.label}`} />
            <FlowContainer>
                <div className="flex items-center gap-2 text-sm text-neutral-500">
                    <Icon name="sell" size={16} />
                    <span className="truncate">{item.name} · {item.seller_name}</span>
                </div>
                {challenge.status === 'queued' ? (
                    <Queued challenge={challenge} justSent={justSent} />
                ) : waiting ? (
                    <Waiting challenge={challenge} responseHours={responseHours} justSent={justSent} />
                ) : challenge.status === 'answered' ? (
                    <Answered challenge={challenge} />
                ) : (
                    <Result challenge={challenge} item={item} creditDays={creditDays} />
                )}
            </FlowContainer>
        </StealthTradeLayout>
    );
}
