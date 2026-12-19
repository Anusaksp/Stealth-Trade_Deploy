import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import MarketHeader from '@/Components/MarketHeader';
import { Icon, ProofPill, fmtHMS, publicStatus, useCountdown } from '@/Components/Proof/ui';

function formatPrice(price) {
    return Number(price).toLocaleString('th-TH', { maximumFractionDigits: 2 });
}

const STATUS_LABEL = {
    available: { text: 'ขายอยู่', cls: 'bg-neutral-100 text-neutral-900' },
    reserved: { text: 'จองแล้ว', cls: 'bg-amber-50 text-amber-700' },
    sold: { text: 'ขายแล้ว', cls: 'bg-neutral-900 text-white' },
    closed: { text: 'ปิดประกาศ', cls: 'bg-neutral-100 text-neutral-500' },
    hidden: { text: 'ถูกซ่อน (Flag)', cls: 'bg-red-50 text-red-700' },
};

const PROOF_TABS = [
    { key: 'all', label: 'ทั้งหมด', count: 'all' },
    { key: 'unproven', label: 'ยังไม่พิสูจน์', count: 'unproven' },
    { key: 'pending', label: 'รออนุมัติ', count: 'pending' },
    { key: 'proofed', label: 'พิสูจน์แล้ว', count: 'proofed' },
];

function ChallengeAlert({ c }) {
    const left = useCountdown(c.expires_at);
    return (
        <Link
            href={route('seller.challenges.show', c.id)}
            className="flex items-center gap-3 bg-white border-[3px] border-neutral-900 rounded-2xl p-3.5 hover:bg-neutral-50"
        >
            <span className="w-10 h-10 rounded-full bg-neutral-900 text-white flex items-center justify-center shrink-0">
                <Icon name="casino" size={20} />
            </span>
            <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-neutral-900 truncate">ผู้ซื้อนิรนามชาเลนจ์ "{c.item_name}"</div>
                <div className="text-xs text-neutral-500 font-mono">#{c.label} · เหลือ {fmtHMS(left)}</div>
            </div>
            <span className="text-xs font-semibold text-neutral-900 shrink-0">ตอบ</span>
        </Link>
    );
}

const ORDER_STATUS = {
    pending_shipment: { label: 'ที่ต้องจัดส่ง', detail: 'รอร้านค้าจัดเตรียมสินค้า', cls: 'bg-amber-50 text-amber-700', next: 'ยืนยันจัดส่งแล้ว' },
    shipping: { label: 'ต้องได้รับ', detail: 'บริษัทขนส่งเข้ารับพัสดุเรียบร้อยแล้ว', cls: 'bg-blue-50 text-blue-700', next: 'ยืนยันส่งสำเร็จ' },
    completed: { label: 'สำเร็จแล้ว', detail: 'พัสดุถูกจัดส่งสำเร็จแล้ว', cls: 'bg-emerald-50 text-emerald-700', next: null },
};

