import { Head, Link } from '@inertiajs/react';
import { Bot, ChevronRight, ShieldCheck, TriangleAlert } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import { cx, Empty, Tag, Thumb } from '@/Components/ui';
import { ago } from '@/utils/constants';

const AI = { approve: 'ผ่าน', reject: 'ไม่ผ่าน', unsure: 'ไม่แน่ใจ' };

export default function Index({ proofs, tab, pendingCount, aiCount }) {
    return (
        <AdminLayout>
            <Head title="ตรวจคำขอพิสูจน์" />
            <div className="mx-auto max-w-5xl px-4 py-6 text-neutral-950 lg:py-10">
                <h1 className="mt-1 text-[22px] font-bold lg:text-[28px]">ตรวจคำขอพิสูจน์</h1>
                <div className="my-4 flex flex-wrap gap-2">
                    {[['pending', `รอตรวจ ${pendingCount}`], ['ai', `AI ตัดสินแล้ว ${aiCount}`], ['done', 'แอดมินตัดสินแล้ว']].map(([k, t]) => <Link key={k} href={route('admin.proofs.index', { tab: k })} className={cx('rounded-full border px-4 py-2 text-[13px] font-medium', tab === k ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-neutral-200 bg-white')}>{t}</Link>)}
                </div>
                {proofs.length ? (
                    <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white">
                        {proofs.map((p) => {
                            const mismatch = p.photos.filter((x) => !x.code_ok).length;
                            return (
                                <li key={p.id}>
                                    <Link href={route('admin.proofs.show', p.id)} className="flex items-center gap-3 p-3.5 hover:bg-neutral-50">
                                        <Thumb path={p.cover_image} className="h-14 w-14 shrink-0 rounded-xl" />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-[14px] font-semibold">{p.item_name}</span>
                                            <span className="block text-[12px] text-neutral-600">{p.number} · {p.seller} · {ago(p.submitted_at)}</span>
                                            <span className="mt-1 flex flex-wrap gap-1.5">
                                                {p.appealed && <Tag tone="amber">ผู้ขายขอตรวจซ้ำ</Tag>}
                                                {p.ai_decision && <Tag><Bot size={12} /> AI: {AI[p.ai_decision]} {p.ai_confidence}%</Tag>}
                                                {p.ai_status === 'failed' && <Tag>AI ตรวจไม่สำเร็จ</Tag>}
                                                {p.own && <Tag>สินค้าของคุณ</Tag>}
                                                {mismatch > 0 && <Tag tone="red"><TriangleAlert size={11} /> รหัสไม่ตรง {mismatch} รูป</Tag>}
                                                {p.status === 'approved' && <Tag tone="green">อนุมัติแล้ว</Tag>}
                                                {p.status === 'rejected' && <Tag tone="red">ตีกลับ: {p.reject_reason}</Tag>}
                                            </span>
                                        </span>
                                        <span className="text-right"><b className="block text-[18px]">{p.score}%</b>{p.adjusted && <span className="text-[11px] text-neutral-500">แอดมินปรับ</span>}</span><ChevronRight size={18} className="text-neutral-500" />
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                ) : <Empty icon={ShieldCheck} title={tab === 'pending' ? 'ตรวจครบแล้ว ไม่มีคำขอค้าง' : 'ยังไม่มีรายการ'} />}
            </div>
        </AdminLayout>
    );
}
