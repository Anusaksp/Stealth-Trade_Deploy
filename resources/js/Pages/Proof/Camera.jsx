import { Head, router, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, LoaderCircle, SwitchCamera, X, Zap, ZapOff } from 'lucide-react';
import { cx } from '@/Components/ui';

const MAX = 1600;

/** พิมพ์รหัสและเวลาลงบนรูปก่อนส่ง */
function stamp(ctx, w, h, code) {
    const size = Math.round(Math.min(w, h) / 11);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 7);
    ctx.font = `700 ${size}px monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = size / 18;
    for (const y of [-h * 0.33, 0, h * 0.33]) {
        ctx.strokeStyle = 'rgba(0,0,0,.28)';
        ctx.strokeText(code, 0, y);
        ctx.fillStyle = 'rgba(255,255,255,.34)';
        ctx.fillText(code, 0, y);
    }
    ctx.restore();

    const s = Math.round(Math.min(w, h) / 28);
    const text = `${code}  ${new Date().toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'medium' })}`;
    ctx.font = `600 ${s}px monospace`;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0,0,0,.78)';
    ctx.fillRect(0, h - s * 2.2, ctx.measureText(text).width + s * 1.6, s * 2.2);
    ctx.fillStyle = '#fff';
    ctx.fillText(text, s * 0.8, h - s * 0.75);
}

export default function Camera({ title, label, hint, shots, state: initial, urls, submitLabel }) {
    const { flash } = usePage().props;
    const video = useRef(null);
    const stream = useRef(null);
    const [state, setState] = useState(initial);
    const [facing, setFacing] = useState('environment');
    const [camError, setCamError] = useState(null);
    const [ready, setReady] = useState(false);
    const [torch, setTorch] = useState(null); // null = เครื่องนี้ไม่มีแฟลชให้ใช้
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [left, setLeft] = useState(initial.seconds_left);

    const photoOf = (key) => state.photos.find((p) => p.angle === key);
    const good = (key) => photoOf(key)?.code_ok;
    const firstOpen = (s) => shots.find((x) => x.required && !s.photos.find((p) => p.angle === x.key)?.code_ok)?.key;
    const [current, setCurrent] = useState(() => firstOpen(initial) ?? shots[0].key);
    const [review, setReview] = useState(() => !firstOpen(initial));

    const shot = shots.find((s) => s.key === current);
    const photo = photoOf(current);
    const required = shots.filter((s) => s.required);
    const done = required.filter((s) => good(s.key)).length;
    const complete = done === required.length;
    const expired = left <= 0;

    useEffect(() => {
        const end = Date.now() + state.seconds_left * 1000;
        const tick = () => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000)));
        tick();
        const t = setInterval(tick, 500);
        return () => clearInterval(t);
    }, [state]);

    useEffect(() => {
        let dead = false;
        const stop = () => stream.current?.getTracks().forEach((t) => t.stop());
        (async () => {
            setReady(false);
            setTorch(null);
            if (!navigator.mediaDevices?.getUserMedia) {
                setCamError('เบราว์เซอร์นี้เปิดกล้องไม่ได้ ให้เปิดลิงก์ผ่าน Chrome หรือ Safari ที่เป็น https');
                return;
            }
            try {
                const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
                if (dead) { s.getTracks().forEach((t) => t.stop()); return; }
                stream.current = s;
                video.current.srcObject = s;
                await video.current.play();
                setCamError(null);
                setReady(true);
                if (s.getVideoTracks()[0].getCapabilities?.().torch) setTorch(false);
            } catch (e) {
                if (!dead) setCamError(e.name === 'NotAllowedError' ? 'ยังไม่ได้อนุญาตให้ใช้กล้อง เปิดสิทธิ์กล้องของเว็บนี้ในเบราว์เซอร์ แล้วโหลดหน้าใหม่' : 'เปิดกล้องไม่สำเร็จ ตรวจว่าไม่มีแอปอื่นใช้กล้องอยู่ แล้วโหลดหน้าใหม่');
            }
        })();
        return () => { dead = true; stop(); };
    }, [facing]);

    const renew = useCallback(async () => {
        setBusy(true);
        setError(null);
        try {
            const { data } = await window.axios.post(urls.code);
            setState(data);
            setReview(false);
            setCurrent(firstOpen(data) ?? shots[0].key);
        } catch (e) {
            setError(e.response?.data?.message ?? 'ขอรหัสไม่สำเร็จ ลองใหม่อีกครั้ง');
        }
        setBusy(false);
    }, []);

    const flip = async () => {
        try { await stream.current.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: !torch }] }); setTorch(!torch); } catch { setTorch(null); }
    };

    const snap = async () => {
        const v = video.current;
        if (!v?.videoWidth || busy || expired) return;
        setBusy(true);
        setError(null);
        // ตัดภาพให้ตรงกับที่เห็นในกรอบ
        const box = v.getBoundingClientRect();
        const ratio = box.width / box.height;
        let sw = v.videoWidth;
        let sh = v.videoHeight;
        if (sw / sh > ratio) sw = sh * ratio; else sh = sw / ratio;
        const k = Math.min(1, MAX / Math.max(sw, sh));
        const c = document.createElement('canvas');
        c.width = Math.round(sw * k);
        c.height = Math.round(sh * k);
        const ctx = c.getContext('2d');
        ctx.drawImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh, 0, 0, c.width, c.height);
        stamp(ctx, c.width, c.height, state.code);
        const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88));

        const form = new FormData();
        form.append('angle', current);
        form.append('code', state.code);
        form.append('photo', blob, `${current}.jpg`);
        try {
            const { data } = await window.axios.post(urls.upload, form);
            setState(data);
            const next = firstOpen(data);
            if (next) setCurrent(next); else setReview(true);
        } catch (e) {
            if (e.response?.status === 409) setLeft(0);
            setError(e.response?.data?.message ?? 'ส่งรูปไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วถ่ายอีกครั้ง');
        }
        setBusy(false);
    };

    const submit = () => router.post(urls.submit, {}, { onStart: () => setBusy(true), onFinish: () => setBusy(false) });
    const choose = (key) => { setCurrent(key); setReview(!!photoOf(key)); };
    const mmss = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
    const last = [...state.photos].sort((a, b) => a.taken_at.localeCompare(b.taken_at)).at(-1);
    const round = 'flex h-11 w-11 items-center justify-center rounded-full bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40';
    const message = error ?? flash?.error;

    return (
        <div className="fixed inset-0 bg-black text-white" style={{ fontFamily: 'var(--font-primary)' }}>
            <Head title={`ถ่าย${shot.label}`} />
            <div className="mx-auto flex h-full max-w-lg flex-col gap-3 px-3 pb-5 pt-3">
                <header className="flex items-center justify-between">
                    <button type="button" aria-label="ออกจากกล้อง" className={round} onClick={() => router.get(urls.exit)}><X size={19} /></button>
                    <div className="min-w-0 px-2 text-center">
                        <div className="font-label text-[11px] tracking-wider text-neutral-400">{label} · ถ่ายแล้ว {done}/{required.length}</div>
                        <h1 className="truncate text-[16px] font-bold">{shot.label}</h1>
                    </div>
                    <button type="button" aria-label="แฟลช" disabled={torch === null} className={round} onClick={flip}>{torch ? <Zap size={19} /> : <ZapOff size={19} />}</button>
                </header>

                <div className="flex items-end justify-between rounded-2xl bg-neutral-900 px-4 py-2.5">
                    <div><div className="text-[11px] text-neutral-400">รหัสยืนยัน</div><div className="font-label text-[19px] font-semibold tracking-wider">{state.code}</div></div>
                    <div className="text-right"><div className="text-[11px] text-neutral-400">หมดอายุใน</div><div className={cx('font-label text-[17px] font-semibold', left < 120 && 'text-amber-400')} role="timer">{mmss}</div></div>
                </div>
                {hint && <p className="rounded-xl bg-neutral-900 px-4 py-2.5 text-[14px]"><span className="text-neutral-400">ผู้ซื้อขอ: </span>{hint}</p>}

                <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl bg-neutral-800">
                    <video ref={video} playsInline muted className="h-full w-full object-cover" aria-label="ภาพจากกล้อง" />
                    {review && photo && <img src={photo.url} alt={`รูปที่ถ่ายแล้ว ${shot.label}`} className="absolute inset-0 h-full w-full bg-neutral-900 object-contain" />}
                    {!review && ready && !expired && (
                        <>
                            {['left-4 top-4 border-l-2 border-t-2', 'right-4 top-4 border-r-2 border-t-2', 'bottom-4 left-4 border-b-2 border-l-2', 'bottom-4 right-4 border-b-2 border-r-2'].map((c) => <span key={c} className={cx('absolute h-7 w-7 border-white', c)} />)}
                            <p className="absolute inset-x-0 bottom-6 text-center text-[14px] font-medium [text-shadow:0_1px_4px_#000]">ถ่าย{shot.label}ของสินค้าให้เต็มกรอบ</p>
                        </>
                    )}
                    {photo && !photo.code_ok && review && <p className="absolute inset-x-3 top-3 rounded-xl bg-red-700 px-3 py-2 text-center text-[13px]">รูปนี้ใช้รหัสเก่า กรุณาถ่ายใหม่</p>}
                    {!review && (camError || expired) && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-neutral-900 px-8 text-center">
                            <p className="text-[15px] leading-relaxed">{expired ? 'รหัสยืนยันหมดอายุแล้ว รูปที่ถ่ายไว้ก่อนหน้าต้องถ่ายใหม่ด้วยรหัสใหม่' : camError}</p>
                            {expired && <button type="button" disabled={busy} onClick={renew} className="rounded-full bg-white px-6 py-3 font-semibold text-neutral-950">ขอรหัสใหม่</button>}
                        </div>
                    )}
                </div>
                {message && <p role="alert" className="rounded-xl bg-red-700 px-4 py-2.5 text-center text-[13px]">{message}</p>}

                <div className="no-scrollbar shrink-0 overflow-x-auto"><div className={shots.length > 4 ? 'grid grid-cols-6 gap-1.5' : 'mx-auto flex w-max gap-2'}>
                    {shots.map((s) => {
                        const p = photoOf(s.key);
                        return (
                            <button key={s.key} type="button" aria-current={s.key === current} onClick={() => choose(s.key)} className={cx('flex min-h-[38px] shrink-0 items-center justify-center gap-1 rounded-full text-[13px] font-semibold', shots.length > 4 ? 'px-1' : 'px-3.5', s.key === current ? 'bg-white text-neutral-950' : 'bg-neutral-800', !s.required && !p && 'border border-dashed border-neutral-500 bg-transparent')}>
                                {p && (p.code_ok ? <Check size={13} /> : <X size={13} className="text-red-500" />)}{!s.required && !p && '+ '}{s.short}
                            </button>
                        );
                    })}
                </div></div>

                {review && complete && shots.some((s) => !s.required && !photoOf(s.key)) && <p className="text-center text-[13px] text-neutral-300">ครบแล้ว ส่งได้เลย จะถ่ายมุมบนกับล่างเพิ่มก็ได้</p>}
                {review ? (
                    <div className="flex gap-2">
                        <button type="button" disabled={busy} onClick={() => setReview(false)} className="flex-1 rounded-full border border-neutral-600 py-3.5 text-[15px] font-semibold">ถ่ายใหม่</button>
                        {complete
                            ? <button type="button" disabled={busy} onClick={submit} className="flex-[1.6] rounded-full bg-white py-3.5 text-[15px] font-semibold text-neutral-950 disabled:opacity-60">{busy ? 'กำลังส่ง...' : submitLabel}</button>
                            : <button type="button" onClick={() => { setCurrent(firstOpen(state)); setReview(false); }} className="flex-[1.6] rounded-full bg-white py-3.5 text-[15px] font-semibold text-neutral-950">ถ่ายด้านถัดไป</button>}
                    </div>
                ) : (
                    <div className="flex items-center justify-between px-3">
                        <button type="button" aria-label="ดูรูปล่าสุด" disabled={!last} onClick={() => choose(last.angle)} className="h-12 w-12 overflow-hidden rounded-xl bg-neutral-800">{last && <img src={last.url} alt="" className="h-full w-full object-cover" />}</button>
                        <button type="button" aria-label={`ถ่าย${shot.label}`} disabled={!ready || busy || expired} onClick={snap} className="flex h-[74px] w-[74px] items-center justify-center rounded-full border-4 border-white p-1 disabled:opacity-40">
                            {busy ? <LoaderCircle size={30} className="animate-spin" /> : <span className="h-full w-full rounded-full bg-white" />}
                        </button>
                        <button type="button" aria-label="สลับกล้อง" className={round} onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')}><SwitchCamera size={19} /></button>
                    </div>
                )}
                <p className="truncate text-center text-[11.5px] text-neutral-400">{title} · ระบบไม่เก็บข้อมูลตำแหน่งในรูป</p>
            </div>
        </div>
    );
}
