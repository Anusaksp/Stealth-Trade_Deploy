import { Head, Link, router } from '@inertiajs/react';
import axios from 'axios';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Code, Icon, fmtHMS, thaiStamp, useCountdown } from '@/Components/Proof/ui';

/**
 * S4 กล้องพิสูจน์ / C2 กล้องตอบชาเลนจ์ — เต็มจอ พื้นดำ (ซ่อน header/footer เพราะเป็นโหมดกล้อง)
 *
 * กฎ: ถ่ายสดด้วย getUserMedia เท่านั้น — ไม่มี <input type="file"> ไม่มีปุ่มคลังภาพ
 * ลายน้ำบน viewfinder เป็นแค่ตัวอย่าง ลายน้ำจริงฝังที่ server พร้อมเวลา server
 */

const CLIENT_HEADER = { 'X-Capture-Client': 'stealth-camera' };

function isTouchDevice() {
    return typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
}

/**
 * ย่อรูปก่อนอัปโหลด: ด้านยาวไม่เกิน maxSide px และไฟล์ไม่เกิน maxKb (ลดคุณภาพ JPEG ทีละขั้น)
 * server ยังฝังลายน้ำและ re-encode ซ้ำ
 */
async function encodeResized(video, canvas, { max_side: maxSide = 1600, max_kb: maxKb = 1024 } = {}) {
    const w = video.videoWidth;
    const h = video.videoHeight;
    const scale = Math.min(1, maxSide / Math.max(w, h));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);

    let blob = null;
    for (const q of [0.9, 0.82, 0.74, 0.66, 0.58, 0.5]) {
        blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', q));
        if (blob && blob.size <= maxKb * 1024) break;
    }
    return blob;
}

function initialAngle(angles, photos) {
    const q = new URLSearchParams(window.location.search).get('angle');
    if (q && angles.some((a) => a.key === q)) return q;
    return (angles.find((a) => !photos[a.key]) ?? angles[0]).key;
}

