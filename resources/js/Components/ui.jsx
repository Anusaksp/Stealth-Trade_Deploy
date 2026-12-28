import { Link, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Clock, ImageOff, Search, ShieldCheck, X } from 'lucide-react';
import { baht } from '@/utils/constants';

export const cx = (...c) => c.filter(Boolean).join(' ');

const BTN = {
    primary: 'bg-neutral-950 text-white hover:bg-neutral-800 disabled:bg-neutral-300 disabled:text-neutral-500',
    outline: 'bg-white text-neutral-950 border border-neutral-200 hover:border-neutral-400 disabled:opacity-50',
    ghost: 'text-neutral-600 hover:text-neutral-950 disabled:opacity-50',
};

/** ปุ่มทรงแคปซูล ใช้เป็นลิงก์ได้เมื่อส่ง href */
export function Btn({ variant = 'primary', size = 'md', className, href, children, ...p }) {
    const cls = cx(
        'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950',
        size === 'sm' ? 'min-h-[36px] px-4 text-[13px]' : 'min-h-[46px] px-6 text-[15px]',
        BTN[variant], className,
    );
    return href ? <Link href={href} className={cls} {...p}>{children}</Link> : <button type="button" className={cls} {...p}>{children}</button>;
}

export const Card = ({ className, children, ...p }) => (
    <section className={cx('rounded-2xl border border-neutral-200/80 bg-white p-4 sm:p-5', className)} {...p}>{children}</section>
);

export const Eyebrow = ({ children, className }) => (
    <div className={cx('font-label text-[11px] uppercase tracking-[0.16em] text-neutral-500', className)}>{children}</div>
);

