import { Head, router, usePage } from '@inertiajs/react';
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
};

/** C1 — ผู้ขายได้รับชาเลนจ์ (ผู้ซื้อเป็น "ผู้ซื้อนิรนาม" เสมอ) */
export default function Show({ challenge, item, maxMissed, responseHours }) {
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
                </div>

                {closed && !pending ? (
                    <Card className="p-6">
                        <div className="w-12 h-12 rounded-full bg-[#ececec] flex items-center justify-center">
                            <Icon name={closed.icon} size={26} />
                        </div>
                        <div className="text-xl font-bold text-neutral-900 mt-4">{closed.title}</div>
                        <div className="text-sm text-neutral-600 mt-1">{closed.desc}</div>
                    </Card>
                ) : (
                    <>
                        <Card className="p-6">
                            <div className="flex items-center justify-between">
                                <div className="text-base font-bold text-neutral-900">โจทย์ของคุณ</div>
                                <span className="text-[11px] text-neutral-500">สุ่มใหม่ทุกครั้ง</span>
                            </div>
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
