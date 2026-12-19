import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import {
    BlackBanner, Card, CheckRow, Code, FlashError, FlowContainer, GrayBox, Icon, Mono, PrimaryButton,
    SecondaryButton, thaiDate, thaiTime,
} from '@/Components/Proof/ui';

const RESULT = {
    approved: 'ผ่าน · ได้ป้าย "พิสูจน์แล้ว"',
    returned: 'ถูกตีกลับ · ถ่ายใหม่ได้ ไม่นับเป็นโทษ',
    flagged: 'ส่งให้ Supervisor ตรวจสอบเพิ่ม',
    needs_more: 'ขอให้ถ่ายสดเพิ่ม',
    rejected: 'ไม่ผ่าน',
};

function Timeline({ request }) {
    const released = !['draft', 'waiting'].includes(request.status);
    const result = RESULT[request.status];
    const rounds = (request.release_times || []).join(' และ ');

    const steps = [
        { title: 'ส่งคำขอแล้ว', sub: request.submitted_at ? `${thaiDate(request.submitted_at)} ${thaiTime(request.submitted_at)}` : '', done: true },
        { title: 'Stock Verifier ตรวจ', sub: 'ระบบตรวจทุกชิ้น และมีคนสุ่มตรวจ', done: released, active: !released },
        {
            title: 'แจ้งผล',
            sub: released
                ? `${result}${request.confidence ? ` · ความมั่นใจ ${request.confidence}%` : ''}`
                : `ภายใน 1-2 วัน · ปล่อยผลวันละ 2 รอบ${rounds ? ` (${rounds} น.)` : ''}`,
            done: released,
        },
    ];

    return (
        <Card className="p-6">
            <Mono className="text-neutral-500">REQUEST #{request.label}</Mono>
            <ol className="mt-4">
                {steps.map((s, i) => (
                    <li key={s.title} className="flex gap-3">
                        <div className="flex flex-col items-center">
                            <span
                                className={`w-6 h-6 rounded-full flex items-center justify-center ${
                                    s.done ? 'bg-[#0a0a0a] text-white' : s.active ? 'border-2 border-[#0a0a0a] bg-white' : 'border-2 border-[#d6d6d6] bg-white'
                                }`}
                            >
                                {s.done && <Icon name="check" size={14} />}
                            </span>
                            {i < steps.length - 1 && <span className={`w-0.5 flex-1 min-h-[28px] ${s.done ? 'bg-[#0a0a0a]' : 'bg-[#e2e2e2]'}`} />}
                        </div>
                        <div className="pb-5">
                            <div className={`text-sm font-semibold ${s.done || s.active ? 'text-neutral-900' : 'text-neutral-400'}`}>{s.title}</div>
                            {s.sub && <div className="text-xs text-neutral-500 mt-0.5">{s.sub}</div>}
                        </div>
                    </li>
                ))}
            </ol>
            {(request.reason || request.admin_note) && (
                <GrayBox icon="chat" className="mt-1">
                    <div className="font-semibold text-neutral-900">จาก Stock Verifier</div>
                    {request.reason && <div className="mt-0.5">เหตุผล: {request.reason}</div>}
                    {request.admin_note && <div className="mt-0.5 whitespace-pre-line">{request.admin_note}</div>}
                </GrayBox>
            )}
        </Card>
    );
}

