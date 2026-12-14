import { Head, useForm, usePage } from '@inertiajs/react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import {
    BlackBanner, Card, FlashError, FlowContainer, GrayBox, GrayButton, Icon, Mono, PrimaryButton,
    ProofPill, SecondaryButton, publicStatus,
} from '@/Components/Proof/ui';

const BENEFITS = [
    { icon: 'trending_up', text: 'ผู้ซื้อมั่นใจ และสินค้าถูกแนะนำมากขึ้น' },
    { icon: 'casino', text: 'ผู้ซื้อกดชาเลนจ์ได้ ยืนยันว่ายังมีของ "ตอนนี้"' },
    { icon: 'visibility_off', text: 'ไม่มีใครเห็นชื่อ เบอร์ หรือที่อยู่ของคุณ' },
];

const STEPS = [
    { title: 'เปิดบนมือถือ', desc: 'ฟังก์ชันพิสูจน์ใช้กล้องมือถือเท่านั้น' },
    { title: 'ถ่ายสด 4 มุม', desc: 'มีลายน้ำรหัสยืนยันในทุกรูป ไม่ต้องใช้กระดาษ' },
    { title: 'แอดมินตรวจ 1 รอบ', desc: 'ภายใน 24 ชม. ผ่านแล้วได้ป้ายถาวร' },
];

const REQUEST_STATUS = {
    draft: 'กำลังถ่าย (ยังไม่ส่ง)',
    submitted: 'ส่งแล้ว · รอแอดมินตรวจ',
    approved: 'อนุมัติแล้ว',
    needs_more: 'แอดมินขอให้ถ่ายเพิ่ม',
    rejected: 'ไม่อนุมัติ',
};

