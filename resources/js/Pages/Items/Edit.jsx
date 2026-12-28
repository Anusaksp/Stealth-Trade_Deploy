import { Head } from '@inertiajs/react';
import { TriangleAlert } from 'lucide-react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import ItemForm from '@/Components/ItemForm';

export default function Edit({ item, ...options }) {
    return (
        <StealthTradeLayout>
            <Head title="แก้ไขสินค้า" />
            <div className="mx-auto max-w-5xl px-4 py-6 text-neutral-950 lg:py-10">
                <h1 className="mb-5 text-[22px] font-bold lg:text-[28px]">แก้ไขสินค้า</h1>
                <ItemForm item={item} {...options} action={route('items.update', item.id)} submitLabel="บันทึก">
                    {['verified', 'pending'].includes(item.proof_status)
                        ? <div className="flex gap-2.5 rounded-xl bg-amber-100 px-4 py-3 text-[13px] leading-relaxed text-amber-950"><TriangleAlert size={18} className="mt-0.5 shrink-0" /><span>ถ้าเปลี่ยนชื่อ หมวดหมู่ สภาพ หรือรูป ต้องพิสูจน์สินค้าใหม่ ส่วนราคาและรายละเอียดแก้ได้โดยไม่กระทบป้าย</span></div>
                        : <span />}
                </ItemForm>
            </div>
        </StealthTradeLayout>
    );
}
