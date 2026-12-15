import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';

function formatPrice(price) {
    return Number(price).toLocaleString('th-TH', { maximumFractionDigits: 2 });
}

function ItemCard({ item }) {
    const cover = item.images?.[0]?.path;
    return (
        <Link
            href={route('items.show', item.id)}
            className="group bg-white rounded-2xl border border-neutral-200 shadow-sm hover:shadow-md hover:border-neutral-300 transition-all overflow-hidden flex flex-col"
        >
            <div className="aspect-square bg-neutral-100 overflow-hidden">
                {cover ? (
                    <img src={`/images/${cover}`} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" />
                ) : (
                    <div className="w-full h-full flex items-center justify-center text-neutral-300">ไม่มีรูป</div>
                )}
            </div>
            <div className="p-3 flex flex-col gap-1">
                <div className="text-sm font-semibold text-neutral-800 truncate">{item.name}</div>
                <div className="text-neutral-900 font-bold">฿{formatPrice(item.price)}</div>
            </div>
        </Link>
    );
}

export default function Show({ item, canManage, related }) {
    const [idx, setIdx] = useState(0);
    const [showWarning, setShowWarning] = useState(false);
    const images = item.images ?? [];
    const active = images[idx] ?? images[0];
    const verification = item.verification;
    const isVerified = verification?.status === 'verified';
    const needsWarning = !canManage && !isVerified;

    return (
        <StealthTradeLayout>
            <Head title={item.name} />

            <div className="mx-auto w-full max-w-4xl px-4 py-6">
                <div className="grid md:grid-cols-2 gap-6">
                    {/* Gallery */}
                    <div>
                        <div className="aspect-square bg-neutral-100 rounded-2xl overflow-hidden border border-neutral-200 relative">
                            {active ? (
                                <img src={`/images/${active.path}`} alt={item.name} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-neutral-300">ไม่มีรูป</div>
                            )}
                            {!canManage && (
                                <span
                                    className={`absolute top-2 left-2 text-[11px] px-2.5 py-1 rounded-full ${
                                        isVerified ? 'bg-neutral-900 text-white' : 'border border-dashed border-neutral-400 bg-white/90 text-neutral-500'
                                    }`}
                                >
                                    {isVerified ? `พิสูจน์แล้ว · ${verification.confidence}%` : 'ยังไม่พิสูจน์'}
                                </span>
                            )}
                        </div>
                        {images.length > 1 && (
                            <div className="mt-3 flex gap-2 overflow-x-auto">
                                {images.map((img, i) => (
                                    <button
                                        key={img.id ?? i}
                                        type="button"
                                        onClick={() => setIdx(i)}
                                        className={`w-16 h-16 shrink-0 rounded-lg overflow-hidden border-2 ${i === idx ? 'border-neutral-500' : 'border-transparent'}`}
                                    >
                                        <img src={`/images/${img.path}`} alt="" className="w-full h-full object-cover" />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Info */}
                    <div className="space-y-4">
                        <div>
                            <div className="text-xs text-neutral-400 font-semibold uppercase tracking-wide">{item.item_type}</div>
                            <h1 className="text-2xl font-bold text-neutral-900 mt-1">{item.name}</h1>
                        </div>

                        <div className="text-3xl font-bold text-neutral-900">฿{formatPrice(item.price)}</div>

                        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-sm text-neutral-500">
                            <span className="material-symbols-outlined text-[16px] text-emerald-600">verified</span>
                            <span>ขายโดย</span>
                            <Link href={route('sellers.show', item.seller_id)} className="font-medium text-neutral-900 underline hover:opacity-80">
                                {item.seller_name}
                            </Link>
                            <span>·</span>
                            <span>{new Date(item.created_at).toLocaleDateString('th-TH')}</span>
                        </div>

                        {!canManage &&
                            (isVerified ? (
                                <>
                                    <div className="rounded-xl bg-neutral-900 text-neutral-100 p-4 space-y-3">
                                        <div className="text-[10px] font-semibold tracking-[0.15em] text-neutral-400 uppercase">
                                            Proof of Stock · Verified{' '}
                                            {verification.reviewed_at ? new Date(verification.reviewed_at).toLocaleDateString('th-TH') : ''}
                                        </div>
                                        <div className="text-sm text-neutral-100">ผู้ขายพิสูจน์แล้วว่ามีของจริง</div>
                                        <div>
                                            <div className="flex items-center justify-between text-xs text-neutral-300 mb-1.5">
                                                <span>ระดับความมั่นใจ</span>
                                                <span className="text-lg font-bold text-white">{verification.confidence}%</span>
                                            </div>
                                            <div className="h-1.5 rounded-full bg-neutral-700 overflow-hidden">
                                                <div className="h-full bg-emerald-400" style={{ width: `${verification.confidence}%` }} />
                                            </div>
                                        </div>
                                        <ul className="space-y-1.5 text-xs text-neutral-300">
                                            <li className="flex items-center gap-2">
                                                <span className="material-symbols-outlined text-[15px] text-emerald-400">check_circle</span>
                                                รูปจริง 4 มุม (ตรวจ EXIF แล้ว)
                                            </li>
                                            <li className="flex items-center gap-2">
                                                <span className="material-symbols-outlined text-[15px] text-emerald-400">check_circle</span>
                                                รูปคู่รหัสยืนยัน {verification.verification_code}
                                            </li>
                                            <li className="flex items-center gap-2">
                                                <span className="material-symbols-outlined text-[15px] text-emerald-400">check_circle</span>
                                                ข้อมูลตรงกับรุ่นสินค้า
                                            </li>
                                            <li className="flex items-center gap-2">
                                                <span className="material-symbols-outlined text-[15px] text-emerald-400">check_circle</span>
                                                แอดมินตรวจและอนุมัติ
                                            </li>
                                        </ul>
                                    </div>

                                    {verification.defects && (
                                        <div className="rounded-xl border border-neutral-200 p-4">
                                            <div className="text-sm font-semibold text-neutral-900">ตำหนิที่ผู้ขายแจ้ง</div>
                                            <p className="text-sm text-neutral-600 mt-1 whitespace-pre-line">{verification.defects}</p>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="space-y-2">
                                    <span className="inline-block text-xs px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-500">
                                        ยังไม่ยืนยัน · ความมั่นใจ 0%
                                    </span>
                                    <div className="rounded-xl bg-neutral-100 p-4 text-xs text-neutral-500 space-y-1.5">
                                        <p className="flex items-center gap-1.5">
                                            <span className="material-symbols-outlined text-[15px]">lock</span>
                                            ชำระเงินจะถูกพักไว้จนกว่าจะยืนยันรับสินค้า
                                        </p>
                                        <p>จัดส่งผ่านตัวกลาง เพื่อความปลอดภัยในการซื้อขาย</p>
                                    </div>
                                </div>
                            ))}

                        {item.description && (
                            <div className="pt-1">
                                <h2 className="text-sm font-semibold text-neutral-700 mb-1">รายละเอียด</h2>
                                <p className="text-sm text-neutral-600 whitespace-pre-line">{item.description}</p>
                            </div>
                        )}

                        {item.pickup_address && (
                            <div className="pt-1">
                                <h2 className="text-sm font-semibold text-neutral-700 mb-1">จุดนัดรับ/จัดส่ง</h2>
                                <p className="text-sm text-neutral-600">
                                    {item.pickup_address.label} · {item.pickup_address.address_line}
                                    {item.pickup_address.province ? `, ${item.pickup_address.province}` : ''}
                                    {item.pickup_address.postal_code ? ` ${item.pickup_address.postal_code}` : ''}
                                </p>
                            </div>
                        )}

                        {canManage ? (
                            <div className="flex gap-2 pt-2">
                                <Link
                                    href={route('items.edit', item.id)}
                                    className="px-4 py-2.5 bg-white border border-neutral-300 hover:border-neutral-500 text-sm font-medium rounded-xl transition-colors text-neutral-700"
                                >
                                    แก้ไข
                                </Link>
                                <DeleteButton itemId={item.id} />
                            </div>
                        ) : (
                            <div className="flex gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => (needsWarning ? setShowWarning(true) : router.get(route('orders.checkout', item.id)))}
                                    className="flex-1 px-4 py-3 bg-neutral-900 hover:bg-black text-white text-sm font-semibold rounded-xl transition-colors text-center"
                                >
                                    ซื้อเลย
                                </button>
                                
                            </div>
                        )}

                        {/* Trust / delivery info box */}
                        <div className="bg-neutral-100 rounded-lg p-4 space-y-3">
                            <div className="flex items-start gap-3">
                                <span className="material-symbols-outlined text-[20px] text-neutral-500 shrink-0">local_shipping</span>
                                <div>
                                    <div className="text-sm font-medium text-neutral-900">จัดส่งฟรี</div>
                                    <div className="text-xs text-neutral-500 mt-0.5">ไม่มีค่าจัดส่งสำหรับสินค้าทุกรายการ</div>
                                </div>
                            </div>
                            <div className="flex items-start gap-3">
                                <span className="material-symbols-outlined text-[20px] text-neutral-500 shrink-0">verified_user</span>
                                <div>
                                    <div className="text-sm font-medium text-neutral-900">ร้านค้าที่ตรวจสอบแล้ว</div>
                                    <div className="text-xs text-neutral-500 mt-0.5">ร้านค้าผ่านการยืนยันตัวตนจากแพลตฟอร์ม</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Related */}
                {related && related.length > 0 && (
                    <div className="mt-10">
                        <h2 className="text-lg font-bold text-neutral-900 mb-3">สินค้าอื่นของร้าน</h2>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {related.map((r) => (
                                <ItemCard key={r.id} item={r} />
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {showWarning && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/50" onClick={() => setShowWarning(false)} />
                    <div className="relative bg-white rounded-2xl shadow-xl max-w-sm w-full p-6">
                        <span className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-2xl material-symbols-outlined">
                            warning
                        </span>
                        <h3 className="text-lg font-bold text-neutral-900 mt-3">สินค้ายังไม่ได้รับการยืนยัน</h3>
                        <p className="text-sm text-neutral-500 mt-2">ผู้ขายยังไม่ได้ยืนยันว่าสินค้ามีอยู่จริง โปรดตรวจสอบรายละเอียดและสอบถามผู้ขายก่อนสั่งซื้อ</p>
                        <p className="text-xs text-neutral-400 mt-2">ชำระเงินจะถูกพักไว้จนกว่าจะยืนยันรับสินค้า หากสินค้าไม่ตรงตามที่ลงขายสามารถขอคืนเงินได้</p>
                        <div className="mt-5 flex flex-col gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowWarning(false);
                                    router.get(route('orders.checkout', item.id));
                                }}
                                className="w-full px-4 py-2.5 bg-neutral-900 hover:bg-black text-white text-sm font-semibold rounded-xl transition-colors"
                            >
                                เข้าใจแล้ว ดำเนินการซื้อต่อ
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowWarning(false);
                                    router.get(route('items.index'), { verified: 1 });
                                }}
                                className="w-full px-4 py-2.5 border border-neutral-300 text-neutral-700 text-sm font-semibold rounded-xl hover:border-neutral-500 transition-colors"
                            >
                                ดูสินค้าที่ยืนยันแล้ว
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </StealthTradeLayout>
    );
}

function DeleteButton({ itemId }) {
    const { delete: destroy, processing } = useForm();

    const onDelete = () => {
        if (confirm('ต้องการลบสินค้านี้หรือไม่?')) {
            destroy(route('items.destroy', itemId));
        }
    };

    return (
        <button
            type="button"
            onClick={onDelete}
            disabled={processing}
            className="px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-600 text-sm font-medium rounded-xl transition-colors"
        >
            ลบสินค้า
        </button>
    );
}
