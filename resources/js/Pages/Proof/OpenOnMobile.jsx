import { Head, router } from '@inertiajs/react';
import { QRCodeSVG } from 'qrcode.react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { Card, FlowContainer, Icon, Mono, SecondaryButton, fmtHMS, useCountdown } from '@/Components/Proof/ui';
import axios from 'axios';
import { useEffect, useState } from 'react';

const POLL_MS = 3000;

/** ขั้นตอนบนมือถือ: สแกน → ถ่าย → เสร็จ */
function Steps({ scanned, taken, total, done }) {
    const steps = [
        { key: 'scan', label: 'สแกน QR', ok: scanned || done },
        { key: 'shoot', label: total ? `ถ่ายรูป ${Math.min(taken, total)}/${total}` : 'ถ่ายรูป', ok: done || (total > 0 && taken >= total) },
        { key: 'done', label: 'เสร็จสิ้น', ok: done },
    ];
    const activeIndex = steps.findIndex((x) => !x.ok);

    return (
        <ol className="mt-6 grid grid-cols-3 gap-2">
            {steps.map((st, i) => {
                const active = i === activeIndex;
                return (
                    <li
                        key={st.key}
                        className={`rounded-2xl px-2 py-3 flex flex-col items-center gap-1.5 transition-colors duration-300 ${
                            st.ok ? 'bg-[#0a0a0a] text-white' : active ? 'bg-[#f5f5f5] text-neutral-900' : 'bg-[#f5f5f5] text-neutral-400'
                        }`}
                    >
                        <span className={`w-7 h-7 rounded-full flex items-center justify-center ${st.ok ? 'bg-white/15' : 'bg-white'} ${active ? 'si-pulse' : ''}`}>
                            <Icon name={st.ok ? 'check' : active ? 'more_horiz' : 'radio_button_unchecked'} size={16} />
                        </span>
                        <span className="text-[11px] font-semibold leading-tight">{st.label}</span>
                    </li>
                );
            })}
        </ol>
    );
}

