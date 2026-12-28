import { Head } from '@inertiajs/react';
import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import ItemForm from '@/Components/ItemForm';

export default function Create(props) {
    return (
        <StealthTradeLayout>
            <Head title="ลงขายสินค้า" />
            <div className="mx-auto max-w-5xl px-4 py-6 text-neutral-950 lg:py-10">
                <h1 className="text-[22px] font-bold lg:text-[28px]">ลงขายสินค้า</h1>
                <p className="text-[13px] text-neutral-600">กรอกข้อมูลสินค้า แล้วพิสูจน์สินค้าในขั้นตอนถัดไป</p>
                <ol className="mb-5 mt-4 flex max-w-md items-center gap-2 text-[13px]">
                    <li className="flex items-center gap-2 font-semibold"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-neutral-950 text-[12px] text-white">1</span>กรอกข้อมูล</li>
                    <li aria-hidden className="h-px flex-1 bg-neutral-300" />
                    <li className="flex items-center gap-2 text-neutral-600"><span className="flex h-6 w-6 items-center justify-center rounded-full border border-neutral-400 text-[12px]">2</span>พิสูจน์สินค้า</li>
                </ol>
                <ItemForm {...props} action={route('items.store')} submitLabel="ลงขายสินค้า" />
            </div>
        </StealthTradeLayout>
    );
}
