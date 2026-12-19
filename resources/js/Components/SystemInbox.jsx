import { Link, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import { useEffect, useRef, useState } from 'react';

/**
 * กล่องข้อความของระบบ (header) — ข้อมูลจากระบบเท่านั้น ไม่มีข้อความจากผู้ใช้อื่น
 * แท็บ:
 *   แจ้งเตือน         — แจ้งเตือนอัตโนมัติ (ผลตรวจพิสูจน์ ป้ายหลุด ฯลฯ)
 *   ชาเลนจ์ที่ส่ง      — ฝั่งผู้ซื้อ: สถานะชาเลนจ์ที่ฉันส่งไป (ผู้ขายเป็นชื่อร้าน/นามแฝง)
 *   ชาเลนจ์ที่ได้รับ    — ฝั่งผู้ขาย: ชาเลนจ์ที่ส่งมาถึงฉัน (ผู้ซื้อเป็น "ผู้ซื้อนิรนาม" เสมอ)
 * ชาเลนจ์หายไปเองหลังมีผล 24 ชม. ตามกฎการลบอัตโนมัติ
 */

const KIND_ICON = {
    challenge_received: 'casino',
    challenge_result: 'task_alt',
    proof_reviewed: 'verified_user',
    proof_revoked: 'gpp_bad',
    strike: 'gavel',
    shop_held: 'pause_circle',
    flag_dismissed: 'task_alt',
    challenge_answered: 'rate_review',
    challenge_reported: 'pause_circle',
    challenge_rejected: 'block',
};

const SENT_STATUS = {
    queued: { text: 'อยู่ในคิว · รอส่งให้ผู้ขาย', icon: 'schedule' },
    pending: { text: 'รอผู้ขายตอบ', icon: 'hourglass_top' },
    reported: { text: 'Supervisor กำลังตรวจคำขอ · เวลาหยุดนับ', icon: 'pause_circle' },
    answered: { text: 'ผู้ขายตอบแล้ว · ดูรูปแล้วยืนยัน', icon: 'rate_review', strong: true },
    rejected: { text: 'คำขอถูกยกเลิก (ไม่เหมาะสม)', icon: 'block' },
    passed: { text: 'ผ่าน · ผู้ขายยังมีของ', icon: 'task_alt', strong: true },
    failed: { text: 'ไม่ผ่าน · ส่งให้ Supervisor ดู', icon: 'report' },
    expired: { text: 'หมดเวลา · ได้สิทธิ์คืน', icon: 'timer_off' },
    withdrawn: { text: 'ผู้ขายแจ้งไม่มีของ · ปิดประกาศ', icon: 'inventory' },
};

const RECEIVED_STATUS = {
    pending: { text: 'ต้องตอบ', icon: 'photo_camera', strong: true },
    reported: { text: 'รอ Supervisor ตรวจคำขอ · เวลาหยุดนับ', icon: 'pause_circle' },
    answered: { text: 'ตอบแล้ว · รอผู้ซื้อยืนยัน', icon: 'rate_review' },
    rejected: { text: 'ยกเลิก · คำขอไม่เหมาะสม', icon: 'block' },
    passed: { text: 'ตอบแล้ว · ผ่าน', icon: 'task_alt' },
    failed: { text: 'ไม่ผ่าน · รอ Supervisor', icon: 'report' },
    expired: { text: 'ไม่ได้ตอบ · นับพลาด 1 ครั้ง', icon: 'timer_off' },
    withdrawn: { text: 'ปิดประกาศแล้ว', icon: 'inventory' },
};

const POLL_MS = 60000;
const JSON_HEADERS = { headers: { Accept: 'application/json' } };
const EMPTY = { unread: 0, items: [], challenges: { sent: [], received: [] } };

const isInbox = (d) => d && typeof d === 'object' && Array.isArray(d.items) && typeof d.unread === 'number';
const normalize = (d) => ({ ...EMPTY, ...d, challenges: { ...EMPTY.challenges, ...(d?.challenges ?? {}) } });

function timeAgo(iso) {
    if (!iso) return '';
    const diff = (new Date(iso).getTime() - Date.now()) / 1000;
    const rtf = new Intl.RelativeTimeFormat('th', { numeric: 'auto' });
    const abs = Math.abs(diff);
    if (abs < 60) return 'เมื่อสักครู่';
    if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
    if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
    return rtf.format(Math.round(diff / 86400), 'day');
}

function fmtLeft(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

/** นาฬิกากลางของ dropdown (tick ทุกวินาทีเฉพาะตอนเปิด) */
function useNow(active) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        if (!active) return undefined;
        setNow(Date.now());
        const t = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(t);
    }, [active]);
    return now;
}

