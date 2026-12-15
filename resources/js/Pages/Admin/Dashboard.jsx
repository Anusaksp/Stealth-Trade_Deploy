import { Link } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';

function StatCard({ label, value, icon, tone }) {
    return (
        <div className="bg-white rounded-2xl border border-neutral-200 p-4 flex items-center gap-3">
            <span className={`w-10 h-10 rounded-xl flex items-center justify-center material-symbols-outlined ${tone}`}>{icon}</span>
            <div>
                <div className="text-2xl font-bold text-neutral-900 leading-none">{value}</div>
                <div className="text-xs text-neutral-500 mt-1">{label}</div>
            </div>
        </div>
    );
}

export default function Dashboard({ stats, pending }) {
    return (
        <AdminLayout title="แอดมิน · ตรวจสินค้า">
            <div className="mb-5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.15em] text-neutral-400">Proof Stock · Admin</div>
                <h1 className="text-xl font-bold text-neutral-900 mt-0.5">ตรวจคำขอพิสูจน์สินค้า</h1>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
                <StatCard label="รอตรวจ" value={stats.pending} icon="pending_actions" tone="bg-amber-100 text-amber-700" />
                <StatCard label="รอผู้ขายเพิ่มเติม" value={stats.need_more_info} icon="feedback" tone="bg-blue-100 text-blue-700" />
                <StatCard label="อนุมัติวันนี้" value={stats.approved_today} icon="task_alt" tone="bg-emerald-100 text-emerald-700" />
                <StatCard label="เกิน SLA 24 ชม." value={stats.sla_overdue} icon="timer_off" tone="bg-red-100 text-red-600" />
            </div>

            {pending.length === 0 ? (
                <div className="bg-white rounded-2xl border border-neutral-200 p-16 text-center text-neutral-400">
                    ไม่มีคำขอที่รอตรวจ
                </div>
            ) : (
                <div className="space-y-3">
                    {pending.map((p) => (
                        <div key={p.id} className="bg-white rounded-2xl border border-neutral-200 p-4 flex items-center gap-4">
                            <div className="w-14 h-14 rounded-xl overflow-hidden bg-neutral-100 shrink-0">
                                {p.cover ? (
                                    <img src={`/images/${p.cover}`} alt="" className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-neutral-300 text-xs">ไม่มีรูป</div>
                                )}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-semibold text-neutral-900">{p.item_name}</span>
                                    <span className="text-xs text-neutral-400">{p.request_number}</span>
                                </div>
                                <div className="text-xs text-neutral-500 mt-0.5">ผู้ขาย: {p.seller_name}</div>
                                <div className="text-xs text-neutral-400 mt-0.5">
                                    หลักฐาน {p.evidence_count} รูป · ความมั่นใจ {p.confidence}% · {new Date(p.submitted_at).toLocaleDateString('th-TH')}
                                </div>
                            </div>
                            <div className="flex flex-col items-end gap-1 shrink-0">
                                <span className="font-mono text-xs text-neutral-600">{p.verification_code}</span>
                                <Link
                                    href={route('admin.proofs.show', p.id)}
                                    className="px-3 py-1.5 bg-neutral-900 hover:bg-black text-white text-xs font-semibold rounded-full transition-colors"
                                >
                                    ตรวจสอบหลักฐาน
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </AdminLayout>
    );
}
