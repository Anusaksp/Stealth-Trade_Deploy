import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import {
    BlackBanner, Card, Code, FlashError, FlowContainer, GrayBox, GrayButton, Icon, Mono, PrimaryButton,
    fmtHMS, useCountdown,
} from '@/Components/Proof/ui';

const CLOSED = {
    passed: { icon: 'task_alt', title: 'ตอบชาเลนจ์แล้ว', desc: 'ผลส่งให้ผู้ซื้อที่กดคนเดียว' },
    failed: { icon: 'report', title: 'ระบบตรวจไม่ผ่าน', desc: 'ส่งต่อให้ Supervisor ดู · ระหว่างนี้ป้ายพิสูจน์ถูกซ่อน' },
    expired: { icon: 'timer_off', title: 'หมดเวลาแล้ว', desc: 'นับเป็นพลาด 1 ครั้ง' },
    withdrawn: { icon: 'inventory', title: 'ปิดประกาศแล้ว', desc: 'คุณแจ้งว่าสินค้าไม่อยู่แล้ว (ไม่ลดคะแนน)' },
    answered: { icon: 'rate_review', title: 'ส่งคำตอบแล้ว', desc: 'ระบบตรวจรหัสและเวลาผ่าน · รอผู้ซื้อดูรูปแล้วยืนยัน (ไม่กดภายใน 24 ชม. ถือว่าผ่าน)' },
    rejected: { icon: 'block', title: 'ยกเลิกแล้ว', desc: 'Supervisor ตรวจแล้วเห็นว่าคำขอไม่เหมาะสม · ไม่นับเป็นพลาด' },
    reported: { icon: 'pause_circle', title: 'ส่งให้ Supervisor ตรวจคำขอแล้ว', desc: 'เวลาหยุดนับไว้ · ถ้าคำขอเหมาะสม คุณจะได้แจ้งเตือนให้ตอบต่อด้วยเวลาที่เหลือ' },
};

/** ผู้ขายรายงานคำขอไม่เหมาะสม (ขอข้อมูลส่วนตัว / ขอสิ่งที่ทำไม่ได้) */
function ReportRequest({ challenge }) {
    const [open, setOpen] = useState(false);
    const { data, setData, post, processing, errors } = useForm({ note: '' });

    if (!open) {
        return (
            <button type="button" onClick={() => setOpen(true)} className="w-full text-sm text-neutral-600 underline underline-offset-4">
                คำขอนี้ไม่เหมาะสม? รายงานให้ Supervisor ตรวจ
            </button>
        );
    }

    return (
        <Card className="p-4">
            <div className="text-sm font-semibold text-neutral-900">รายงานคำขอไม่เหมาะสม</div>
            <div className="text-xs text-neutral-500 mt-1">
                เวลาหยุดนับระหว่าง Supervisor ตรวจ · ถ้าคำขอไม่เหมาะสมจริง ชาเลนจ์ถูกยกเลิกและไม่นับพลาด
            </div>
            <textarea
                value={data.note}
                onChange={(e) => setData('note', e.target.value)}
                rows={2}
                maxLength={300}
                placeholder="เช่น ขอให้ถ่ายบัตรประชาชน"
                className="mt-3 w-full rounded-2xl border border-[#d6d6d6] bg-white text-neutral-900 px-3 py-2 text-sm focus:border-[#0a0a0a] focus:ring-0"
            />
            {errors.note && <div className="text-xs text-neutral-900 mt-1">{errors.note}</div>}
            <div className="grid grid-cols-2 gap-2 mt-3">
                <GrayButton onClick={() => setOpen(false)}>ยกเลิก</GrayButton>
                <PrimaryButton onClick={() => post(route('seller.challenges.report', challenge.id))} disabled={processing}>
                    ส่งให้ Supervisor
                </PrimaryButton>
            </div>
        </Card>
    );
}