function ChallengeRow({ c, statusMap, now, onGo, i = 0 }) {
    const pending = c.status === 'pending';
    const left = new Date(c.expires_at).getTime() - now;
    const st = statusMap[c.status] ?? statusMap.pending;

    return (
        <li style={{ '--i': i }}>
            <Link
                href={c.url}
                onClick={onGo}
                className={`w-full text-left px-4 py-3 flex gap-3 hover:bg-neutral-50 transition-colors ${pending ? 'bg-neutral-50/70' : ''}`}
            >
                <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        st.strong ? 'bg-neutral-900 text-white' : 'bg-neutral-100 text-neutral-600'
                    } ${pending ? 'si-pulse' : ''}`}
                >
                    <span className="material-symbols-outlined text-[17px]">{st.icon}</span>
                </span>
                <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-neutral-400">#{c.label}</span>
                        {pending && left > 0 && (
                            <span className="font-mono text-[11px] font-bold text-neutral-900 shrink-0">เหลือ {fmtLeft(left)}</span>
                        )}
                    </span>
                    <span className="block text-sm font-medium text-neutral-900 truncate">{c.item_name}</span>
                    <span className="block text-xs text-neutral-600 mt-0.5">
                        {st.text}
                        <span className="text-neutral-400"> · {c.counterpart}</span>
                    </span>
                    {!pending && c.result_visible_until && (
                        <span className="block text-[11px] text-neutral-400 mt-0.5">
                            ลบอัตโนมัติใน {fmtLeft(new Date(c.result_visible_until).getTime() - now)}
                        </span>
                    )}
                </span>
            </Link>
        </li>
    );
}

function Empty({ icon, text }) {
    return (
        <div className="px-4 py-10 text-center si-fade">
            <span className="material-symbols-outlined text-[28px] text-neutral-300">{icon}</span>
            <div className="text-sm text-neutral-400 mt-1">{text}</div>
        </div>
    );
}

export default function SystemInbox() {
    const { systemInbox } = usePage().props;
    const [inbox, setInbox] = useState(isInbox(systemInbox) ? normalize(systemInbox) : EMPTY);
    const [open, setOpen] = useState(false);
    const [view, setView] = useState('menu'); // menu | system | sent | received
    const [dir, setDir] = useState('forward'); // ทิศทางสไลด์ระหว่างหน้า
    const [closing, setClosing] = useState(false);
    const [ringing, setRinging] = useState(false);
    const closeTimer = useRef(null);
    const prevBadge = useRef(null);
    const [busy, setBusy] = useState(false);
    const now = useNow(open);

    const sent = inbox.challenges.sent;
    const received = inbox.challenges.received;
    const receivedPending = received.filter((c) => c.status === 'pending').length;
    const sentPending = sent.filter((c) => c.status === 'pending').length;

    const refresh = () =>
        axios.get(route('notifications.index'), JSON_HEADERS)
            .then(({ data }) => isInbox(data) && setInbox(normalize(data)))
            .catch(() => {});

    // ข้อมูลใหม่จากการเปลี่ยนหน้า (Inertia shared prop)
    useEffect(() => {
        if (isInbox(systemInbox)) setInbox(normalize(systemInbox));
    }, [systemInbox]);

    // ดึงข้อมูลใหม่ทุก 60 วินาที ขณะแท็บเปิดอยู่ (ไม่ใช้ router.reload เพื่อไม่กวนฟอร์มที่กรอกอยู่)
    useEffect(() => {
        const t = setInterval(() => document.visibilityState === 'visible' && refresh(), POLL_MS);
        return () => clearInterval(t);
    }, []);

    useEffect(() => {
        if (!open) return undefined;
        // Esc: ย้อนกลับเมนูก่อน แล้วค่อยปิด
        const onKey = (e) => {
            if (e.key !== 'Escape') return;
            if (viewRef.current === 'menu') close();
            else go('menu');
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open]);

    const viewRef = useRef(view);
    viewRef.current = view;

    // ปิดแบบมีโมชั่น: เล่นแอนิเมชันออกก่อนแล้วค่อยถอดออกจากหน้า
    const close = () => {
        if (closeTimer.current) return;
        setClosing(true);
        closeTimer.current = setTimeout(() => {
            setOpen(false);
            setClosing(false);
            closeTimer.current = null;
        }, 140);
    };
    useEffect(() => () => clearTimeout(closeTimer.current), []);

    const go = (next) => {
        setDir(next === 'menu' ? 'back' : 'forward');
        setView(next);
    };

    const toggle = () => {
        if (open && !closing) return close();
        if (!open) {
            setView('menu');
            setDir('forward');
            refresh();
            setOpen(true);
        }
    };

    const openItem = async (n) => {
        if (busy) return;
        setBusy(true);
        try {
            const { data } = await axios.post(route('notifications.open', n.id), {}, JSON_HEADERS);
            setInbox((prev) => ({
                ...prev,
                unread: Math.max(0, prev.unread - (n.read ? 0 : 1)),
                items: prev.items.map((x) => (x.id === n.id ? { ...x, read: true } : x)),
            }));
            close();
            if (data?.url) router.visit(data.url);
        } catch {
            refresh(); // ข้อความถูกลบไปแล้ว (เช่น ผลชาเลนจ์เกิน 24 ชม.)
        } finally {
            setBusy(false);
        }
    };

    const readAll = async () => {
        try {
            const { data } = await axios.post(route('notifications.readAll'), {}, JSON_HEADERS);
            if (isInbox(data)) setInbox(normalize(data));
        } catch {
            // รอบ poll ถัดไปจะดึงใหม่
        }
    };

    const unread = inbox.unread ?? 0;
    // ป้ายบนกระดิ่ง: แจ้งเตือนที่ยังไม่อ่าน หรือมีชาเลนจ์ที่ต้องตอบ
    const badge = Math.max(unread, receivedPending);

    useEffect(() => {
        if (prevBadge.current === null ? badge > 0 : badge > prevBadge.current) {
            setRinging(true);
            const t = setTimeout(() => setRinging(false), 950);
            prevBadge.current = badge;
            return () => clearTimeout(t);
        }
        prevBadge.current = badge;
        return undefined;
    }, [badge]);

    const sections = [
        { key: 'system', icon: 'notifications', label: 'แจ้งเตือน', hint: 'ผลตรวจพิสูจน์ · สถานะป้าย', count: unread, total: inbox.items.length },
        { key: 'sent', icon: 'send', label: 'ชาเลนจ์ที่ส่ง', hint: 'ฝั่งผู้ซื้อ · สถานะที่คุณส่งไป', count: sentPending, total: sent.length },
        { key: 'received', icon: 'move_to_inbox', label: 'ชาเลนจ์ที่ได้รับ', hint: 'ฝั่งผู้ขาย · ต้องตอบใน 5 ชม.', count: receivedPending, total: received.length },
    ];
    const current = sections.find((x) => x.key === view);

    return (
        <div className="relative">
            <button
                type="button"
                onClick={toggle}
                title="ข้อความจากระบบ"
                aria-label={badge > 0 ? `ข้อความจากระบบ ${badge} รายการใหม่` : 'ข้อความจากระบบ'}
                aria-expanded={open}
                className={`si-bell relative w-9 h-9 rounded-full border border-neutral-200 bg-neutral-100 flex items-center justify-center text-neutral-600 hover:border-neutral-400 hover:text-neutral-900 ${
                    ringing ? 'is-ringing' : ''
                } ${open && !closing ? 'border-neutral-400 text-neutral-900' : ''}`}
            >
                <span className="si-bell-icon material-symbols-outlined text-[20px]" style={badge > 0 ? { fontVariationSettings: "'FILL' 1" } : undefined}>
                    notifications
                </span>
                {badge > 0 && (
                    <span
                        key={badge}
                        className="si-badge absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-neutral-900 text-white text-[10px] font-bold leading-[18px] text-center ring-2 ring-white"
                    >
                        {badge > 99 ? '99+' : badge}
                    </span>
                )}
            </button>

            {open && (
                <>
                    <div className="fixed inset-0 z-10" onClick={close} />
                    <div
                        className={`si-panel absolute right-0 top-full mt-2 z-20 rounded-xl border border-neutral-200 bg-white text-neutral-900 shadow-lg overflow-hidden ${
                            view === 'menu' ? 'w-64' : 'w-[min(22rem,calc(100vw-1.5rem))]'
                        } ${closing ? 'is-closing' : ''}`}
                    >
                        <div key={view} className={dir === 'back' ? 'si-view-back' : 'si-view-forward'}>
                        {view === 'menu' ? (
                            /* หน้าแรก: เมนูแบ่งหมวด — สไตล์เดียวกับเมนูโปรไฟล์ */
                            <div className="py-1.5 si-stagger">
                                <div className="px-4 py-2 border-b border-neutral-100">
                                    <div className="text-sm font-semibold text-neutral-900">ข้อความจากระบบ</div>
                                    <div className="text-xs text-neutral-400">จากระบบเท่านั้น · ไม่มีข้อความจากผู้ใช้อื่น</div>
                                </div>
                                {sections.map((sec, i) => (
                                    <div key={sec.key} style={{ '--i': i + 1 }}>
                                        {i === 1 && <div className="border-t border-neutral-100 my-1.5" />}
                                        <button
                                            type="button"
                                            onClick={() => go(sec.key)}
                                            className="si-row w-full flex items-center gap-2.5 px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-50 text-left"
                                        >
                                            <span className="si-row-icon material-symbols-outlined text-[18px]">{sec.icon}</span>
                                            <span className="flex-1 min-w-0">
                                                <span className="block">{sec.label}</span>
                                                <span className="block text-[11px] text-neutral-400 leading-tight">{sec.hint}</span>
                                            </span>
                                            {sec.count > 0 && (
                                                <span key={sec.count} className="si-badge min-w-[20px] h-5 px-1.5 rounded-full bg-neutral-900 text-white text-[11px] font-bold leading-5 text-center">
                                                    {sec.count}
                                                </span>
                                            )}
                                            <span className="si-chevron material-symbols-outlined text-[18px] text-neutral-300">chevron_right</span>
                                        </button>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            /* หน้ารายการ: ปุ่มย้อนกลับ + หัวข้อ */
                            <>
                                <div className="flex items-center gap-1 pl-2 pr-4 py-2.5 border-b border-neutral-100">
                                    <button
                                        type="button"
                                        onClick={() => go('menu')}
                                        aria-label="กลับ"
                                        className="si-back w-8 h-8 rounded-full flex items-center justify-center text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                                    >
                                        <span className="material-symbols-outlined text-[20px]">chevron_left</span>
                                    </button>
                                    <span className="material-symbols-outlined text-[18px] text-neutral-700">{current.icon}</span>
                                    <span className="ml-1.5 text-sm font-semibold text-neutral-900 flex-1">{current.label}</span>
                                    {view === 'system' && unread > 0 && (
                                        <button type="button" onClick={readAll} className="text-xs font-medium text-neutral-500 hover:text-neutral-900">
                                            อ่านทั้งหมด
                                        </button>
                                    )}
                                </div>

                                <div className="max-h-[60vh] overflow-y-auto">
                                    {view === 'system' &&
                                        (inbox.items.length === 0 ? (
                                            <Empty icon="notifications_off" text="ยังไม่มีแจ้งเตือน" />
                                        ) : (
                                            <ul className="divide-y divide-neutral-100 si-stagger">
                                                {inbox.items.map((n, i) => (
                                                    <li key={n.id} style={{ '--i': i }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => openItem(n)}
                                                            className={`w-full text-left px-4 py-3 flex gap-3 hover:bg-neutral-50 transition-colors ${n.read ? '' : 'bg-neutral-50/70'}`}
                                                        >
                                                            <span
                                                                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                                                                    n.read ? 'bg-neutral-100 text-neutral-500' : 'bg-neutral-900 text-white'
                                                                }`}
                                                            >
                                                                <span className="material-symbols-outlined text-[17px]">{KIND_ICON[n.kind] ?? 'info'}</span>
                                                            </span>
                                                            <span className="min-w-0 flex-1">
                                                                <span className={`block text-sm leading-snug ${n.read ? 'text-neutral-600' : 'text-neutral-900 font-medium'}`}>
                                                                    {n.message}
                                                                </span>
                                                                <span className="block text-[11px] text-neutral-400 mt-1">{timeAgo(n.created_at)}</span>
                                                            </span>
                                                            {!n.read && <span className="w-2 h-2 rounded-full bg-neutral-900 mt-1.5 shrink-0" />}
                                                        </button>
                                                    </li>
                                                ))}
                                            </ul>
                                        ))}

                                    {view === 'sent' &&
                                        (sent.length === 0 ? (
                                            <Empty icon="send" text="ยังไม่มีชาเลนจ์ที่คุณส่ง" />
                                        ) : (
                                            <>
                                                <div className="px-4 py-2 text-[11px] text-neutral-400 bg-neutral-50 si-fade">ผลเห็นเฉพาะคุณ · ลบอัตโนมัติหลังมีผล 24 ชม.</div>
                                                <ul className="divide-y divide-neutral-100 si-stagger">
                                                    {sent.map((c, i) => (
                                                        <ChallengeRow key={c.id} i={i} c={c} statusMap={SENT_STATUS} now={now} onGo={close} />
                                                    ))}
                                                </ul>
                                            </>
                                        ))}

                                    {view === 'received' &&
                                        (received.length === 0 ? (
                                            <Empty icon="move_to_inbox" text="ยังไม่มีชาเลนจ์ส่งมาถึงคุณ" />
                                        ) : (
                                            <>
                                                <div className="px-4 py-2 text-[11px] text-neutral-400 bg-neutral-50 si-fade">ผู้ส่งเป็น "ผู้ซื้อนิรนาม" เสมอ · ไม่ตอบใน 5 ชม. นับเป็นพลาด</div>
                                                <ul className="divide-y divide-neutral-100 si-stagger">
                                                    {received.map((c, i) => (
                                                        <ChallengeRow key={c.id} i={i} c={c} statusMap={RECEIVED_STATUS} now={now} onGo={close} />
                                                    ))}
                                                </ul>
                                            </>
                                        ))}
                                </div>
                            </>
                        )}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
