import { Link } from '@inertiajs/react';
import { useEffect, useState } from 'react';

/* ──────────────────────────────────────────────────────────────
 * ชุด UI ของ Proof Stock — ขาวดำล้วน
 * พื้น #f7f7f7 · การ์ดขาว ขอบ #e2e2e2 rounded-3xl · ปุ่มหลักดำ #0a0a0a ทรงแคปซูล สูง 52px
 * ไอคอน: Material Symbols (ชุดที่เว็บใช้อยู่)
 * ────────────────────────────────────────────────────────────── */

export function Icon({ name, className = '', fill = false, size = 20 }) {
    return (
        <span
            className={`material-symbols-outlined leading-none select-none ${className}`}
            style={{ fontSize: size, fontVariationSettings: fill ? "'FILL' 1" : undefined }}
            aria-hidden="true"
        >
            {name}
        </span>
    );
}

export function Card({ className = '', children }) {
    return <div className={`bg-white text-neutral-900 border border-[#e2e2e2] rounded-3xl ${className}`}>{children}</div>;
}

export function GrayBox({ icon, className = '', children }) {
    return (
        <div className={`bg-[#efefef] rounded-2xl px-4 py-3.5 text-sm text-neutral-600 flex gap-3 ${className}`}>
            {icon && <Icon name={icon} size={20} className="text-neutral-900 shrink-0 mt-px" />}
            <div className="min-w-0">{children}</div>
        </div>
    );
}

/** หัวข้อเล็กแบบ mono ตัวห่าง เช่น PROOF STOCK */
export function Mono({ className = '', children }) {
    return <div className={`font-mono text-[11px] font-semibold uppercase tracking-[0.18em] ${className}`}>{children}</div>;
}

/** รหัสยืนยัน mono ตัวหนา เช่น ST-7K4Q-29 */
export function Code({ className = '', children }) {
    return <span className={`font-mono font-bold tracking-wider ${className}`}>{children}</span>;
}

const BTN_BASE =
    'inline-flex items-center justify-center gap-2 h-[52px] px-6 rounded-full text-[15px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

export function PrimaryButton({ href, method, as, className = '', children, ...props }) {
    const cls = `${BTN_BASE} bg-[#0a0a0a] text-white hover:bg-black ${className}`;
    if (href) {
        return (
            <Link href={href} method={method} as={as} className={cls} {...props}>
                {children}
            </Link>
        );
    }
    return (
        <button type="button" className={cls} {...props}>
            {children}
        </button>
    );
}

export function SecondaryButton({ href, className = '', children, ...props }) {
    const cls = `${BTN_BASE} bg-white text-neutral-900 border border-[#d6d6d6] hover:border-neutral-500 ${className}`;
    if (href) {
        return (
            <Link href={href} className={cls} {...props}>
                {children}
            </Link>
        );
    }
    return (
        <button type="button" className={cls} {...props}>
            {children}
        </button>
    );
}

export function GrayButton({ href, className = '', children, ...props }) {
    const cls = `${BTN_BASE} bg-[#ececec] text-neutral-700 hover:bg-[#e2e2e2] ${className}`;
    if (href) {
        return (
            <Link href={href} className={cls} {...props}>
                {children}
            </Link>
        );
    }
    return (
        <button type="button" className={cls} {...props}>
            {children}
        </button>
    );
}

/** ป้ายสถานะพิสูจน์: unproven | pending | proofed */
export function ProofPill({ status, confidence, className = '' }) {
    if (status === 'proofed') {
        return (
            <span className={`inline-flex items-center gap-1 rounded-full bg-[#0a0a0a] text-white px-2.5 py-1 text-xs font-semibold ${className}`}>
                <Icon name="verified_user" size={14} fill />
                พิสูจน์แล้ว{confidence ? ` · ${confidence}%` : ''}
            </span>
        );
    }
    if (status === 'pending') {
        return (
            <span className={`inline-flex items-center gap-1 rounded-full bg-[#ececec] text-neutral-700 px-2.5 py-1 text-xs font-semibold ${className}`}>
                <Icon name="schedule" size={14} />
                รออนุมัติ
            </span>
        );
    }
    return (
        <span className={`inline-flex items-center gap-1 rounded-full bg-white border border-dashed border-neutral-400 text-neutral-600 px-2.5 py-1 text-xs font-semibold ${className}`}>
            ยังไม่พิสูจน์
        </span>
    );
}

/** สถานะภายใน (ฝั่งเจ้าของ) → สถานะสาธารณะ 3 แบบ */
export function publicStatus(internal) {
    if (internal === 'proofed') return 'proofed';
    if (internal === 'pending') return 'pending';
    return 'unproven';
}

/** แถบความมั่นใจ 5 ช่อง */
export function ConfidenceBar({ value = 0, dark = false, className = '' }) {
    const filled = Math.round((value ?? 0) / 20);
    return (
        <div className={`flex gap-1 ${className}`}>
            {[1, 2, 3, 4, 5].map((i) => (
                <div
                    key={i}
                    className={`h-1.5 flex-1 rounded-full ${
                        i <= filled ? (dark ? 'bg-white' : 'bg-[#0a0a0a]') : dark ? 'bg-white/20' : 'bg-[#e2e2e2]'
                    }`}
                />
            ))}
        </div>
    );
}

export function CheckRow({ ok = true, children, dark = false }) {
    return (
        <div className="flex items-start gap-2.5 text-sm">
            <span
                className={`mt-px w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                    ok ? (dark ? 'bg-white text-black' : 'bg-[#0a0a0a] text-white') : 'bg-[#e2e2e2] text-neutral-500'
                }`}
            >
                <Icon name={ok ? 'check' : 'close'} size={14} />
            </span>
            <span className={dark ? 'text-white/90' : 'text-neutral-800'}>{children}</span>
        </div>
    );
}

/** แถบดำบนสุด เช่น "✓ ลงขายสำเร็จ · ..." */
export function BlackBanner({ icon = 'check_circle', children }) {
    return (
        <div className="bg-[#0a0a0a] text-white rounded-2xl px-4 py-3 flex items-center gap-2.5 text-sm font-medium">
            <Icon name={icon} size={20} fill />
            <span className="min-w-0 truncate">{children}</span>
        </div>
    );
}

export function FlowContainer({ children, className = '' }) {
    return <div className={`mx-auto w-full max-w-[480px] px-4 py-6 space-y-4 text-neutral-900 ${className}`}>{children}</div>;
}

export function FlashError({ message }) {
    if (!message) return null;
    return (
        <div className="bg-white border border-neutral-900 rounded-2xl px-4 py-3 text-sm text-neutral-900 flex gap-2.5">
            <Icon name="error" size={20} />
            <span>{message}</span>
        </div>
    );
}

/** นับถอยหลังถึง deadline (ISO) คืน ms ที่เหลือ */
export function useCountdown(deadline) {
    const target = deadline ? new Date(deadline).getTime() : null;
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        if (!target) return undefined;
        const t = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(t);
    }, [target]);
    return target ? Math.max(0, target - now) : 0;
}

export function fmtHMS(ms) {
    const s = Math.floor(ms / 1000);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

/** 14/12/69 12:34:05 (พ.ศ. 2 หลัก) */
export function thaiStamp(date = new Date()) {
    const d = new Date(date);
    const pad = (n) => String(n).padStart(2, '0');
    const be = (d.getFullYear() + 543) % 100;
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${pad(be)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function thaiTime(date) {
    if (!date) return '';
    return new Date(date).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
}

export function thaiDate(date) {
    if (!date) return '';
    return new Date(date).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
}
