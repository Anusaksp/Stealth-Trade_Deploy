import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { Card, Icon, Mono, thaiDate, thaiTime } from '@/Components/Proof/ui';

const num = (n) => Number(n ?? 0).toLocaleString('th-TH', { maximumFractionDigits: 2 });

const STATUS = {
    submitted: 'รอคนตรวจ',
    approved: 'ผ่าน',
    returned: 'ตีกลับ',
    needs_more: 'ขอถ่ายเพิ่ม (เดิม)',
    flagged: 'Flag',
    rejected: 'ปฏิเสธ (เดิม)',
};

const FILTERS = [
    ['all', 'ทั้งหมด'],
    ['submitted', 'รอคนตรวจ'],
    ['approved', 'ผ่าน'],
    ['returned', 'ตีกลับ'],
    ['flagged', 'Flag'],
];

function Stat({ label, value, sub, href }) {
    const body = (
        <Card className="p-4 h-full">
            <div className="text-xs text-neutral-500">{label}</div>
            <div className="text-[26px] font-bold text-neutral-900 leading-tight mt-1 tabular-nums">{value}</div>
            {sub && <div className="text-xs text-neutral-500 mt-1">{sub}</div>}
        </Card>
    );
    return href ? <Link href={href} className="block hover:opacity-90">{body}</Link> : body;
}

/** request ต่อนาที 60 นาทีล่าสุด (ซีรีส์เดียว จึงไม่มี legend) · ชี้ที่แท่งเพื่อดูตัวเลข */
function TpsChart({ tps }) {
    const [hover, setHover] = useState(null);
    const W = 600;
    const H = 140;
    const pad = { l: 34, r: 8, t: 10, b: 20 };
    const n = tps.series.length;
    const max = Math.max(1, ...tps.series.map((p) => p.hits));
    const step = (W - pad.l - pad.r) / n;
    const barW = Math.max(2, step - 2); // ช่องว่าง 2px ระหว่างแท่ง
    const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
    const cur = hover !== null ? tps.series[hover] : null;

    return (
        <div className="relative">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="จำนวน request ต่อนาที 60 นาทีล่าสุด">
                {[0, max].map((v) => (
                    <g key={v}>
                        <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#e5e5e5" strokeWidth="1" />
                        <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill="#737373">{v}</text>
                    </g>
                ))}
                {tps.series.map((p, i) => {
                    const x = pad.l + i * step + 1;
                    const h = Math.max(0, H - pad.b - y(p.hits));
                    return (
                        <g key={p.minute} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                            {/* พื้นที่ชี้ใหญ่กว่าแท่ง */}
                            <rect x={pad.l + i * step} y={pad.t} width={step} height={H - pad.t - pad.b} fill="transparent" />
                            {h > 0 && (
                                <path
                                    d={`M${x},${H - pad.b} V${y(p.hits) + Math.min(4, h)} q0,-${Math.min(4, h)} ${Math.min(4, barW / 2)},-${Math.min(4, h)} H${x + barW - Math.min(4, barW / 2)} q${Math.min(4, barW / 2)},0 ${Math.min(4, barW / 2)},${Math.min(4, h)} V${H - pad.b} Z`}
                                    fill={hover === i ? '#525252' : '#171717'}
                                />
                            )}
                        </g>
                    );
                })}
                <text x={pad.l} y={H - 4} fontSize="10" fill="#737373">60 นาทีก่อน</text>
                <text x={W - pad.r} y={H - 4} fontSize="10" fill="#737373" textAnchor="end">ตอนนี้</text>
            </svg>
            {cur && (
                <div className="absolute top-0 right-0 rounded-lg bg-neutral-900 text-white text-xs px-2.5 py-1.5 pointer-events-none">
                    {thaiTime(cur.minute)} · {cur.hits} request · {(cur.hits / 60).toFixed(2)} TPS
                </div>
            )}
        </div>
    );
}

function SpamList({ title, rows, unit, empty }) {
    return (
        <Card className="p-4">
            <div className="text-sm font-bold text-neutral-900">{title}</div>
            {rows.length === 0 ? (
                <div className="text-xs text-neutral-500 mt-2">{empty}</div>
            ) : (
                <ol className="mt-2 space-y-1.5">
                    {rows.map((r) => (
                        <li key={r.who} className="flex items-center justify-between text-sm">
                            <span className="font-mono text-neutral-700">{r.who}</span>
                            <span className="font-semibold text-neutral-900 tabular-nums">{r.count} {unit}</span>
                        </li>
                    ))}
                </ol>
            )}
        </Card>
    );
}