export default function Intro({ item, latestRequest, justListed }) {
    const { flash } = usePage().props;
    const { data, setData, post, processing, errors } = useForm({ confirm: false });

    const start = (e) => {
        e.preventDefault();
        post(route('items.proof.start', item.id));
    };

    const pending = item.proof_status === 'pending';
    const proofed = item.proof_status === 'proofed';

    return (
        <StealthTradeLayout>
            <Head title={`พิสูจน์สินค้า · ${item.name}`} />

            <FlowContainer>
                {justListed && <BlackBanner>ลงขายสำเร็จ · {justListed}</BlackBanner>}
                <FlashError message={flash?.error || errors.confirm} />

                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl overflow-hidden bg-[#efefef] shrink-0">
                        {item.cover && <img src={`/images/${item.cover}`} alt="" className="w-full h-full object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-neutral-900 truncate">{item.name}</div>
                        <ProofPill status={publicStatus(item.proof_status)} confidence={item.proof_confidence} className="mt-1" />
                    </div>
                </div>

                {latestRequest && latestRequest.admin_note && (
                    <GrayBox icon="chat">
                        <div className="font-semibold text-neutral-900">
                            #{latestRequest.label} · {REQUEST_STATUS[latestRequest.status]}
                        </div>
                        <div className="mt-0.5 whitespace-pre-line">{latestRequest.admin_note}</div>
                    </GrayBox>
                )}

                {proofed ? (
                    <Card className="p-6 text-center">
                        <div className="w-14 h-14 rounded-full bg-[#0a0a0a] text-white flex items-center justify-center mx-auto">
                            <Icon name="verified_user" size={28} fill />
                        </div>
                        <h1 className="text-xl font-bold text-neutral-900 mt-4">สินค้านี้พิสูจน์แล้ว</h1>
                        <p className="text-sm text-neutral-500 mt-1">ป้ายนี้ถาวร · ชาเลนจ์หลังจากนี้ระบบตรวจเองโดยเทียบกับรูปต้นแบบ</p>
                        <SecondaryButton href={route('items.show', item.id)} className="w-full mt-5">ดูหน้าสินค้า</SecondaryButton>
                    </Card>
                ) : pending ? (
                    <Card className="p-6 text-center">
                        <div className="w-14 h-14 rounded-full bg-[#ececec] text-neutral-900 flex items-center justify-center mx-auto">
                            <Icon name="schedule" size={28} />
                        </div>
                        <h1 className="text-xl font-bold text-neutral-900 mt-4">รอแอดมินตรวจ</h1>
                        <p className="text-sm text-neutral-500 mt-1">แอดมินตรวจครั้งเดียว ภายใน 24 ชม.</p>
                        <PrimaryButton href={route('items.proof.review', item.id)} className="w-full mt-5">ดูสถานะคำขอ</PrimaryButton>
                    </Card>
                ) : (
                    <>
                        <Card className="p-6">
                            <div className="w-14 h-14 rounded-full bg-[#0a0a0a] text-white flex items-center justify-center">
                                <Icon name="verified_user" size={28} fill />
                            </div>
                            <Mono className="text-neutral-500 mt-5">ขั้นต่อไป · แนะนำ</Mono>
                            <h1 className="text-[24px] font-bold text-neutral-900 mt-1 leading-tight">พิสูจน์ว่าคุณมีของจริง</h1>
                            <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
                                ตอนนี้สินค้าขึ้นป้าย "ยังไม่พิสูจน์" แอดมินจะตรวจหลักฐานให้ 1 รอบ ผ่านแล้วได้ป้าย "พิสูจน์แล้ว" ถาวร
                            </p>
                            <div className="mt-4 space-y-2.5">
                                {BENEFITS.map((b) => (
                                    <div key={b.text} className="flex items-center gap-3 text-sm text-neutral-800">
                                        <span className="w-8 h-8 rounded-full bg-[#f2f2f2] flex items-center justify-center shrink-0">
                                            <Icon name={b.icon} size={18} />
                                        </span>
                                        {b.text}
                                    </div>
                                ))}
                            </div>
                        </Card>

                        <Card className="p-6">
                            <div className="text-base font-bold text-neutral-900">พิสูจน์ทำยังไง</div>
                            <ol className="mt-4 space-y-4">
                                {STEPS.map((s, i) => (
                                    <li key={s.title} className="flex gap-3">
                                        <span className="w-7 h-7 rounded-full bg-[#0a0a0a] text-white font-mono text-sm font-bold flex items-center justify-center shrink-0">
                                            {i + 1}
                                        </span>
                                        <div>
                                            <div className="text-sm font-semibold text-neutral-900">{s.title}</div>
                                            <div className="text-xs text-neutral-500 mt-0.5">{s.desc}</div>
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        </Card>

                        <GrayBox icon="lightbulb">
                            <div className="font-semibold text-neutral-900">เตรียม</div>
                            <div className="mt-0.5">สินค้าอยู่กับตัว · ที่สว่าง พื้นหลังเรียบ · กล้องใส่ลายน้ำรหัสให้เอง</div>
                        </GrayBox>

                        <form onSubmit={start} className="space-y-3">
                            <label className="flex items-start gap-3 bg-white border border-[#e2e2e2] rounded-2xl p-4 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={data.confirm}
                                    onChange={(e) => setData('confirm', e.target.checked)}
                                    className="mt-0.5 w-5 h-5 rounded-md border-neutral-400 text-neutral-900 focus:ring-neutral-900"
                                />
                                <span className="text-sm text-neutral-800">
                                    ฉันยืนยันว่าสินค้าอยู่ในครอบครองของฉันจริง และข้อมูลที่ลงขายเป็นความจริง
                                </span>
                            </label>

                            <PrimaryButton type="submit" disabled={!data.confirm || processing || !item.can_start} className="w-full">
                                <Icon name="photo_camera" size={20} /> พิสูจน์สินค้าเลย
                            </PrimaryButton>
                            <GrayButton href={route('account.items')} className="w-full">ไว้ทีหลัง</GrayButton>
                        </form>
                    </>
                )}
            </FlowContainer>
        </StealthTradeLayout>
    );
}
