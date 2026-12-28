import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import { MapPin, Plus } from 'lucide-react';
import AccountLayout from '@/Layouts/AccountLayout';
import AddressForm from '@/Components/AddressForm';
import { Btn, Card, Empty, Sheet, Tag } from '@/Components/ui';

export default function Addresses({ addresses }) {
    const [edit, setEdit] = useState(null); // null | 'new' | address
    const opts = { preserveScroll: true };
    return (
        <AccountLayout active="addresses" title="ที่อยู่จัดส่ง" subtitle="ผู้ขายจะไม่เห็นที่อยู่ของคุณ" action={<Btn size="sm" onClick={() => setEdit('new')}><Plus size={15} /> เพิ่ม</Btn>}>
            <Head title="ที่อยู่จัดส่ง" />
            {addresses.length === 0 ? <Empty icon={MapPin} title="ยังไม่มีที่อยู่จัดส่ง">เพิ่มที่อยู่ไว้ก่อน จะได้สั่งซื้อเร็วขึ้น</Empty> : (
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    {addresses.map((a) => (
                        <Card key={a.id}>
                            <div className="flex items-center gap-2"><b className="text-[15px]">{a.label || 'ที่อยู่'}</b>{a.is_default && <Tag tone="black">หลัก</Tag>}</div>
                            <p className="mt-1.5 text-[14px]">{a.recipient_name}{a.phone && ` · ${a.phone}`}</p>
                            <p className="text-[13px] leading-relaxed text-neutral-600">{[a.address_line, a.province, a.postal_code].filter(Boolean).join(' ')}</p>
                            <div className="mt-3 flex gap-4 border-t border-neutral-100 pt-3 text-[13px] font-semibold">
                                <button type="button" onClick={() => setEdit(a)}>แก้ไข</button>
                                {!a.is_default && <button type="button" onClick={() => router.patch(route('account.addresses.default', a.id), {}, opts)}>ตั้งเป็นหลัก</button>}
                                <button type="button" className="ml-auto text-red-700" onClick={() => window.confirm('ลบที่อยู่นี้?') && router.delete(route('account.addresses.destroy', a.id), opts)}>ลบ</button>
                            </div>
                        </Card>
                    ))}
                </div>
            )}
            <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'เพิ่มที่อยู่' : 'แก้ไขที่อยู่'}><AddressForm address={edit === 'new' ? null : edit} onDone={() => setEdit(null)} /></Sheet>
        </AccountLayout>
    );
}