export const Chip = ({ active, className, children, ...p }) => (
    <button
        type="button"
        aria-pressed={!!active}
        className={cx('inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 py-2 text-[13px] font-medium transition-colors',
            active ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-neutral-200 bg-white text-neutral-900 hover:border-neutral-400', className)}
        {...p}
    >
        {children}
    </button>
);

/** แถวชิปเลื่อนแนวนอนบนมือถือ */
export const ChipRow = ({ children, className }) => (
    <div className={cx('no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0', className)}>{children}</div>
);

const TAGS = {
    green: 'bg-emerald-100 text-emerald-900', amber: 'bg-amber-100 text-amber-900',
    red: 'bg-red-100 text-red-800', gray: 'bg-neutral-100 text-neutral-700', black: 'bg-neutral-950 text-white',
};
export const Tag = ({ tone = 'gray', children, className }) => (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold', TAGS[tone], className)}>{children}</span>
);

export function ProofBadge({ item, className }) {
    if (item.proof_status === 'verified') {
        return <Tag tone="black" className={className}><ShieldCheck size={13} /> พิสูจน์แล้ว {item.proof_score}%</Tag>;
    }
    if (item.proof_status === 'pending') {
        return <Tag className={className}><Clock size={13} /> กำลังตรวจ</Tag>;
    }
    return null;
}

export function Thumb({ path, src, alt = '', className }) {
    const url = src ?? (path ? `/images/${path}` : null);
    return (
        <div className={cx('overflow-hidden bg-[#e4e5df]', className)}>
            {url
                ? <img src={url} alt={alt} loading="lazy" className="h-full w-full object-cover" />
                : <div className="flex h-full w-full items-center justify-center text-neutral-400"><ImageOff size={22} /></div>}
        </div>
    );
}

export function ItemCard({ item }) {
    return (
        <Link href={route('items.show', item.id)} className="group flex flex-col overflow-hidden rounded-2xl border border-neutral-200/80 bg-white transition-shadow hover:shadow-md">
            <div className="relative">
                <Thumb path={item.cover_image} alt={item.name} className="aspect-square" />
                <ProofBadge item={item} className="absolute left-2 top-2" />
            </div>
            <div className="flex flex-1 flex-col p-3">
                <div className="line-clamp-2 min-h-[2.75em] text-[14px] font-medium leading-snug text-neutral-950">{item.name}</div>
                <div className="mt-1 text-[17px] font-bold text-neutral-950">{baht(item.price)}</div>
                <div className="mt-0.5 truncate text-[12px] text-neutral-500">{[item.seller_name, item.item_type].filter(Boolean).join(' · ')}</div>
            </div>
        </Link>
    );
}

export const ItemGrid = ({ items, className }) => (
    <div className={cx('grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4', className)}>
        {items.map((i) => <ItemCard key={i.id} item={i} />)}
    </div>
);

export const Empty = ({ icon: Icon, title, children }) => (
    <div className="flex flex-col items-center rounded-2xl border border-neutral-200/80 bg-white px-6 py-14 text-center">
        {Icon && <Icon size={28} className="mb-3 text-neutral-400" />}
        <div className="font-semibold text-neutral-950">{title}</div>
        {children && <div className="mt-1 text-[13px] text-neutral-500">{children}</div>}
    </div>
);

/** แผ่นเลื่อนขึ้นจากล่างบนมือถือ เป็นกล่องกลางจอบนคอม */
export function Sheet({ open, onClose, title, eyebrow, children, wide }) {
    const box = useRef(null);
    const close = useRef(onClose);
    close.current = onClose;
    useEffect(() => {
        if (!open) return undefined;
        const before = document.activeElement;
        const key = (e) => e.key === 'Escape' && close.current();
        document.addEventListener('keydown', key);
        document.body.style.overflow = 'hidden';
        box.current?.focus();
        return () => {
            document.removeEventListener('keydown', key);
            document.body.style.overflow = '';
            before?.focus?.();
        };
    }, [open]);
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-6" onClick={onClose}>
            <div
                ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
                onClick={(e) => e.stopPropagation()}
                className={cx('flex max-h-[88vh] w-full flex-col rounded-t-3xl bg-white text-neutral-950 outline-none sm:rounded-3xl', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}
            >
                <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-neutral-300 sm:hidden" />
                <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-4">
                    <div>
                        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
                        <h2 className="text-lg font-bold">{title}</h2>
                    </div>
                    <button type="button" onClick={onClose} aria-label="ปิด" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 hover:bg-neutral-200"><X size={18} /></button>
                </div>
                <div className="overflow-y-auto px-5 pb-6">{children}</div>
            </div>
        </div>
    );
}

export const inputCls = 'block w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-3 text-[15px] text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950';

export function Field({ label, required, hint, error, children, className }) {
    return (
        <label className={cx('block', className)}>
            <span className="mb-1.5 flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-semibold text-neutral-950">{label}{required && <span className="text-red-600"> *</span>}</span>
                {hint && <span className="text-[11px] text-neutral-500">{hint}</span>}
            </span>
            {children}
            {error && <span className="mt-1 block text-[12px] text-red-600">{error}</span>}
        </label>
    );
}

/** ตัวเลือกยาว ๆ เปิดเป็นแผ่นพร้อมช่องค้นหา */
export function SelectSheet({ value, onChange, options, title, placeholder = 'เลือก', searchable }) {
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState('');
    const current = options.find((o) => String(o.value) === String(value));
    const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : options;
    return (
        <>
            <button type="button" aria-haspopup="dialog" onClick={() => { setQ(''); setOpen(true); }} className={cx(inputCls, 'flex items-center justify-between gap-2 text-left')}>
                <span className={cx('truncate', !current && 'text-neutral-400')}>{current?.label ?? placeholder}</span>
                <ChevronDown size={16} className="shrink-0 text-neutral-500" />
            </button>
            <Sheet open={open} onClose={() => setOpen(false)} title={title}>
                {searchable && (
                    <div className="relative mb-2">
                        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-500" />
                        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหา" aria-label="ค้นหา" className={cx(inputCls, 'pl-10')} />
                    </div>
                )}
                <ul className="divide-y divide-neutral-100">
                    {shown.map((o) => {
                        const on = String(o.value) === String(value);
                        return (
                            <li key={o.value}>
                                <button type="button" onClick={() => { onChange(o.value); setOpen(false); }} className={cx('flex w-full items-center justify-between py-3 text-left text-[14px] hover:bg-neutral-50', on && 'font-bold')}>
                                    {o.label}{on && <Check size={16} />}
                                </button>
                            </li>
                        );
                    })}
                    {!shown.length && <li className="py-8 text-center text-sm text-neutral-500">ไม่พบตัวเลือกที่ค้นหา</li>}
                </ul>
            </Sheet>
        </>
    );
}

export function Toggle({ checked, onChange, label }) {
    return (
        <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cx('relative h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-neutral-950' : 'bg-neutral-300')}>
            <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
        </button>
    );
}

export const checkCls = 'h-5 w-5 rounded border-neutral-400 text-neutral-950 focus:ring-neutral-950';

/** ข้อความแจ้งผลจากเซิร์ฟเวอร์ หายเองใน 5 วินาที */
export function Flash() {
    const { flash } = usePage().props;
    const [shown, setShown] = useState(null);
    useEffect(() => {
        const m = flash?.error ? { text: flash.error, bad: true } : flash?.success ? { text: flash.success } : null;
        setShown(m);
        if (!m) return undefined;
        const t = setTimeout(() => setShown(null), 5000);
        return () => clearTimeout(t);
    }, [flash]);
    if (!shown) return null;
    return (
        <div role="status" className={cx('fixed inset-x-4 bottom-5 z-[60] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-lg', shown.bad ? 'bg-red-700' : 'bg-neutral-950')}>
            {shown.text}
            <button type="button" aria-label="ปิด" onClick={() => setShown(null)}><X size={16} /></button>
        </div>
    );
}

export const Lightbox = ({ photo, onClose }) => photo && (
    <button type="button" aria-label="ปิดรูป" className="fixed inset-0 z-[70] flex cursor-zoom-out items-center justify-center bg-black/85 p-4" onClick={onClose}>
        <img src={photo} alt="รูปขยาย" className="max-h-full max-w-full rounded-xl" />
    </button>
);

/** รูปถ่ายสดพร้อมป้ายรหัส */
export function LivePhoto({ photo, label, onOpen }) {
    return (
        <div>
            <button type="button" onClick={() => onOpen(photo.url)} className={cx('relative block w-full overflow-hidden rounded-xl', !photo.code_ok && 'ring-2 ring-red-600')}>
                <Thumb src={photo.url} alt={`รูปถ่ายสด ${label}`} className="aspect-square" />
                <span className="absolute left-2 top-2 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-neutral-950">{label}</span>
            </button>
            <div className={cx('mt-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-label text-[11px]', photo.code_ok ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-800')}>
                {photo.code_ok ? <Check size={11} /> : <X size={11} />} {photo.code}
            </div>
        </div>
    );
}