export default function Dashboard({ cards, tps, spam, proofs, filter, generated_at }) {
    const go = (status) => router.get(route('backoffice.dashboard'), status === 'all' ? {} : { status }, { preserveScroll: true, preserveState: true });

    return (
        <StealthTradeLayout>
            <Head title="Dashboard หลังบ้าน" />
            <div className="mx-auto w-full max-w-5xl px-4 py-6 space-y-6 text-neutral-900">
                <div className="flex items-end justify-between gap-3 flex-wrap">
                    <div>
                        <Mono className="text-neutral-500">BACKOFFICE · PROOF STOCK</Mono>
                        <h1 className="text-[26px] font-bold mt-1">Dashboard หลังบ้าน</h1>
                        <p className="text-sm text-neutral-500 mt-0.5">ร้านและผู้ซื้อแสดงเป็นรหัสนิรนาม · อัปเดต {thaiTime(generated_at)}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => router.reload({ preserveScroll: true })}
                        className="h-10 px-4 rounded-full border border-[#d6d6d6] bg-white text-sm font-semibold flex items-center gap-1.5 hover:border-neutral-500"
                    >
                        <Icon name="refresh" size={18} /> รีเฟรช
                    </button>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <Stat
                        label="proof รอคนตรวจ"
                        value={num(cards.proofs_pending)}
                        sub={cards.oldest_wait_hours !== null ? `คิวที่รอนานสุด ${cards.oldest_wait_hours} ชม.` : 'ไม่มีคิวค้าง'}
                        href={route('verifier.proofs.index')}
                    />
                    <Stat label="ผลรอปล่อยรอบถัดไป" value={num(cards.release_pending)} sub="ปล่อยรอบ 09:00 และ 21:00" />
                    <Stat label="ธุรกรรมวันนี้" value={num(cards.orders_today)} sub={`฿${num(cards.orders_today_total)}`} />
                    <Stat label="ธุรกรรม 7 วัน" value={num(cards.orders_7d)} sub={`฿${num(cards.orders_7d_total)}`} />
                    <Stat
                        label="สินค้าพร้อมขาย"
                        value={num(cards.stock_available)}
                        sub={`ค้างเกิน ${cards.stale_days} วัน ${num(cards.stock_stale)} · พิสูจน์แล้ว ${num(cards.stock_proofed)}`}
                    />
                    <Stat label="ผู้ซื้อ / ผู้ขาย" value={`${num(cards.buyers)} / ${num(cards.sellers)}`} sub={`ผู้ใช้ทั้งหมด ${num(cards.users)} บัญชี`} />
                    <Stat
                        label="challenge วันนี้"
                        value={num(cards.challenges_today)}
                        sub={cards.challenge_pass_percent_30d !== null ? `ผ่าน ${cards.challenge_pass_percent_30d}% (30 วัน)` : 'ยังไม่มีผล 30 วัน'}
                    />
                    <Stat label="Flag รอ Supervisor" value={num(cards.open_flags)} href={route('supervisor.index')} />
                </div>

                <Card className="p-5">
                    <div className="flex items-end justify-between gap-3 flex-wrap">
                        <div>
                            <div className="text-base font-bold">TPS · 1 ชั่วโมงล่าสุด</div>
                            <div className="text-xs text-neutral-500 mt-0.5">request ต่อนาที (นับทุกหน้าเว็บ)</div>
                        </div>
                        <div className="flex gap-5 text-sm">
                            <div><span className="text-neutral-500">เฉลี่ย</span> <span className="font-bold tabular-nums">{tps.avg_tps}</span> TPS</div>
                            <div><span className="text-neutral-500">สูงสุด</span> <span className="font-bold tabular-nums">{tps.peak_tps}</span> TPS</div>
                            <div><span className="text-neutral-500">รวม</span> <span className="font-bold tabular-nums">{num(tps.total)}</span> request</div>
                        </div>
                    </div>
                    <div className="mt-3">
                        <TpsChart tps={tps} />
                    </div>
                </Card>

                <div>
                    <div className="text-base font-bold mb-2">จับสแปม</div>
                    <div className="grid md:grid-cols-3 gap-3">
                        <SpamList title="ผู้ซื้อที่ challenge มากสุด · 1 ชม." rows={spam.challengers} unit="ครั้ง" empty="ไม่มี challenge ใน 1 ชม." />
                        <SpamList title="ร้านที่ลงสินค้ามากสุด · 24 ชม." rows={spam.listers} unit="ชิ้น" empty="ไม่มีสินค้าใหม่ใน 24 ชม." />
                        <SpamList title="บัญชีใหม่จาก IP เดียวกัน · 7 วัน" rows={spam.signups_per_ip} unit="บัญชี" empty="ไม่พบ IP ที่สมัครซ้ำ" />
                    </div>
                </div>

                <div>
                    <div className="flex items-center justify-between gap-3 flex-wrap mb-2">
                        <div className="text-base font-bold">ตาราง proof</div>
                        <div className="flex gap-1.5 flex-wrap">
                            {FILTERS.map(([key, label]) => (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => go(key)}
                                    className={`h-8 px-3 rounded-full text-xs font-semibold ${filter === key ? 'bg-[#0a0a0a] text-white' : 'bg-white border border-[#e2e2e2] text-neutral-700'}`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>
                    <Card className="overflow-x-auto">
                        <table className="w-full text-sm min-w-[760px]">
                            <thead className="bg-[#f6f6f6] text-xs text-neutral-500">
                                <tr>
                                    <th className="text-left font-semibold px-4 py-2">คำขอ</th>
                                    <th className="text-left font-semibold px-2 py-2">ร้าน</th>
                                    <th className="text-left font-semibold px-2 py-2">สินค้า</th>
                                    <th className="text-left font-semibold px-2 py-2">สถานะ</th>
                                    <th className="text-left font-semibold px-2 py-2">เหตุผล</th>
                                    <th className="text-right font-semibold px-2 py-2">คะแนนระบบ</th>
                                    <th className="text-right font-semibold px-4 py-2">คะแนนสุดท้าย</th>
                                </tr>
                            </thead>
                            <tbody>
                                {proofs.data.length === 0 && (
                                    <tr><td colSpan={7} className="px-4 py-8 text-center text-neutral-500">ไม่มีรายการ</td></tr>
                                )}
                                {proofs.data.map((p) => (
                                    <tr key={p.id} className="border-t border-[#eeeeee] align-top">
                                        <td className="px-4 py-2.5">
                                            <div className="font-mono text-xs font-semibold">{p.label}</div>
                                            <div className="text-[11px] text-neutral-500">{p.submitted_at ? `${thaiDate(p.submitted_at)} ${thaiTime(p.submitted_at)}` : ''}</div>
                                        </td>
                                        <td className="px-2 py-2.5 font-mono text-xs">{p.shop}</td>
                                        <td className="px-2 py-2.5 max-w-[200px] truncate">{p.item}</td>
                                        <td className="px-2 py-2.5">
                                            {STATUS[p.status] ?? p.status}
                                            <div className="text-[11px] text-neutral-500">{p.by_human ? 'คนตรวจ' : p.status === 'submitted' ? '' : 'ระบบตัดสิน'}</div>
                                        </td>
                                        <td className="px-2 py-2.5 max-w-[220px]">
                                            {p.reason ?? <span className="text-neutral-400">–</span>}
                                            {p.note && <div className="text-[11px] text-neutral-500 line-clamp-2">{p.note}</div>}
                                        </td>
                                        <td className="px-2 py-2.5 text-right tabular-nums">{p.auto_score !== null ? `${p.auto_score}%` : '–'}</td>
                                        <td className="px-4 py-2.5 text-right tabular-nums font-semibold">
                                            {p.final_score !== null ? `${p.final_score}%` : '–'}
                                            {p.overridden && <div className="text-[11px] font-normal text-neutral-500">override</div>}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                    {proofs.last_page > 1 && (
                        <div className="flex items-center justify-between mt-3 text-sm">
                            <span className="text-neutral-500">หน้า {proofs.current_page}/{proofs.last_page} · {proofs.total} รายการ</span>
                            <div className="flex gap-2">
                                {proofs.prev_page_url && <Link href={proofs.prev_page_url} preserveScroll className="h-9 px-4 rounded-full border border-[#d6d6d6] bg-white flex items-center">ก่อนหน้า</Link>}
                                {proofs.next_page_url && <Link href={proofs.next_page_url} preserveScroll className="h-9 px-4 rounded-full border border-[#d6d6d6] bg-white flex items-center">ถัดไป</Link>}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </StealthTradeLayout>
    );
}
