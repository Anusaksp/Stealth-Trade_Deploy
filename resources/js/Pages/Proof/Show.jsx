import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Clock, Copy, EyeOff, RotateCcw, ShieldCheck, ShieldX, Smartphone } from 'lucide-react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import AiProgress from '@/Components/AiProgress';
import { Btn, Card, cx, Eyebrow, Lightbox, LivePhoto, Tag, Thumb } from '@/Components/ui';
import { angleLabel, baht, dayTime } from '@/utils/constants';

function CopyLink() {
    const [ok, setOk] = useState(false);
    const copy = async () => {
        try { await navigator.clipboard.writeText(window.location.href); setOk(true); setTimeout(() => setOk(false), 2000); } catch { /* เบราว์เซอร์ไม่อนุญาต */ }
    };
    return <Btn variant="outline" size="sm" onClick={copy}><Copy size={14} /> {ok ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}</Btn>;
}

function Start({ item, aiEnabled }) {
    const steps = ['ถ่ายสดผ่านกล้องในเว็บ ครบ 4 ด้าน', 'ระบบพิมพ์รหัสยืนยันลงบนรูปทุกใบ', aiEnabled ? 'AI ตรวจให้ทันที ถ้าไม่แน่ใจทีมงานจะตรวจต่อใน 1-2 วัน' : 'ทีมงานตรวจและแจ้งผลใน 1-2 วัน'];
    return (
        <>
            <Card className="flex items-center gap-3">
                <Thumb path={item.cover_image} className="h-16 w-16 shrink-0 rounded-xl" />
                <div className="min-w-0"><div className="truncate text-[15px] font-semibold">{item.name}</div><div className="text-[13px] text-neutral-600">{baht(item.price)}</div></div>
            </Card>
            <Card>
                <ol className="space-y-3">
                    {steps.map((s, i) => <li key={s} className="flex items-center gap-3 text-[14px]"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-[12px] font-bold text-white">{i + 1}</span>{s}</li>)}
                </ol>
                {aiEnabled && <p className="mt-4 rounded-xl bg-neutral-100 px-3.5 py-3 text-[12.5px] leading-relaxed text-neutral-700">รูปและข้อมูลสินค้าจะถูกส่งให้ Google Gemini ช่วยตรวจ อย่าถ่ายติดใบหน้า เอกสาร หรือข้อมูลส่วนตัว</p>}
                {item.status === 'sold'
                    ? <p className="mt-5 text-[14px] text-neutral-600">สินค้าขายแล้ว ไม่ต้องพิสูจน์เพิ่ม</p>
                    : <Btn href={route('proofs.camera', item.id)} className="mt-5 w-full"><Camera size={18} /> เริ่มถ่ายรูปพิสูจน์</Btn>}
                <Btn href={route('account.items')} variant="ghost" className="mt-1 w-full">ไว้ทีหลัง</Btn>
            </Card>
            <div className="hidden items-center gap-4 rounded-2xl bg-neutral-200/50 p-4 text-[13px] lg:flex"><Smartphone size={20} className="shrink-0" /><span className="flex-1">ถ่ายด้วยมือถือสะดวกกว่า เปิดลิงก์หน้านี้บนมือถือด้วยบัญชีเดียวกัน</span><CopyLink /></div>
        </>
    );
}

export default function Show({ item, proof, aiEnabled, canAppeal }) {
    const [zoom, setZoom] = useState(null);
    const waitingAi = proof?.status === 'pending' && ['queued', 'running'].includes(proof.ai_status);
    const asked = useRef(null);
    const reload = () => router.reload({ only: ['proof', 'item', 'canAppeal', 'auth'] });
    useEffect(() => {
        if (!waitingAi) return undefined;
        if (proof.ai_status === 'queued' && asked.current !== proof.id) {
            asked.current = proof.id;
            window.axios.post(route('proofs.ai', item.id)).catch(() => {}).finally(reload);
        }
        return undefined;
    }, [waitingAi, proof?.id]);
    const passed = proof?.status === 'approved';
    const failed = proof?.status === 'rejected';
    const okCodes = proof?.photos.every((p) => p.code_ok);
    const four = proof?.photos.filter((p) => p.angle !== 'defect').length ?? 0;
    const steps = proof && [
        ['ส่งคำขอแล้ว', dayTime(proof.submitted_at), true],
        [proof.decided_by === 'ai' || waitingAi ? 'AI ตรวจสอบรูปถ่าย' : 'ทีมงานตรวจสอบรูปถ่าย', proof.reviewed_at ? dayTime(proof.reviewed_at) : waitingAi ? 'ใช้เวลาไม่เกิน 2 นาที' : 'ใช้เวลาประมาณ 1-2 วัน', !!proof.reviewed_at],
        ['แจ้งผล', passed ? `ผ่าน ความมั่นใจ ${proof.score}%` : failed ? 'ไม่ผ่าน' : 'รอผล', !!proof.reviewed_at],
    ];
    const checks = proof && [
        ['ถ่ายจากกล้องในเว็บทุกรูป', true],
        [okCodes ? 'รหัสยืนยันถูกต้องทุกรูป' : 'รหัสยืนยันบางรูปไม่ตรง', okCodes],
        ['ลบข้อมูลตำแหน่งออกจากรูปแล้ว', true],
    ];

    return (
        <StealthTradeLayout>
            <Head title="พิสูจน์สินค้า" />
            <div className={cx('mx-auto px-4 py-6 text-neutral-950 lg:py-10', proof ? 'max-w-5xl' : 'max-w-xl')}>
                <Eyebrow>Proof of Stock{proof && ` · คำขอ ${proof.number}`}</Eyebrow>
                <h1 className="mb-4 mt-1 text-[22px] font-bold lg:text-[28px]">{proof ? 'ผลการพิสูจน์สินค้า' : 'พิสูจน์ว่ามีสินค้าจริง'}</h1>
                {!proof ? <div className="space-y-4"><Start item={item} aiEnabled={aiEnabled} /></div> : (
                    <div className="space-y-4 lg:grid lg:grid-cols-[1fr_1.3fr] lg:items-start lg:gap-5 lg:space-y-0">
                        <div className="space-y-4">
                            <section className={cx('rounded-2xl p-5', failed ? 'border border-red-200 bg-red-50' : 'bg-neutral-950 text-white')}>
                                <h2 className="flex items-center gap-2 text-[18px] font-bold">
                                    {passed ? <ShieldCheck size={22} className="text-emerald-400" /> : failed ? <ShieldX size={22} className="text-red-700" /> : <Clock size={22} />}
                                    {passed ? 'ผ่านการพิสูจน์' : failed ? 'ยังไม่ผ่านการพิสูจน์' : waitingAi ? 'AI กำลังตรวจรูปของคุณ' : 'กำลังตรวจสอบ'}
                                </h2>
                                <p className="mt-2 text-[14px] leading-relaxed">
                                    {passed && <>{item.name} ได้รับป้าย <b>พิสูจน์แล้ว {proof.score}%</b> และแสดงบนหน้าสินค้าแล้ว</>}
                                    {failed && <>เหตุผล: <b>{proof.reject_reason}</b>{proof.note && <span className="mt-1 block whitespace-pre-line">{proof.note}</span>}</>}
                                    {!passed && !failed && (waitingAi ? 'ผลจะขึ้นที่หน้านี้เอง ไม่ต้องกดรีเฟรช' : 'ทีมงานกำลังดูให้ สินค้ายังแสดงในตลาดตามปกติระหว่างรอผล')}
                                </p>
                                {waitingAi && <div className="mt-4 rounded-xl bg-white/10 p-4"><AiProgress proofId={proof.id} onDone={reload} /></div>}
                                <div className="mt-4 flex gap-2">
                                    {failed && item.status !== 'sold'
                                        ? <Btn size="sm" href={route('proofs.camera', item.id)} className="flex-1"><RotateCcw size={14} /> ถ่ายใหม่</Btn>
                                        : <Link href={route('items.show', item.id)} className="flex-1 rounded-full bg-white py-2.5 text-center text-[13px] font-semibold text-neutral-950 hover:bg-neutral-200">ดูหน้าสินค้า</Link>}
                                    <Link href={route('account.items')} className="flex-1 rounded-full border border-neutral-400 py-2 text-center text-[13px] font-semibold leading-6 hover:border-current">สินค้าของฉัน</Link>
                                </div>
                            </section>
                            {canAppeal && <Card><h2 className="text-[15px] font-bold">คิดว่า AI ตรวจผิด?</h2><p className="mt-1 text-[13px] text-neutral-600">ส่งรูปชุดเดิมให้ทีมงานตรวจซ้ำได้ 1 ครั้ง ใช้เวลาประมาณ 1-2 วัน</p><Btn variant="outline" size="sm" className="mt-3 w-full" onClick={() => router.post(route('proofs.appeal', item.id), {}, { preserveScroll: true })}>ขอให้ทีมงานตรวจซ้ำ</Btn></Card>}
                            <Card>
                                <Eyebrow className="mb-3">ขั้นตอน</Eyebrow>
                                <ol className="space-y-4">
                                    {steps.map(([t, d, done]) => (
                                        <li key={t} className="flex gap-3">
                                            <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full', done ? 'bg-neutral-950 text-white' : 'border border-neutral-300 text-neutral-400')}>{done ? <Check size={13} /> : <Clock size={13} />}</span>
                                            <div><div className="text-[14px] font-semibold">{t}</div><div className="text-[12.5px] text-neutral-600">{d}</div></div>
                                        </li>
                                    ))}
                                </ol>
                            </Card>
                        </div>
                        <div className="space-y-4">
                            <Card>
                                <div className="mb-3 flex items-center justify-between"><h2 className="text-[16px] font-bold">รูปที่ส่งตรวจ</h2><Tag tone="black">{four}/4 มุม</Tag></div>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">{proof.photos.map((p) => <LivePhoto key={p.id} photo={p} label={angleLabel(p.angle)} onOpen={setZoom} />)}</div>
                            </Card>
                            <Card>
                                <h2 className="mb-3 text-[16px] font-bold">รายการที่ตรวจสอบ</h2>
                                <ul className="space-y-2.5">{checks.map(([t, ok]) => <li key={t} className="flex items-center gap-2.5 text-[14px]"><span className={cx('flex h-6 w-6 items-center justify-center rounded-full', ok ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700')}>{ok ? <Check size={13} /> : '!'}</span>{t}</li>)}</ul>
                            </Card>
                            <p className="flex items-center gap-2 rounded-xl bg-neutral-200/50 px-4 py-3 text-[12.5px]"><EyeOff size={16} className="shrink-0" /> ทีมงานเห็นเพียงนามแฝงของคุณ และไม่ส่งชื่อผู้ขายให้ AI</p>
                        </div>
                    </div>
                )}
            </div>
            <Lightbox photo={zoom} onClose={() => setZoom(null)} />
        </StealthTradeLayout>
    );
}
