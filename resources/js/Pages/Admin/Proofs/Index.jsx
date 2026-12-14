import { Head, Link, router, usePage } from '@inertiajs/react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { BlackBanner, Card, Icon, Mono, thaiDate, thaiTime } from '@/Components/Proof/ui';

const STATUS = {
    approved: 'อนุมัติ',
    needs_more: 'ขอถ่ายเพิ่ม',
    rejected: 'ไม่อนุมัติ',
};

function Row({ r, done }) {
    return (
        <Link
            href={route('admin.proofs.show', r.id)}
            className="flex items-center gap-4 bg-white border border-[#e2e2e2] rounded-2xl p-3 hover:border-neutral-500 transition-colors"
        >
            <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#efefef] shrink-0">
                {r.cover && <img src={`/images/${r.cover}`} alt="" className="w-full h-full object-cover" />}
            </div>
            <div className="flex-1 min-w-0">
                <div className="font-mono text-[11px] font-semibold tracking-[0.14em] text-neutral-500">REQUEST #{r.label}</div>
                <div className="text-sm font-semibold text-neutral-900 truncate">{r.item_name}</div>
                <div className="text-xs text-neutral-500 mt-0.5">
                    ผู้ขาย {r.seller_code} ·{' '}
                    {done ? `${STATUS[r.status]}${r.confidence ? ` ${r.confidence}%` : ''} · ${thaiDate(r.reviewed_at)}` : `ส่ง ${thaiDate(r.submitted_at)} ${thaiTime(r.submitted_at)}`}
                </div>
            </div>
            <Icon name="chevron_right" size={22} className="text-neutral-400" />
        </Link>
    );
}

export default function Index({ queue, recent, failedChallenges }) {
    const { flash } = usePage().props;

    return (
        <StealthTradeLayout>
            <Head title="คิวตรวจพิสูจน์" />
            <div className="mx-auto w-full max-w-3xl px-4 py-6 space-y-5 text-neutral-900">
                {flash?.success && <BlackBanner>{flash.success}</BlackBanner>}

                <div>
                    <Mono className="text-neutral-500">ADMIN · PROOF STOCK</Mono>
                    <h1 className="text-[26px] font-bold text-neutral-900 mt-1">คิวตรวจพิสูจน์ ({queue.length})</h1>
                    <p className="text-sm text-neutral-500 mt-0.5">ผู้ขายแสดงเป็นรหัสนิรนามเท่านั้น · ตรวจสินค้าละ 1 ครั้ง</p>
                </div>

                {queue.length === 0 ? (
                    <Card className="p-10 text-center text-sm text-neutral-500">ไม่มีคำขอค้างตรวจ</Card>
                ) : (
                    <div className="space-y-2.5">{queue.map((r) => <Row key={r.id} r={r} />)}</div>
                )}

                {failedChallenges.length > 0 && (
                    <div className="space-y-2.5">
                        <h2 className="text-base font-bold text-neutral-900 pt-2">ชาเลนจ์ไม่ผ่าน · ป้ายถูกพักไว้ ({failedChallenges.length})</h2>
                        {failedChallenges.map((c) => (
                            <Card key={c.id} className="p-4">
                                <div className="font-mono text-[11px] font-semibold tracking-[0.14em] text-neutral-500">CHALLENGE #{c.label}</div>
                                <div className="text-sm font-semibold text-neutral-900">{c.item_name}</div>
                                <div className="text-xs text-neutral-500">ผู้ขาย {c.seller_code} · โจทย์ {c.angles.map((a) => a.short).join(' + ')}</div>
                                <div className="grid grid-cols-3 gap-2 mt-3">
                                    {c.angles.map((a) => (
                                        <div key={a.key} className="aspect-square rounded-xl overflow-hidden bg-[#efefef]">
                                            {c.photos[a.key] ? <img src={c.photos[a.key].url} alt={a.label} className="w-full h-full object-cover" /> : null}
                                        </div>
                                    ))}
                                </div>
                                <div className="flex gap-2 mt-3">
                                    <button
                                        type="button"
                                        onClick={() => router.post(route('admin.challenges.resolve', c.id), { action: 'restore' })}
                                        className="h-10 px-4 rounded-full bg-[#0a0a0a] text-white text-sm font-semibold"
                                    >
                                        คืนป้าย
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => router.post(route('admin.challenges.resolve', c.id), { action: 'revoke' })}
                                        className="h-10 px-4 rounded-full border border-[#d6d6d6] bg-white text-neutral-900 text-sm font-semibold hover:border-neutral-500"
                                    >
                                        ถอนป้าย
                                    </button>
                                </div>
                            </Card>
                        ))}
                    </div>
                )}

                {recent.length > 0 && (
                    <div className="space-y-2.5">
                        <h2 className="text-base font-bold text-neutral-900 pt-2">ตรวจล่าสุด</h2>
                        {recent.map((r) => <Row key={r.id} r={r} done />)}
                    </div>
                )}
            </div>
        </StealthTradeLayout>
    );
}
