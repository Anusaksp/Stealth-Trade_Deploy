import { Head, Link, router, usePage } from '@inertiajs/react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { BlackBanner, Card, Icon, Mono, thaiDate, thaiTime } from '@/Components/Proof/ui';

export const STATUS = {
    approved: 'ผ่าน',
    returned: 'ตีกลับ',
    flagged: 'Flag',
    needs_more: 'ขอถ่ายเพิ่ม (ระบบเดิม)',
    rejected: 'ไม่อนุมัติ (ระบบเดิม)',
};

function Chip({ children, dark = false }) {
    return (
        <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                dark ? 'bg-[#0a0a0a] text-white' : 'bg-[#ececec] text-neutral-700'
            }`}
        >
            {children}
        </span>
    );
}

function Row({ r, reasons, done }) {
    return (
        <Link
            href={route('verifier.proofs.show', r.id)}
            className="flex items-center gap-4 bg-white border border-[#e2e2e2] rounded-2xl p-3 hover:border-neutral-500 transition-colors"
        >
            <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#efefef] shrink-0">
                {r.cover && <img src={`/images/${r.cover}`} alt="" className="w-full h-full object-cover" />}
            </div>
            <div className="flex-1 min-w-0">
                <div className="font-mono text-[11px] font-semibold tracking-[0.14em] text-neutral-500">REQUEST #{r.label}</div>
                <div className="text-sm font-semibold text-neutral-900 truncate">{r.item_name}</div>
                <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-neutral-500">
                    <span>ร้าน {r.seller_code}</span>
                    {done ? (
                        <>
                            <Chip dark={r.status === 'approved'}>{STATUS[r.status]}</Chip>
                            {r.reason && <Chip>{r.reason}</Chip>}
                            <span>
                                ระบบ {r.auto_score ?? '–'}
                                {r.status === 'approved' && r.confidence !== null ? ` → ${r.confidence}%` : ''}
                            </span>
                            <span>· {r.decided_by === 'system' ? 'ระบบตัดสิน' : 'คนตรวจ'}</span>
                            <span>· {r.released ? 'แจ้งผู้ขายแล้ว' : 'รอปล่อยผล'}</span>
                        </>
                    ) : (
                        <>
                            {r.review_reason && <Chip dark>{reasons[r.review_reason]}</Chip>}
                            <span>ระบบให้ {r.auto_score ?? '–'}</span>
                            <span>· ส่ง {thaiDate(r.submitted_at)} {thaiTime(r.submitted_at)}</span>
                        </>
                    )}
                </div>
            </div>
            <Icon name="chevron_right" size={22} className="text-neutral-400" />
        </Link>
    );
}

export default function Index({ queue, recent, release, reasons }) {
    const { flash } = usePage().props;

    return (
        <StealthTradeLayout>
            <Head title="คิวตรวจ proof" />
            <div className="mx-auto w-full max-w-3xl px-4 py-6 space-y-5 text-neutral-900">
                {flash?.success && <BlackBanner>{flash.success}</BlackBanner>}

                <div>
                    <Mono className="text-neutral-500">STOCK VERIFIER · PROOF STOCK</Mono>
                    <h1 className="text-[26px] font-bold text-neutral-900 mt-1">คิวตรวจ proof ({queue.length})</h1>
                    <p className="text-sm text-neutral-500 mt-0.5">
                        ระบบตรวจทุกชิ้น แล้วส่งมาให้คนดูเฉพาะคะแนนต่ำ ร้านใหม่ และที่สุ่มตรวจ · ร้านแสดงเป็นรหัสนิรนามเท่านั้น
                    </p>
                </div>

                <Card className="p-4 flex flex-wrap items-center gap-3">
                    <Icon name="schedule_send" size={22} />
                    <div className="flex-1 min-w-[200px]">
                        <div className="text-sm font-semibold">ผลที่ตัดสินแล้ว รอปล่อย {release.pending} รายการ</div>
                        <div className="text-xs text-neutral-500">ระบบปล่อยผลให้ผู้ขายเองทุกวัน {release.times.join(' และ ')} น.</div>
                    </div>
                    {release.can_release && (
                        <button
                            type="button"
                            disabled={release.pending === 0}
                            onClick={() => router.post(route('verifier.proofs.release'), {}, { preserveScroll: true })}
                            className="h-10 px-4 rounded-full bg-[#0a0a0a] text-white text-sm font-semibold disabled:opacity-40"
                        >
                            ปล่อยผลรอบนี้เลย
                        </button>
                    )}
                </Card>

                {queue.length === 0 ? (
                    <Card className="p-10 text-center text-sm text-neutral-500">ไม่มีคำขอรอคนตรวจ</Card>
                ) : (
                    <div className="space-y-2.5">{queue.map((r) => <Row key={r.id} r={r} reasons={reasons} />)}</div>
                )}

                {recent.length > 0 && (
                    <div className="space-y-2.5">
                        <h2 className="text-base font-bold text-neutral-900 pt-2">ตัดสินล่าสุด</h2>
                        {recent.map((r) => <Row key={r.id} r={r} reasons={reasons} done />)}
                    </div>
                )}
            </div>
        </StealthTradeLayout>
    );
}