/** S3 — คอมพิวเตอร์เปิดกล้องพิสูจน์ไม่ได้ → สแกน QR เปิดต่อบนมือถือ */
export default function OpenOnMobile({ mode, itemName, qrUrl, expiresInMinutes, backUrl, statusUrl }) {
    const [deadline] = useState(() => new Date(Date.now() + expiresInMinutes * 60 * 1000).toISOString());
    const left = useCountdown(deadline);
    const [status, setStatus] = useState({ scanned: false, taken: 0, total: 0, done: false, redirect: null });
    const expired = left <= 0 && !status.scanned;
    const isChallenge = mode === 'challenge';

    // เช็กความคืบหน้าจากมือถือ — ไม่ต้องรีเฟรชหน้าเอง
    useEffect(() => {
        if (!statusUrl || status.done) return undefined;
        let alive = true;
        const tick = () =>
            axios
                .get(statusUrl, { headers: { Accept: 'application/json' } })
                .then(({ data }) => alive && data && typeof data === 'object' && setStatus(data))
                .catch(() => {});
        tick();
        const t = setInterval(() => document.visibilityState === 'visible' && tick(), POLL_MS);
        return () => {
            alive = false;
            clearInterval(t);
        };
    }, [statusUrl, status.done]);

    // เสร็จแล้ว → ไปหน้าผลเอง
    useEffect(() => {
        if (!status.done || !status.redirect) return undefined;
        const t = setTimeout(() => router.visit(status.redirect), 1800);
        return () => clearTimeout(t);
    }, [status.done, status.redirect]);

    if (status.done) {
        const title = isChallenge ? 'ตอบชาเลนจ์เสร็จสิ้น' : status.submitted ? 'ส่งให้แอดมินตรวจแล้ว' : 'ถ่ายรูปครบแล้ว';
        const sub = isChallenge
            ? 'ส่งคำตอบจากมือถือแล้ว · ผลแจ้งผู้ซื้อที่กดคนเดียว'
            : status.submitted
              ? 'ส่งจากมือถือแล้ว · รอแอดมินตรวจ'
              : 'ตรวจรูปและกดส่งให้แอดมินต่อได้เลย';
        return (
            <StealthTradeLayout>
                <Head title={title} />
                <FlowContainer>
                    <Card className="p-8 text-center si-fade">
                        <div className="mx-auto w-16 h-16 rounded-full bg-[#0a0a0a] text-white flex items-center justify-center si-badge">
                            <Icon name="check" size={34} />
                        </div>
                        <Mono className="text-neutral-500 mt-5 block">{isChallenge ? 'CHALLENGE' : 'PROOF STOCK'}</Mono>
                        <h1 className="text-[22px] font-bold text-neutral-900 mt-1 leading-tight">{title}</h1>
                        <p className="text-sm text-neutral-500 mt-1">{sub}</p>
                        <p className="text-sm text-neutral-500">{itemName}</p>
                        <Steps {...status} done />
                        <div className="mt-5 text-xs text-neutral-400">กำลังพาไปหน้าผล…</div>
                    </Card>
                    <SecondaryButton href={status.redirect} className="w-full">
                        {isChallenge ? 'ดูหน้าชาเลนจ์' : 'ไปหน้าตรวจรูป'}
                    </SecondaryButton>
                </FlowContainer>
            </StealthTradeLayout>
        );
    }

    return (
        <StealthTradeLayout>
            <Head title="เปิดบนมือถือ" />

            <FlowContainer>
                <Card className="p-6 text-center">
                    <Mono className="text-neutral-500">{mode === 'challenge' ? 'CHALLENGE' : 'PROOF STOCK'}</Mono>
                    <h1 className="text-[22px] font-bold text-neutral-900 mt-1 leading-tight">
                        {mode === 'challenge' ? 'เปิดกล้องตอบชาเลนจ์บนมือถือ' : 'เปิดฟังก์ชันพิสูจน์บนมือถือ'}
                    </h1>
                    <p className="text-sm text-neutral-500 mt-1">สแกน QR ด้วยกล้องมือถือ · {itemName}</p>

                    {status.scanned ? (
                        <div className="mx-auto mt-6 w-[232px] h-[232px] rounded-3xl border border-[#e2e2e2] bg-[#f5f5f5] flex flex-col items-center justify-center gap-3 si-fade">
                            <span className="w-14 h-14 rounded-full bg-[#0a0a0a] text-white flex items-center justify-center si-pulse">
                                <Icon name="smartphone" size={28} />
                            </span>
                            <div className="text-sm font-semibold text-neutral-900">เปิดบนมือถือแล้ว</div>
                            <div className="text-xs text-neutral-500 px-6">ถ่ายรูปบนมือถือต่อได้เลย · หน้านี้จะเปลี่ยนเองเมื่อเสร็จ</div>
                        </div>
                    ) : (
                    <div className="relative mx-auto mt-6 w-[232px] h-[232px] rounded-3xl border border-[#e2e2e2] p-4 bg-white">
                        <QRCodeSVG value={qrUrl} size={200} level="M" bgColor="#ffffff" fgColor="#0a0a0a" className={expired ? 'opacity-10' : ''} />
                        {expired && (
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                                <span className="text-sm font-semibold text-neutral-900">QR หมดอายุแล้ว</span>
                                <button
                                    type="button"
                                    onClick={() => router.reload()}
                                    className="h-10 px-4 rounded-full bg-[#0a0a0a] text-white text-sm font-semibold"
                                >
                                    สร้าง QR ใหม่
                                </button>
                            </div>
                        )}
                    </div>
                    )}

                    {statusUrl && <Steps {...status} />}

                    {!expired && !status.scanned && (
                        <div className="mt-3 text-xs text-neutral-500">
                            ใช้ได้อีก <span className="font-mono font-bold text-neutral-900">{fmtHMS(left)}</span> · ใช้ได้ครั้งเดียว
                        </div>
                    )}

                    <div className="mt-6 grid grid-cols-3 gap-2 text-left">
                        {[
                            { icon: 'photo_camera', t: 'ถ่ายสดด้วยกล้องในแอปเท่านั้น' },
                            { icon: 'desktop_access_disabled', t: 'คอมพิวเตอร์อัปโหลดรูปพิสูจน์ไม่ได้' },
                            { icon: 'timer', t: `QR ใช้ได้ ${expiresInMinutes} นาที` },
                        ].map((x) => (
                            <div key={x.t} className="bg-[#f5f5f5] rounded-2xl p-3">
                                <Icon name={x.icon} size={18} className="text-neutral-900" />
                                <div className="text-[11px] text-neutral-600 mt-1.5 leading-snug">{x.t}</div>
                            </div>
                        ))}
                    </div>

                    <p className="text-xs text-neutral-500 mt-4">
                        ถ่ายสดด้วยกล้องในแอปเท่านั้น · คอมพิวเตอร์อัปโหลดรูปพิสูจน์ไม่ได้ · QR ใช้ได้ {expiresInMinutes} นาที
                    </p>
                </Card>

                <SecondaryButton href={backUrl} className="w-full">ย้อนกลับ</SecondaryButton>
            </FlowContainer>
        </StealthTradeLayout>
    );
}