/** S5 — ตรวจก่อนส่ง (draft) / timeline (ส่งแล้ว) */
export default function Review({ item, request, angles, photos, checks, complete, sellerCode }) {
    const { flash } = usePage().props;
    const [sending, setSending] = useState(false);
    const isDraft = request.status === 'draft';
    const count = angles.filter((a) => photos[a.key]).length;

    const submit = () => {
        setSending(true);
        router.post(route('items.proof.submit', item.id), {}, { onFinish: () => setSending(false) });
    };

    // แตะรูป = กลับไปกล้องมุมนั้น (ไม่ใช่เลือกไฟล์)
    const retakeUrl = (angle) => `${route('items.proof.capture', item.id)}?angle=${angle}`;

    return (
        <StealthTradeLayout>
            <Head title="ตรวจก่อนส่ง" />

            <FlowContainer>
                {flash?.success && <BlackBanner>{flash.success}</BlackBanner>}
                <FlashError message={flash?.error} />

                <div>
                    <Mono className="text-neutral-500">PROOF STOCK · {isDraft ? 'ตรวจก่อนส่ง' : 'สถานะคำขอ'}</Mono>
                    <h1 className="text-[26px] font-bold text-neutral-900 mt-1 leading-tight">
                        {isDraft ? (complete ? 'พร้อมส่งตรวจ' : 'ยังถ่ายไม่ครบ') : request.status === 'waiting' ? 'ส่งแล้ว ระบบจะแจ้งผลภายใน 1-2 วัน' : 'ผลการตรวจ'}
                    </h1>
                </div>

                {!isDraft && <Timeline request={request} />}

                <Card className="p-5">
                    <div className="flex items-center justify-between gap-3">
                        <div className="text-sm font-semibold text-neutral-900 truncate">{item.name}</div>
                        <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                                complete ? 'bg-[#0a0a0a] text-white' : 'bg-[#ececec] text-neutral-700'
                            }`}
                        >
                            {count}/{angles.length} รูปคู่รหัส
                        </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-4">
                        {angles.map((a) => {
                            const p = photos[a.key];
                            const inner = p ? (
                                <>
                                    <img src={p.url} alt={a.label} className="w-full h-full object-cover" />
                                    <span className="absolute left-2 bottom-2 rounded-md bg-black/75 text-white px-1.5 py-0.5 font-mono text-[10px] font-bold">
                                        {p.code}
                                    </span>
                                    <span className="absolute right-2 top-2 rounded-full bg-white/90 text-neutral-900 px-2 py-0.5 text-[10px] font-semibold">
                                        {a.short}
                                    </span>
                                </>
                            ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-neutral-400">
                                    <Icon name={a.required === false ? 'add_a_photo' : 'photo_camera'} size={24} />
                                    <span className="text-xs">{a.label}</span>
                                    <span className="text-[10px]">{a.required === false ? 'ไม่บังคับ' : 'บังคับ'}</span>
                                </div>
                            );
                            const cls = `relative aspect-square rounded-2xl overflow-hidden block ${
                                p ? 'border border-[#e2e2e2]' : 'border-2 border-dashed border-[#d6d6d6] bg-[#fafafa]'
                            }`;
                            return isDraft ? (
                                <Link key={a.key} href={retakeUrl(a.key)} className={cls}>
                                    {inner}
                                </Link>
                            ) : (
                                <div key={a.key} className={cls}>
                                    {inner}
                                </div>
                            );
                        })}
                    </div>
                    <p className="text-xs text-neutral-500 mt-3">
                        ทุกรูปมีลายน้ำรหัสจากกล้อง · ต้องมีด้านหน้าและด้านหลัง (และรูปตำหนิถ้ามี) ที่เหลือถ่ายเพิ่มได้ รวมไม่เกิน {angles.length} รูป
                        {isDraft ? ' · แตะช่องเพื่อถ่ายมุมนั้น' : ''}
                    </p>
                </Card>

                <Card className="p-5 space-y-2.5">
                    <div className="text-sm font-bold text-neutral-900 mb-1">ระบบตรวจให้แล้ว</div>
                    <CheckRow ok={checks.in_app}>ถ่ายด้วยกล้องในแอป</CheckRow>
                    <CheckRow ok={checks.watermark && checks.all_angles}>
                        ลายน้ำรหัส <Code>{request.code}</Code> ครบทุกรูป
                    </CheckRow>
                    <CheckRow ok={checks.gps_stripped}>ลบ GPS และข้อมูลเครื่องแล้ว</CheckRow>
                </Card>

                <GrayBox icon="visibility_off">
                    ผู้ตรวจจะเห็นคุณเป็น <span className="font-semibold text-neutral-900">"ผู้ขาย {sellerCode}"</span> เท่านั้น ไม่เห็นชื่อ เบอร์ หรือที่อยู่
                </GrayBox>

                {isDraft ? (
                    <div className="space-y-3">
                        <PrimaryButton onClick={submit} disabled={!complete || sending} className="w-full">
                            <Icon name="send" size={20} /> ส่งตรวจ
                        </PrimaryButton>
                        {!complete && (
                            <SecondaryButton href={route('items.proof.capture', item.id)} className="w-full">
                                <Icon name="photo_camera" size={20} /> ถ่ายรูปที่บังคับให้ครบ
                            </SecondaryButton>
                        )}
                    </div>
                ) : (
                    <SecondaryButton href={route('account.items')} className="w-full">ไปที่สินค้าของฉัน</SecondaryButton>
                )}
            </FlowContainer>
        </StealthTradeLayout>
    );
}
