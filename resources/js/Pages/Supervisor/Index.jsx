import { Head, Link, router, usePage } from '@inertiajs/react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { BlackBanner, Card, Icon, Mono, thaiDate, thaiTime } from '@/Components/Proof/ui';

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

function FlagRow({ f, done = false }) {
    return (
        <Link
            href={route('supervisor.flags.show', f.id)}
            className="flex items-center gap-4 bg-white border border-[#e2e2e2] rounded-2xl p-3 hover:border-neutral-500 transition-colors"
        >
            <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#efefef] shrink-0 flex items-center justify-center">
                {f.cover ? (
                    <img src={`/images/${f.cover}`} alt="" className="w-full h-full object-cover" />
                ) : (
                    <Icon name="storefront" size={24} className="text-neutral-400" />
                )}
            </div>
            <div className="flex-1 min-w-0">
                <div className="font-mono text-[11px] font-semibold tracking-[0.14em] text-neutral-500">FLAG #{f.label}</div>
                <div className="text-sm font-semibold text-neutral-900 truncate">{f.item_name ?? 'ทั้งร้าน'}</div>
                <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-neutral-500">
                    <span>ร้าน {f.seller_code}</span>
                    <Chip dark={f.holds_shop && !done}>{f.reason}</Chip>
                    <Chip>{f.source_label}</Chip>
                    {!done && f.holds_shop && (
                        <span className="text-red-700 font-semibold">ระงับร้านอยู่ · ตัดสินก่อน {thaiDate(f.hold_deadline)} {thaiTime(f.hold_deadline)}</span>
                    )}
                    {!done && !f.holds_shop && <span>· {thaiDate(f.created_at)} {thaiTime(f.created_at)}</span>}
                    {done && (
                        <span>
                            · {f.status === 'confirmed' ? `ยืนยัน → strike ${f.strike?.number ?? ''}` : 'ยกเลิก ไม่นับโทษ'} · {thaiDate(f.decided_at)}
                        </span>
                    )}
                </div>
            </div>
            <Icon name="chevron_right" size={22} className="text-neutral-400" />
        </Link>
    );
}