/** C1 — ผู้ขายได้รับชาเลนจ์ (ผู้ซื้อเป็น "ผู้ซื้อนิรนาม" เสมอ) */
export default function Show({ challenge, item, maxMissed, responseHours, buyerStats = null }) {
    const { flash } = usePage().props;
    const left = useCountdown(challenge.expires_at);
    const pending = challenge.status === 'pending' && left > 0;
    const [confirmClose, setConfirmClose] = useState(false);
    const [closing, setClosing] = useState(false);

    const withdraw = () => {
        setClosing(true);
        router.post(route('seller.challenges.withdraw', challenge.id), {}, { onFinish: () => setClosing(false) });
    };

    const closed = CLOSED[challenge.status] ?? (left <= 0 ? CLOSED.expired : null);

    return (
        <StealthTradeLayout>
            <Head title={`ชาเลนจ์ #${challenge.label}`} />
            <FlowContainer>
                {flash?.success && <BlackBanner>{flash.success}</BlackBanner>}
                <FlashError message={flash?.error} />

                <div>
                    <Mono className="text-neutral-500">CHALLENGE #{challenge.label}</Mono>
                    <div className="flex items-center justify-between gap-3 mt-1">
                        <h1 className="text-[26px] font-bold text-neutral-900 leading-tight">{pending ? 'ชาเลนจ์ใหม่' : 'ชาเลนจ์'}</h1>
                        {pending && (
                            <span className="shrink-0 rounded-full bg-[#0a0a0a] text-white px-3 py-1.5 text-xs font-semibold">
                                เหลือ <span className="font-mono">{fmtHMS(left)}</span>
                            </span>
                        )}
                    </div>
                    <div className="text-sm text-neutral-500 mt-1 flex items-center gap-1.5">
                        <Icon name="person_off" size={16} /> จาก: {challenge.from} · {item.name}
                    </div>
                    {buyerStats && (
                        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white border border-neutral-200 px-3 py-1 text-xs text-neutral-700">
                            <Icon name="insights" size={14} /> {buyerStats.label}
                        </div>
                    )}
                </div>

                {closed && !pending ? (
                    <Card className="p-6">
                        <div className="w-12 h-12 rounded-full bg-[#ececec] flex items-center justify-center">
                            <Icon name={closed.icon} size={26} />
                        </div>
                        <div className="text-xl font-bold text-neutral-900 mt-4">{closed.title}</div>
                        <div className="text-sm text-neutral-600 mt-1">{closed.desc}</div>
                        {challenge.typed && (
                            <div className="mt-4 bg-[#f5f5f5] rounded-2xl px-4 py-3 text-sm text-neutral-900">
                                คำขอ: “{challenge.request_text}”
                                {challenge.report_note && <div className="text-xs text-neutral-500 mt-1">เหตุผลที่คุณรายงาน: {challenge.report_note}</div>}
                            </div>
                        )}
                    </Card>
                ) : (
                    <>
                        <Card className="p-6">
                            <div className="flex items-center justify-between">
                                <div className="text-base font-bold text-neutral-900">{challenge.typed ? 'คำขอจากผู้ซื้อ' : 'โจทย์ของคุณ'}</div>
                                <span className="text-[11px] text-neutral-500">รหัสสุ่มใหม่ทุกครั้ง</span>
                            </div>
                            {challenge.typed ? (
                                <ol className="mt-4 space-y-4">
                                    <li className="flex gap-3">
                                        <span className="w-7 h-7 rounded-full bg-[#0a0a0a] text-white font-mono text-sm font-bold flex items-center justify-center shrink-0">1</span>
                                        <div>
                                            <div className="text-sm text-neutral-600">ผู้ซื้อขอให้ถ่าย</div>
                                            <div className="text-base font-semibold text-neutral-900">“{challenge.request_text}”</div>
                                        </div>
                                    </li>
                                    <li className="flex gap-3">
                                        <span className="w-7 h-7 rounded-full bg-[#0a0a0a] text-white font-mono text-sm font-bold flex items-center justify-center shrink-0">2</span>
                                        <div>
                                            <div className="text-sm text-neutral-600">จำนวนรูป</div>
                                            <div className="text-base font-semibold text-neutral-900">{challenge.photo_count} รูป</div>
                                        </div>
                                    </li>
                                    <li className="flex gap-3">
                                        <span className="w-7 h-7 rounded-full bg-[#0a0a0a] text-white font-mono text-sm font-bold flex items-center justify-center shrink-0">3</span>
                                        <div>
                                            <div className="text-sm text-neutral-600">รหัสลายน้ำ</div>
                                            <Code className="text-[22px] text-neutral-900">{challenge.code}</Code>
                                            <div className="text-xs text-neutral-500">กล้องใส่ให้ทุกรูปอัตโนมัติ</div>
                                        </div>
                                    </li>
                                </ol>
                            ) : (
                            <ol className="mt-4 space-y-4">
                                <li className="flex gap-3">
                                    <span className="w-7 h-7 rounded-full bg-[#0a0a0a] text-white font-mono text-sm font-bold flex items-center justify-center shrink-0">1</span>
                                    <div>
                                        <div className="text-sm text-neutral-600">รหัสลายน้ำ</div>
                                        <Code className="text-[22px] text-neutral-900">{challenge.code}</Code>
                                        <div className="text-xs text-neutral-500">กล้องใส่ให้ทุกรูปอัตโนมัติ</div>
                                    </div>
                                </li>
                                <li className="flex gap-3">
                                    <span className="w-7 h-7 rounded-full bg-[#0a0a0a] text-white font-mono text-sm font-bold flex items-center justify-center shrink-0">2</span>
                                    <div>
                                        <div className="text-sm text-neutral-600">ถ่าย {challenge.angles.length} มุม</div>
                                        <div className="text-base font-semibold text-neutral-900">{challenge.angles.map((a) => a.label).join(' + ')}</div>
                                    </div>
                                </li>
                                <li className="flex gap-3">
                                    <span className="w-7 h-7 rounded-full bg-[#0a0a0a] text-white font-mono text-sm font-bold flex items-center justify-center shrink-0">3</span>
                                    <div>
                                        <div className="text-sm text-neutral-600">ท่าทาง</div>
                                        <div className="text-base font-semibold text-neutral-900">หมุนสินค้าเอียงประมาณ {challenge.tilt}°</div>
                                    </div>
                                </li>
                            </ol>
                            )}
                        </Card>

                        <GrayBox icon="photo_library">
                            รูปที่ถ่ายตอบจะส่งให้ผู้ซื้อที่กดคนเดียว ดูได้ 24 ชม. แล้วลบอัตโนมัติ · ระบบลบ GPS/ข้อมูลกล้องให้
                            แต่<span className="font-semibold text-neutral-900">ระวังอย่าให้เห็นหน้า เอกสาร หรือที่อยู่ในรูป</span>
                            · ถ่ายบนพื้นหลังเรียบดีที่สุด
                        </GrayBox>

                        <PrimaryButton href={route('seller.challenges.capture', challenge.id)} className="w-full">
                            <Icon name="photo_camera" size={20} /> เปิดกล้องตอบชาเลนจ์
                        </PrimaryButton>
                        <div className="text-xs text-neutral-500 text-center -mt-1">เปิดได้บนมือถือเท่านั้น · บนคอมพิวเตอร์จะแสดง QR</div>

                        {challenge.typed && <ReportRequest challenge={challenge} />}

                        {confirmClose ? (
                            <Card className="p-4">
                                <div className="text-sm font-semibold text-neutral-900">ปิดประกาศ "{item.name}"?</div>
                                <div className="text-xs text-neutral-500 mt-1">ชาเลนจ์จะถูกยกเลิก ไม่นับเป็นพลาด และไม่ลดคะแนน</div>
                                <div className="grid grid-cols-2 gap-2 mt-3">
                                    <GrayButton onClick={() => setConfirmClose(false)}>ยกเลิก</GrayButton>
                                    <PrimaryButton onClick={withdraw} disabled={closing}>ปิดประกาศ</PrimaryButton>
                                </div>
                            </Card>
                        ) : (
                            <GrayButton onClick={() => setConfirmClose(true)} className="w-full">
                                สินค้าไม่อยู่แล้ว · ปิดประกาศ
                            </GrayButton>
                        )}

                        <div className="text-xs text-neutral-500 text-center">
                            ไม่ตอบใน {responseHours} ชม. นับเป็นพลาด 1 ครั้ง · พลาด {maxMissed} ครั้ง ป้ายพิสูจน์หลุด
                            {item.missed_challenges > 0 && <> · ตอนนี้พลาดแล้ว {item.missed_challenges} ครั้ง</>}
                        </div>
                    </>
                )}
            </FlowContainer>
        </StealthTradeLayout>
    );
}
