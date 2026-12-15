import { Link, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';

const SLOT_LABELS = {
    front: 'ด้านหน้า',
    back: 'ด้านหลัง',
    side: 'ด้านข้าง',
    detail: 'ตำหนิ / ซีเรียล',
    code: 'รูปคู่รหัส',
    receipt: 'ใบเสร็จ',
    box: 'กล่อง',
    invoice: 'ใบกำกับภาษี',
    video: 'วิดีโอ',
};

const inputCls =
    'w-full rounded-xl border border-neutral-300 bg-white text-neutral-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-500 focus:border-neutral-500';

function formatPrice(p) {
    return Number(p).toLocaleString('th-TH', { maximumFractionDigits: 2 });
}

export default function Review({ proof }) {
    const { data, setData, post, processing } = useForm({ action: 'approve', admin_note: '' });

    const submit = (e) => {
        e.preventDefault();
        post(route('admin.proofs.review', proof.id));
    };

    const actions = [
        { key: 'approve', label: 'อนุมัติ', desc: 'ยืนยันสินค้า · ความมั่นใจ +15%', selected: 'border-emerald-400 bg-emerald-50' },
        { key: 'reject', label: 'ปฏิเสธ', desc: 'หลักฐานไม่ผ่าน', selected: 'border-red-400 bg-red-50' },
        { key: 'need_more_info', label: 'ขอข้อมูลเพิ่มเติม', desc: 'ให้ผู้ขายแก้ไขและส่งใหม่', selected: 'border-amber-400 bg-amber-50' },
    ];

    return (
        <AdminLayout title={`ตรวจสอบ ${proof.request_number}`}>
            <div className="mb-4">
                <Link href={route('admin.index')} className="text-sm text-neutral-500 hover:text-neutral-700">
                    ← กลับไปรายการ
                </Link>
            </div>

            <div className="grid lg:grid-cols-3 gap-5">
                {/* Left: item + evidence */}
                <div className="lg:col-span-2 space-y-5">
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4 flex items-center gap-4">
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-neutral-100 shrink-0">
                            {proof.item.cover ? (
                                <img src={`/images/${proof.item.cover}`} alt="" className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-neutral-300 text-xs">ไม่มีรูป</div>
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold text-neutral-900">{proof.item.name}</span>
                                <span className="text-xs text-neutral-400">{proof.request_number}</span>
                            </div>
                            <div className="text-sm text-neutral-500 mt-0.5">
                                ฿{formatPrice(proof.item.price)} · ผู้ขาย: {proof.item.seller_name}
                            </div>
                            <div className="text-xs text-neutral-400 mt-0.5">
                                ส่งเมื่อ {proof.submitted_at ? new Date(proof.submitted_at).toLocaleString('th-TH') : '—'}
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                        <h2 className="text-sm font-bold text-neutral-900 mb-3">หลักฐาน ({proof.photos.length} รูป)</h2>
                        {proof.photos.length === 0 ? (
                            <div className="text-sm text-neutral-400 text-center py-8">ไม่มีรูปหลักฐาน</div>
                        ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                {proof.photos.map((ph, i) => (
                                    <div key={i} className="space-y-1">
                                        <div className="aspect-square rounded-xl overflow-hidden bg-neutral-100 border border-neutral-200">
                                            <img src={`/images/${ph.path}`} alt={SLOT_LABELS[ph.slot] ?? ph.slot} className="w-full h-full object-cover" />
                                        </div>
                                        <div className="text-[11px] text-neutral-500 text-center">{SLOT_LABELS[ph.slot] ?? ph.slot}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right: details + action */}
                <div className="space-y-5">
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-2 text-sm">
                        <div className="flex items-center justify-between">
                            <span className="text-neutral-400">รหัสยืนยัน</span>
                            <span className="font-mono font-semibold text-neutral-900">{proof.verification_code}</span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-neutral-400">ระดับความมั่นใจ</span>
                            <span className="font-bold text-neutral-900">{proof.confidence}%</span>
                        </div>
                        {(proof.brand || proof.model) && (
                            <div className="flex items-center justify-between">
                                <span className="text-neutral-400">ยี่ห้อ / รุ่น</span>
                                <span className="text-neutral-800">{[proof.brand, proof.model].filter(Boolean).join(' ')}</span>
                            </div>
                        )}
                        {proof.serial_number && (
                            <div className="flex items-center justify-between">
                                <span className="text-neutral-400">เลขซีเรียล</span>
                                <span className="text-neutral-800">{proof.serial_number}</span>
                            </div>
                        )}
                        {proof.condition && (
                            <div className="flex items-center justify-between">
                                <span className="text-neutral-400">สภาพ</span>
                                <span className="text-neutral-800">{proof.condition}</span>
                            </div>
                        )}
                    </div>

                    {proof.defects && (
                        <div className="bg-white rounded-2xl border border-neutral-200 p-4">
                            <h3 className="text-sm font-bold text-neutral-900 mb-1">ตำหนิที่ผู้ขายแจ้ง</h3>
                            <p className="text-sm text-neutral-600 whitespace-pre-line">{proof.defects}</p>
                        </div>
                    )}

                    <form onSubmit={submit} className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-3">
                        <h3 className="text-sm font-bold text-neutral-900">ผลการตรวจ</h3>
                        <div className="space-y-2">
                            {actions.map((a) => (
                                <label
                                    key={a.key}
                                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer ${
                                        data.action === a.key ? a.selected : 'border-neutral-200 hover:border-neutral-300'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="action"
                                        checked={data.action === a.key}
                                        onChange={() => setData('action', a.key)}
                                        className="mt-0.5"
                                    />
                                    <div>
                                        <div className="text-sm font-semibold text-neutral-900">{a.label}</div>
                                        <div className="text-xs text-neutral-500">{a.desc}</div>
                                    </div>
                                </label>
                            ))}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-neutral-700 mb-1">หมายเหตุถึงผู้ขาย (ไม่บังคับ)</label>
                            <textarea
                                rows={3}
                                value={data.admin_note}
                                onChange={(e) => setData('admin_note', e.target.value)}
                                className={inputCls}
                                placeholder="เช่น เลขซีเรียลไม่ชัด ขอให้ถ่ายใหม่"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full px-4 py-2.5 bg-neutral-900 hover:bg-black disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors"
                        >
                            {processing ? 'กำลังบันทึก...' : 'บันทึกผลการตรวจ'}
                        </button>
                    </form>
                </div>
            </div>
        </AdminLayout>
    );
}