export default function Index({ flags, recent, failedChallenges, reportedChallenges = [], overrides, policy }) {
    const { flash } = usePage().props;

    return (
        <StealthTradeLayout>
            <Head title="คิว Supervisor" />
            <div className="mx-auto w-full max-w-3xl px-4 py-6 space-y-5 text-neutral-900">
                {flash?.success && <BlackBanner>{flash.success}</BlackBanner>}

                <div>
                    <Mono className="text-neutral-500">SUPERVISOR · PROOF STOCK</Mono>
                    <h1 className="text-[26px] font-bold text-neutral-900 mt-1">Flag รอตัดสิน ({flags.length})</h1>
                    <p className="text-sm text-neutral-500 mt-0.5">
                        ยืนยันแล้วนับเป็น strike (ย้อนหลัง {policy.window_days} วัน) · ร้านที่ถูกระงับต้องตัดสินภายใน {policy.hold_hours} ชม. ·
                        ร้านและผู้รายงานแสดงเป็นรหัสนิรนามเท่านั้น
                    </p>
                </div>

                {flags.length === 0 ? (
                    <Card className="p-10 text-center text-sm text-neutral-500">ไม่มี Flag รอตัดสิน</Card>
                ) : (
                    <div className="space-y-2.5">{flags.map((f) => <FlagRow key={f.id} f={f} />)}</div>
                )}

                {reportedChallenges.length > 0 && (
                    <div className="space-y-2.5">
                        <h2 className="text-base font-bold text-neutral-900 pt-2">ผู้ขายรายงานคำขอ · เวลาหยุดนับ ({reportedChallenges.length})</h2>
                        {reportedChallenges.map((c) => (
                            <Card key={c.id} className="p-4">
                                <div className="font-mono text-[11px] font-semibold tracking-[0.14em] text-neutral-500">CHALLENGE #{c.label}</div>
                                <div className="text-sm font-semibold text-neutral-900">{c.item_name}</div>
                                <div className="text-xs text-neutral-500">
                                    ร้าน {c.seller_code} · ผู้ซื้อนิรนาม · รายงานเมื่อ {thaiDate(c.reported_at)} {thaiTime(c.reported_at)} · เหลือเวลา {Math.round((c.paused_seconds ?? 0) / 60)} นาที
                                </div>
                                <div className="mt-2 bg-[#f5f5f5] rounded-xl px-3 py-2 text-sm text-neutral-900">
                                    คำขอ: “{c.request_text}” · {c.photo_count} รูป
                                </div>
                                <div className="text-xs text-neutral-600 mt-1.5">เหตุผลของผู้ขาย: {c.report_note}</div>
                                <div className="flex gap-2 mt-3">
                                    <button
                                        type="button"
                                        onClick={() => router.post(route('supervisor.challenges.report', c.id), { action: 'resume' }, { preserveScroll: true })}
                                        className="h-10 px-4 rounded-full border border-[#d6d6d6] bg-white text-neutral-900 text-sm font-semibold hover:border-neutral-500"
                                    >
                                        คำขอเหมาะสม · ให้ตอบต่อ
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => router.post(route('supervisor.challenges.report', c.id), { action: 'reject' }, { preserveScroll: true })}
                                        className="h-10 px-4 rounded-full bg-[#0a0a0a] text-white text-sm font-semibold"
                                    >
                                        ไม่เหมาะสม · ยกเลิก
                                    </button>
                                </div>
                            </Card>
                        ))}
                    </div>
                )}

                {failedChallenges.length > 0 && (
                    <div className="space-y-2.5">
                        <h2 className="text-base font-bold text-neutral-900 pt-2">ชาเลนจ์ไม่ผ่าน · ป้ายถูกพักไว้ ({failedChallenges.length})</h2>
                        {failedChallenges.map((c) => (
                            <Card key={c.id} className="p-4">
                                <div className="font-mono text-[11px] font-semibold tracking-[0.14em] text-neutral-500">CHALLENGE #{c.label}</div>
                                <div className="text-sm font-semibold text-neutral-900">{c.item_name}</div>
                                <div className="text-xs text-neutral-500">
                                    ร้าน {c.seller_code} · {c.why}
                                    {!c.request_text && <> · โจทย์ {c.angles.map((a) => a.short).join(' + ')}</>}
                                </div>
                                {c.request_text && (
                                    <div className="mt-2 bg-[#f5f5f5] rounded-xl px-3 py-2 text-sm text-neutral-900">คำขอ: “{c.request_text}”</div>
                                )}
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
                                        onClick={() => router.post(route('supervisor.challenges.resolve', c.id), { action: 'restore' }, { preserveScroll: true })}
                                        className="h-10 px-4 rounded-full bg-[#0a0a0a] text-white text-sm font-semibold"
                                    >
                                        คืนป้าย
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => router.post(route('supervisor.challenges.resolve', c.id), { action: 'revoke' }, { preserveScroll: true })}
                                        className="h-10 px-4 rounded-full border border-[#d6d6d6] bg-white text-neutral-900 text-sm font-semibold hover:border-neutral-500"
                                    >
                                        ถอนป้าย
                                    </button>
                                </div>
                            </Card>
                        ))}
                    </div>
                )}

                <div className="space-y-2.5">
                    <h2 className="text-base font-bold text-neutral-900 pt-2">สถิติ override ของผู้ตรวจ (30 วัน)</h2>
                    {overrides.length === 0 ? (
                        <Card className="p-5 text-sm text-neutral-500">ยังไม่มีการตัดสินโดยคน</Card>
                    ) : (
                        <Card className="overflow-hidden">
                            <table className="w-full text-sm">
                                <thead className="bg-[#f6f6f6] text-xs text-neutral-500">
                                    <tr>
                                        <th className="text-left font-semibold px-4 py-2">ผู้ตรวจ</th>
                                        <th className="text-right font-semibold px-2 py-2">ตัดสิน</th>
                                        <th className="text-right font-semibold px-2 py-2">ผ่าน / ตีกลับ / Flag</th>
                                        <th className="text-right font-semibold px-4 py-2">override</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {overrides.map((o) => (
                                        <tr key={o.code} className="border-t border-[#efefef]">
                                            <td className="px-4 py-2.5 font-mono text-xs">
                                                {o.code} <span className="text-neutral-400">{o.role}</span>
                                            </td>
                                            <td className="px-2 py-2.5 text-right">{o.decisions}</td>
                                            <td className="px-2 py-2.5 text-right text-neutral-600">
                                                {o.approved} / {o.returned} / {o.flagged}
                                            </td>
                                            <td className={`px-4 py-2.5 text-right font-semibold ${o.warn ? 'text-red-700' : ''}`}>
                                                {o.overrides} ({o.override_percent}%)
                                                {o.warn && <Icon name="warning" size={16} className="ml-1 align-[-3px]" />}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            <div className="px-4 py-2 text-xs text-neutral-500 border-t border-[#efefef]">
                                override เกิน {policy.warn_percent}% ของงานขึ้นเตือน แปลว่าสูตรคะแนนหรือผู้ตรวจอาจมีปัญหา
                            </div>
                        </Card>
                    )}
                </div>

                {recent.length > 0 && (
                    <div className="space-y-2.5">
                        <h2 className="text-base font-bold text-neutral-900 pt-2">ตัดสินล่าสุด</h2>
                        {recent.map((f) => <FlagRow key={f.id} f={f} done />)}
                    </div>
                )}
            </div>
        </StealthTradeLayout>
    );
}