export default function Camera({
    mode, heading, itemName, code, deadline, deadlineLabel, uploadUrl, angles, photos: initialPhotos,
    doneUrl, submitUrl, closeUrl, renewUrl, requirements, requestText, resize,
}) {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const streamRef = useRef(null);

    const [touch] = useState(isTouchDevice);
    const [photos, setPhotos] = useState(initialPhotos ?? {});
    const [angle, setAngle] = useState(() => initialAngle(angles, initialPhotos ?? {}));
    const [facing, setFacing] = useState('environment');
    const [ready, setReady] = useState(false);
    const [camError, setCamError] = useState(null);
    const [torch, setTorch] = useState(false);
    const [torchSupported, setTorchSupported] = useState(false);
    const [busy, setBusy] = useState(false);
    const [toast, setToast] = useState(null);
    const [flashFx, setFlashFx] = useState(false);
    const [stamp, setStamp] = useState(() => thaiStamp());
    const [submitting, setSubmitting] = useState(false);

    const left = useCountdown(deadline);
    const expired = left <= 0;
    const idx = angles.findIndex((a) => a.key === angle);
    const current = angles[idx] ?? angles[0];
    const doneCount = angles.filter((a) => photos[a.key]).length;
    // มุมบังคับครบ → ส่งได้ · มุมที่ไม่บังคับเลือกถ่ายเพิ่มได้ (proof 2–6 รูป)
    const required = angles.filter((a) => a.required !== false);
    const allDone = required.every((a) => photos[a.key]);
    const hasOptional = required.length < angles.length;
    const lastPhoto = useMemo(() => {
        const list = Object.values(photos);
        return list.sort((a, b) => new Date(b.captured_at) - new Date(a.captured_at))[0];
    }, [photos]);

    // นาฬิกาบนลายน้ำ live
    useEffect(() => {
        const t = setInterval(() => setStamp(thaiStamp()), 1000);
        return () => clearInterval(t);
    }, []);

    const stopStream = useCallback(() => {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
    }, []);

    // เปิดกล้อง
    useEffect(() => {
        if (!touch) return undefined;
        let cancelled = false;

        async function open() {
            setReady(false);
            setCamError(null);
            if (!navigator.mediaDevices?.getUserMedia) {
                setCamError('เบราว์เซอร์นี้เปิดกล้องไม่ได้ (ต้องเปิดผ่าน HTTPS)');
                return;
            }
            try {
                stopStream();
                const stream = await navigator.mediaDevices.getUserMedia({
                    audio: false,
                    video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } },
                });
                if (cancelled) {
                    stream.getTracks().forEach((t) => t.stop());
                    return;
                }
                streamRef.current = stream;
                const video = videoRef.current;
                video.srcObject = stream;
                await video.play().catch(() => {});
                const track = stream.getVideoTracks()[0];
                const caps = track?.getCapabilities?.() ?? {};
                setTorchSupported(Boolean(caps.torch));
                setTorch(false);
                setReady(true);
            } catch (e) {
                setCamError(
                    e?.name === 'NotAllowedError'
                        ? 'ไม่ได้รับสิทธิ์ใช้กล้อง · อนุญาตกล้องในการตั้งค่าเบราว์เซอร์แล้วลองใหม่'
                        : 'เปิดกล้องไม่ได้ · ลองปิดแอปอื่นที่ใช้กล้องอยู่',
                );
            }
        }

        open();
        return () => {
            cancelled = true;
            stopStream();
        };
    }, [facing, touch, stopStream]);

    const toggleTorch = async () => {
        const track = streamRef.current?.getVideoTracks()[0];
        if (!track || !torchSupported) return;
        try {
            await track.applyConstraints({ advanced: [{ torch: !torch }] });
            setTorch(!torch);
        } catch {
            setTorchSupported(false);
        }
    };

    const showToast = (msg) => {
        setToast(msg);
        setTimeout(() => setToast(null), 3000);
    };

    const shoot = async () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!ready || busy || expired || !video?.videoWidth) return;

        setBusy(true);
        setFlashFx(true);
        setTimeout(() => setFlashFx(false), 120);

        const blob = await encodeResized(video, canvas, resize);

        const form = new FormData();
        form.append('photo', blob, `${angle}.jpg`);
        form.append('angle', angle);
        if (photos[angle]) form.append('retake', '1');

        try {
            const { data } = await axios.post(uploadUrl, form, { headers: CLIENT_HEADER });
            const next = { ...photos, [angle]: data.photo };
            setPhotos(next);
            // ไปมุมบังคับที่ยังไม่ถ่ายก่อน แล้วค่อยมุมเสริม
            const nextAngle = required.find((a) => !next[a.key]) ?? angles.find((a) => !next[a.key]);
            if (nextAngle) setAngle(nextAngle.key);
        } catch (e) {
            const status = e?.response?.status;
            if (status === 410) {
                showToast(e.response.data?.message || 'หมดเวลา · เปิดกล้องใหม่');
            } else {
                showToast(e?.response?.data?.message || 'ส่งรูปไม่สำเร็จ ลองอีกครั้ง');
            }
        } finally {
            setBusy(false);
        }
    };

    const finish = () => {
        if (mode === 'proof') {
            stopStream();
            router.visit(doneUrl);
            return;
        }
        setSubmitting(true);
        router.post(submitUrl, {}, { onBefore: () => stopStream(), onFinish: () => setSubmitting(false) });
    };

    // คอมพิวเตอร์ (pointer ไม่ใช่ coarse) — server เช็ก UA แล้ว นี่คือการเช็กซ้ำฝั่ง client
    if (!touch) {
        return (
            <div className="min-h-[100dvh] bg-black text-white flex flex-col items-center justify-center p-8 text-center gap-4">
                <Head title="เปิดบนมือถือ" />
                <Icon name="smartphone" size={40} />
                <div className="text-lg font-bold">ฟังก์ชันนี้ใช้ได้บนมือถือเท่านั้น</div>
                <p className="text-sm text-white/60 max-w-xs">ถ่ายสดด้วยกล้องในแอปเท่านั้น · คอมพิวเตอร์อัปโหลดรูปพิสูจน์ไม่ได้</p>
                <Link href={closeUrl} className="h-[52px] px-6 rounded-full bg-white text-black font-semibold flex items-center">ย้อนกลับ</Link>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 bg-black text-white flex flex-col select-none overflow-hidden">
            <Head title={mode === 'proof' ? 'กล้องพิสูจน์' : 'ตอบชาเลนจ์'} />
            <canvas ref={canvasRef} className="hidden" />

            {/* ── บน ── */}
            <div className="relative z-20 flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),12px)] pb-2">
                <Link
                    href={closeUrl}
                    onClick={stopStream}
                    className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center"
                    aria-label="ปิดกล้อง"
                >
                    <Icon name="close" size={24} />
                </Link>
                <div className="text-center min-w-0 px-2">
                    <div className="font-mono text-[11px] font-semibold tracking-[0.18em] text-white/70">
                        {heading} · {hasOptional ? `ถ่ายแล้ว ${doneCount}/${angles.length}` : `มุม ${idx + 1}/${angles.length}`}
                    </div>
                    <div className="text-[15px] font-semibold truncate">
                        {current.label}
                        {current.required === false && <span className="text-white/60 font-normal"> · ไม่บังคับ</span>}
                    </div>
                </div>
                <button
                    type="button"
                    onClick={toggleTorch}
                    disabled={!torchSupported}
                    className={`w-11 h-11 rounded-full flex items-center justify-center disabled:opacity-30 ${torch ? 'bg-white text-black' : 'bg-white/10'}`}
                    aria-label="แฟลช"
                >
                    <Icon name={torch ? 'flash_on' : 'flash_off'} size={22} />
                </button>
            </div>

            {/* ── viewfinder ── */}
            <div className="relative flex-1 min-h-0 mx-3 rounded-3xl overflow-hidden bg-neutral-900">
                <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className={`absolute inset-0 w-full h-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`}
                />

                {flashFx && <div className="absolute inset-0 bg-white z-30" />}

                {/* การ์ดรหัส */}
                <div className="absolute top-3 left-3 right-3 z-10 bg-white text-black rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <div className="text-[11px] text-neutral-500">รหัสยืนยัน · ฝังเป็นลายน้ำในทุกรูป</div>
                        <Code className="text-[22px] leading-tight">{code}</Code>
                    </div>
                    <div className="text-right shrink-0">
                        <div className="text-[11px] text-neutral-500">{deadlineLabel}</div>
                        <div className="font-mono text-base font-bold">{fmtHMS(left)}</div>
                    </div>
                </div>

                {/* กรอบไกด์ */}
                <div className="absolute inset-x-[12%] top-[26%] bottom-[24%] pointer-events-none">
                    {['top-0 left-0 border-t-4 border-l-4 rounded-tl-2xl', 'top-0 right-0 border-t-4 border-r-4 rounded-tr-2xl',
                        'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl', 'bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl'].map((c) => (
                        <span key={c} className={`absolute w-9 h-9 border-white/90 ${c}`} />
                    ))}
                </div>

                {/* ลายน้ำ live (ตัวอย่าง — ของจริง server ใส่) */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="font-mono font-bold text-[13vw] text-white/15 -rotate-[28deg] whitespace-nowrap">{code}</span>
                </div>
                <div className="absolute left-3 bottom-14 z-10 bg-black/55 rounded-lg px-2.5 py-1.5 pointer-events-none">
                    <div className="font-mono text-[11px] font-bold">{code} · {stamp}</div>
                    <div className="text-[10px] text-white/75">Stealth-Trade · ถ่ายสดในแอป</div>
                </div>

                {/* chips */}
                <div className="absolute left-3 right-3 bottom-3 z-10 flex gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px]">
                        <Icon name="check" size={14} /> เห็นสินค้าเต็มชิ้น
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px]">
                        <Icon name="check" size={14} /> ลายน้ำพร้อม
                    </span>
                    {requirements && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white text-black px-2.5 py-1 text-[11px] font-semibold">
                            <Icon name="rotate_right" size={14} /> {requirements}
                        </span>
                    )}
                </div>

                {!ready && !camError && (
                    <div className="absolute inset-0 flex items-center justify-center text-sm text-white/70">กำลังเปิดกล้อง…</div>
                )}
                {camError && (
                    <div className="absolute inset-0 z-20 bg-black/85 flex flex-col items-center justify-center gap-3 p-8 text-center">
                        <Icon name="no_photography" size={36} />
                        <div className="text-sm">{camError}</div>
                        <button type="button" onClick={() => window.location.reload()} className="h-11 px-5 rounded-full bg-white text-black text-sm font-semibold">
                            ลองใหม่
                        </button>
                    </div>
                )}
                {expired && (
                    <div className="absolute inset-0 z-20 bg-black/85 flex flex-col items-center justify-center gap-3 p-8 text-center">
                        <Icon name="timer_off" size={36} />
                        <div className="text-base font-semibold">{mode === 'proof' ? 'รหัสหมดอายุแล้ว' : 'หมดเวลาตอบชาเลนจ์'}</div>
                        <div className="text-sm text-white/60">
                            {mode === 'proof' ? 'รับรหัสใหม่แล้วถ่ายใหม่ทุกรูป' : 'ชาเลนจ์นี้หมดอายุแล้ว'}
                        </div>
                        <Link
                            href={mode === 'proof' ? renewUrl : closeUrl}
                            onClick={stopStream}
                            className="h-[52px] px-6 rounded-full bg-white text-black font-semibold flex items-center"
                        >
                            {mode === 'proof' ? 'รับรหัสใหม่' : 'กลับ'}
                        </Link>
                    </div>
                )}

                {toast && (
                    <div className="absolute left-1/2 -translate-x-1/2 top-24 z-30 bg-white text-black text-sm font-medium rounded-full px-4 py-2 shadow-lg max-w-[90%] text-center">
                        {toast}
                    </div>
                )}
            </div>

            {requestText && (
                <div className="mx-3 mt-2 rounded-xl bg-white text-black px-3 py-2 text-[13px] font-semibold flex items-start gap-2">
                    <Icon name="chat" size={16} className="shrink-0 mt-0.5" />
                    <span>ผู้ซื้อขอ: “{requestText}”</span>
                </div>
            )}
            {mode !== 'proof' && (
                <div className="mx-3 mt-2 rounded-xl bg-white/10 px-3 py-2 text-[11px] text-white/80 flex items-center gap-2">
                    <Icon name="photo_library" size={16} className="shrink-0" />
                    ผู้ซื้อที่กดจะเห็นรูปเหล่านี้ 24 ชม. · ระวังอย่าให้เห็นหน้า เอกสาร หรือที่อยู่
                </div>
            )}

            {/* ── แถบมุม ── */}
            <div className="flex gap-2 justify-center px-3 pt-3 overflow-x-auto">
                {angles.map((a) => {
                    const taken = Boolean(photos[a.key]);
                    const active = a.key === angle;
                    return (
                        <button
                            key={a.key}
                            type="button"
                            onClick={() => setAngle(a.key)}
                            className={`shrink-0 h-9 px-3.5 rounded-full text-[13px] font-semibold flex items-center gap-1 ${
                                active ? 'bg-white text-black' : taken ? 'bg-white/20 text-white' : 'bg-white/[0.08] text-white/70'
                            }`}
                        >
                            {taken && <Icon name="check" size={15} />}
                            {a.short}
                            {a.required === false && !taken && <span className="opacity-60">+</span>}
                        </button>
                    );
                })}
            </div>

            {/* ── ล่าง ── */}
            <div className="px-6 pt-4 pb-[max(env(safe-area-inset-bottom),16px)]">
                <div className="flex items-center justify-between">
                    {/* thumbnail ล่าสุด (ไม่ใช่ปุ่มคลังภาพ) */}
                    <div className="w-14 h-14 rounded-2xl overflow-hidden bg-white/10 border border-white/20">
                        {lastPhoto && <img src={lastPhoto.url} alt="" className="w-full h-full object-cover" />}
                    </div>

                    <button
                        type="button"
                        onClick={shoot}
                        disabled={!ready || busy || expired}
                        className="w-[76px] h-[76px] rounded-full border-4 border-white flex items-center justify-center disabled:opacity-40"
                        aria-label={photos[angle] ? 'ถ่ายมุมนี้ใหม่' : 'ถ่ายรูป'}
                    >
                        <span className={`w-[60px] h-[60px] rounded-full bg-white transition-transform ${busy ? 'scale-75' : ''}`} />
                    </button>

                    <button
                        type="button"
                        onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
                        className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center"
                        aria-label="สลับกล้อง"
                    >
                        <Icon name="cameraswitch" size={26} />
                    </button>
                </div>

                {allDone && (
                    <>
                        <button
                            type="button"
                            onClick={finish}
                            disabled={submitting || busy}
                            className="mt-4 w-full h-[52px] rounded-full bg-white text-black font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            <Icon name="check" size={22} />
                            {mode === 'proof' ? `ถ่ายแล้ว ${doneCount} รูป · ตรวจก่อนส่ง` : 'ส่งคำตอบชาเลนจ์'}
                        </button>
                        <div className="text-center text-xs text-white/60 mt-2">
                            {hasOptional && doneCount < angles.length
                                ? 'ถ่ายมุมเสริม (+) เพิ่มได้ ยิ่งครบคะแนนความมั่นใจยิ่งสูง · แตะมุมเพื่อถ่ายใหม่'
                                : 'เลือกมุมด้านบนแล้วกดชัตเตอร์เพื่อถ่ายใหม่'}
                        </div>
                    </>
                )}
                <div className="text-center text-[11px] text-white/50 mt-3">
                    ถ่ายสดในแอปเท่านั้น · ทุกรูปมีลายน้ำรหัส · ลบ GPS
                </div>
                <div className="text-center text-[11px] text-white/40 mt-0.5 truncate">{itemName}</div>
            </div>
        </div>
    );
}