function Row({ item }) {
    const { delete: destroy, processing: deleting } = useForm();
    const { setData, patch, processing: statusing } = useForm({ status: item.status });
    const cover = item.images?.[0]?.path;
    const status = STATUS_LABEL[item.status] ?? STATUS_LABEL.available;

    const setStatus = (s) => {
        setData('status', s);
        patch(route('account.items.status', item.id), { preserveScroll: true });
    };

    const statusBtn = (key, label) => {
        const active = item.status === key;
        return (
            <button
                type="button"
                disabled={statusing}
                onClick={() => setStatus(key)}
                className={`text-xs px-3 py-1.5 rounded-full border transition-colors disabled:opacity-50 ${
                    active
                        ? 'bg-neutral-900 text-white border-neutral-900'
                        : 'bg-white text-neutral-600 border-neutral-300 hover:border-neutral-500'
                }`}
            >
                {label}
            </button>
        );
    };

    return (
        <div className="bg-white rounded-2xl border border-neutral-200 p-4 flex items-start gap-4">
            <div className="w-20 h-20 rounded-xl overflow-hidden bg-neutral-100 shrink-0">
                {cover ? (
                    <img src={`/images/${cover}`} alt="" className="w-full h-full object-cover" />
                ) : (
                    <div className="w-full h-full flex items-center justify-center text-neutral-300 text-xs">ไม่มีรูป</div>
                )}
            </div>

            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                    <Link href={route('items.show', item.id)} className="font-semibold text-neutral-900 hover:underline">{item.name}</Link>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${status.cls}`}>{status.text}</span>
                    <ProofPill status={publicStatus(item.proof?.internal_status)} confidence={item.proof?.confidence} />
                </div>
                <div className="text-neutral-900 font-bold mt-0.5">฿{formatPrice(item.price)}</div>
                {item.item_type && <div className="text-xs text-neutral-400 mt-1">{item.item_type}</div>}
                {item.location && (
                    <div className="flex items-center gap-1 text-xs text-neutral-400 mt-0.5">
                        <span className="material-symbols-outlined text-[14px]">location_on</span>
                        {item.location}
                    </div>
                )}
            </div>

            <div className="flex flex-col items-end gap-2 shrink-0">
                {item.proof?.can_start && item.status === 'available' && (
                    <Link
                        href={route('items.proof.intro', item.id)}
                        className="flex items-center gap-1 text-xs font-semibold text-white bg-neutral-900 px-3.5 py-1.5 rounded-full hover:bg-black"
                    >
                        <Icon name="verified_user" size={15} /> พิสูจน์
                    </Link>
                )}
                {item.proof?.internal_status === 'pending' && (
                    <Link href={route('items.proof.review', item.id)} className="text-xs text-neutral-600 underline">ดูสถานะคำขอ</Link>
                )}
                <div className="flex gap-1.5">
                    {statusBtn('available', 'ขายอยู่')}
                    {statusBtn('sold', 'ขายแล้ว')}
                </div>
                <div className="flex gap-1.5">
                    <Link
                        href={route('items.edit', item.id)}
                        className="flex items-center gap-1 text-xs text-neutral-700 px-3 py-1.5 rounded-full border border-neutral-300 hover:border-neutral-500 transition-colors"
                    >
                        <span className="material-symbols-outlined text-[15px]">edit</span> แก้ไข
                    </Link>
                    <button
                        type="button"
                        disabled={deleting}
                        onClick={() => confirm('ลบสินค้านี้?') && destroy(route('items.destroy', item.id), { preserveScroll: true })}
                        className="flex items-center gap-1 text-xs text-red-500 px-3 py-1.5 rounded-full border border-neutral-200 hover:border-red-300 transition-colors disabled:opacity-50"
                    >
                        <span className="material-symbols-outlined text-[15px]">delete</span> ลบ
                    </button>
                </div>
            </div>
        </div>
    );
}

function SellingOrderRow({ order }) {
    const { patch, processing } = useForm();
    const s = ORDER_STATUS[order.status] ?? ORDER_STATUS.pending_shipment;

    return (
        <div className="bg-white rounded-2xl border border-neutral-200 p-4 flex items-start gap-4">
            <div className="w-16 h-16 rounded-xl overflow-hidden bg-neutral-100 shrink-0">
                {order.item_image ? (
                    <img src={`/images/${order.item_image}`} alt="" className="w-full h-full object-cover" />
                ) : (
                    <div className="w-full h-full flex items-center justify-center text-neutral-300 text-xs">ไม่มีรูป</div>
                )}
            </div>

            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-neutral-900">{order.item_name}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>
                </div>
                <div className="text-xs text-neutral-400 mt-1">{order.order_number}</div>
                <div className="text-xs text-neutral-500 mt-0.5">ผู้ซื้อ: {order.buyer_name}</div>
                <div className="text-xs text-neutral-400 mt-0.5">{s.detail}</div>
            </div>

            <div className="flex flex-col items-end gap-2 shrink-0">
                <div className="font-bold text-neutral-900 text-sm">฿{formatPrice(order.total)}</div>
                {s.next ? (
                    <button
                        type="button"
                        disabled={processing}
                        onClick={() => patch(route('orders.advance', order.id), {}, { preserveScroll: true })}
                        className="text-xs px-3 py-1.5 rounded-full border border-neutral-300 text-neutral-700 hover:border-neutral-500 transition-colors disabled:opacity-50"
                    >
                        {s.next}
                    </button>
                ) : (
                    <span className="text-xs text-emerald-600">✓ เสร็จสิ้น</span>
                )}
            </div>
        </div>
    );
}

function StandingCard({ standing }) {
    if (!standing || (!standing.notice && standing.active_strikes === 0)) return null;

    return (
        <div className={`rounded-2xl p-4 mb-3 flex gap-3 ${standing.notice ? 'bg-[#0a0a0a] text-white' : 'bg-white border border-neutral-200'}`}>
            <Icon name={standing.notice ? 'gavel' : 'info'} size={22} className="shrink-0" />
            <div className="text-sm">
                {standing.notice && <div className="font-semibold">{standing.notice}</div>}
                <div className={standing.notice ? 'text-white/70 mt-0.5' : 'text-neutral-600'}>
                    strike ที่นับอยู่ {standing.active_strikes}/{standing.ban_at} (นับย้อนหลัง {standing.window_days} วัน) ·{' '}
                    <Link href="/about/policy" className="underline underline-offset-2">อ่าน Policy และวิธีอุทธรณ์</Link>
                </div>
            </div>
        </div>
    );
}

/** สถิติร้านของตัวเอง (1 ปี) */
function SellerStatsCard({ stats }) {
    if (!stats || (stats.proofs_submitted === 0 && stats.challenges === 0)) return null;
    const cells = [
        { k: 'proof ส่ง / ผ่าน / ตีกลับ', v: `${stats.proofs_submitted} / ${stats.proofs_approved} / ${stats.proofs_returned}` },
        { k: 'ความมั่นใจเฉลี่ย', v: stats.avg_confidence !== null ? `${stats.avg_confidence}%` : '–' },
        { k: 'ตอบ challenge ทันเวลา', v: stats.on_time_percent !== null ? `${stats.on_time_percent}% (${stats.challenges} ครั้ง)` : '–' },
        { k: 'เวลาตอบเฉลี่ย', v: stats.avg_response_minutes !== null ? `${stats.avg_response_minutes} นาที` : '–' },
    ];

    return (
        <div className="bg-white border border-neutral-200 rounded-2xl p-4 mb-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-400">สถิติร้านของคุณ · 1 ปี</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-2">
                {cells.map((c) => (
                    <div key={c.k}>
                        <div className="text-xs text-neutral-500">{c.k}</div>
                        <div className="text-sm font-bold text-neutral-900 mt-0.5">{c.v}</div>
                    </div>
                ))}
            </div>
            {stats.proofs_flagged > 0 && <div className="text-xs text-neutral-500 mt-2">ถูก Flag {stats.proofs_flagged} ครั้ง</div>}
        </div>
    );
}

export default function Items({ items, counts, myItemCount, sellingOrders, pendingChallenges = [], reviewQueueCount = null, unprovenCount = 0, standing = null, sellerStats = null }) {
    const { flash } = usePage().props;
    const list = items?.data ?? [];
    const [tab, setTab] = useState('items');
    const [filter, setFilter] = useState('all');
    const [proofTab, setProofTab] = useState('all');
    const filtered = list
        .filter((i) => filter === 'all' || i.status === filter)
        .filter((i) => proofTab === 'all' || publicStatus(i.proof?.internal_status) === proofTab);

    const chips = [
        { key: 'all', label: `ทั้งหมด (${counts?.all ?? 0})` },
        { key: 'available', label: `ขายอยู่ (${counts?.available ?? 0})` },
        { key: 'sold', label: `ขายแล้ว (${counts?.sold ?? 0})` },
    ];

    return (
        <StealthTradeLayout>
            <Head title="สินค้าของฉัน" />

            <div className="mx-auto w-full max-w-6xl px-4 py-6">
                <MarketHeader active="mine" myItemCount={myItemCount} />

                {flash?.error && (
                    <div className="rounded-2xl bg-red-50 text-red-700 text-sm px-4 py-3 mb-3 flex gap-2">
                        <Icon name="error" size={18} /> {flash.error}
                    </div>
                )}

                <StandingCard standing={standing} />
                <SellerStatsCard stats={sellerStats} />

                {reviewQueueCount !== null && (
                    <Link
                        href={route('verifier.proofs.index')}
                        className="flex items-center gap-3 bg-white border border-neutral-200 rounded-2xl p-3.5 mb-3 hover:border-neutral-400"
                    >
                        <Icon name="admin_panel_settings" size={22} />
                        <span className="text-sm font-semibold text-neutral-900 flex-1">คิวตรวจ proof (Stock Verifier)</span>
                        <span className="font-mono text-sm font-bold">{reviewQueueCount}</span>
                        <Icon name="chevron_right" size={20} className="text-neutral-400" />
                    </Link>
                )}

                {pendingChallenges.length > 0 && (
                    <div className="space-y-2 mb-3">
                        {pendingChallenges.map((c) => <ChallengeAlert key={c.id} c={c} />)}
                    </div>
                )}

                {unprovenCount > 0 && (
                    <div className="bg-neutral-900 text-white rounded-2xl px-4 py-3.5 mb-6 flex items-center gap-3">
                        <Icon name="verified_user" size={22} />
                        <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold">สินค้า {unprovenCount} รายการยังไม่ได้พิสูจน์</div>
                            <div className="text-xs text-white/60">พิสูจน์บนมือถือ ใช้เวลาประมาณ 5 นาที · ผู้ซื้อมั่นใจขึ้น</div>
                        </div>
                        <button
                            type="button"
                            onClick={() => { setTab('items'); setProofTab('unproven'); }}
                            className="text-xs font-semibold bg-white text-neutral-900 rounded-full px-3.5 py-1.5 shrink-0"
                        >
                            ดูรายการ
                        </button>
                    </div>
                )}

                {/* Sub tabs */}
                <div className="inline-flex items-center gap-1 bg-neutral-100 rounded-full p-1 mb-6">
                    <button
                        type="button"
                        onClick={() => setTab('items')}
                        className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                            tab === 'items' ? 'bg-white text-neutral-900 shadow-sm border border-neutral-200' : 'text-neutral-500 hover:text-neutral-900'
                        }`}
                    >
                        สินค้าของฉัน
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab('selling')}
                        className={`px-4 py-2 rounded-full text-sm font-medium transition-colors flex items-center gap-1.5 ${
                            tab === 'selling' ? 'bg-white text-neutral-900 shadow-sm border border-neutral-200' : 'text-neutral-500 hover:text-neutral-900'
                        }`}
                    >
                        คำสั่งซื้อที่ขาย
                        {sellingOrders?.length > 0 && (
                            <span className="bg-neutral-900 text-white text-[11px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 leading-none">
                                {sellingOrders.length}
                            </span>
                        )}
                    </button>
                </div>

                {tab === 'items' ? (
                    <>
                        <div className="flex items-end justify-between mb-4">
                            <div>
                                <div className="text-[11px] font-semibold uppercase tracking-[0.15em] text-neutral-400">
                                    Inventory Management
                                </div>
                                <h2 className="text-lg font-bold text-neutral-900 mt-0.5">สินค้าของฉัน ({counts?.all ?? 0})</h2>
                            </div>
                            <Link
                                href={route('items.create')}
                                className="px-4 py-2 bg-neutral-900 hover:bg-black text-white text-sm font-semibold rounded-full transition-colors"
                            >
                                + ขายสินค้า
                            </Link>
                        </div>

                        <div className="inline-flex items-center gap-1 bg-neutral-100 rounded-full p-1 mb-3 max-w-full overflow-x-auto">
                            {PROOF_TABS.map((t) => (
                                <button
                                    key={t.key}
                                    type="button"
                                    onClick={() => setProofTab(t.key)}
                                    className={`shrink-0 px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors ${
                                        proofTab === t.key ? 'bg-white text-neutral-900 shadow-sm border border-neutral-200' : 'text-neutral-500 hover:text-neutral-900'
                                    }`}
                                >
                                    {t.label} ({counts?.[t.count] ?? 0})
                                </button>
                            ))}
                        </div>

                        <div className="flex gap-2 mb-4 flex-wrap">
                            {chips.map((c) => (
                                <button
                                    key={c.key}
                                    type="button"
                                    onClick={() => setFilter(c.key)}
                                    className={`text-sm px-3.5 py-1.5 rounded-full border transition-colors ${
                                        filter === c.key
                                            ? 'bg-neutral-900 text-white border-neutral-900'
                                            : 'bg-white text-neutral-600 border-neutral-300 hover:border-neutral-500'
                                    }`}
                                >
                                    {c.label}
                                </button>
                            ))}
                        </div>

                        {filtered.length === 0 ? (
                            <div className="bg-white rounded-2xl border border-neutral-200 p-16 text-center text-neutral-400">
                                ยังไม่มีสินค้า
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {filtered.map((item) => (
                                    <Row key={item.id} item={item} />
                                ))}
                            </div>
                        )}
                    </>
                ) : (
                    <>
                        <div className="flex items-end justify-between mb-4">
                            <div>
                                <div className="text-[11px] font-semibold uppercase tracking-[0.15em] text-neutral-400">
                                    Order Management
                                </div>
                                <h2 className="text-lg font-bold text-neutral-900 mt-0.5">คำสั่งซื้อที่ขาย ({sellingOrders?.length ?? 0})</h2>
                            </div>
                        </div>

                        {sellingOrders?.length === 0 ? (
                            <div className="bg-white rounded-2xl border border-neutral-200 p-16 text-center text-neutral-400">
                                ยังไม่มีคำสั่งซื้อที่ขาย
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {sellingOrders.map((o) => (
                                    <SellingOrderRow key={o.id} order={o} />
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>
        </StealthTradeLayout>
    );
}
