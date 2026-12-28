import { useForm } from '@inertiajs/react';
import { Btn, checkCls, Field, inputCls } from '@/Components/ui';
import { PROVINCES } from '@/utils/constants';

export default function AddressForm({ address, onDone }) {
    const { data, setData, post, patch, processing, errors } = useForm({
        label: address?.label ?? 'บ้าน', recipient_name: address?.recipient_name ?? '', phone: address?.phone ?? '',
        address_line: address?.address_line ?? '', province: address?.province ?? '', postal_code: address?.postal_code ?? '', is_default: !!address?.is_default,
    });
    const submit = (e) => {
        e.preventDefault();
        const opts = { preserveScroll: true, onSuccess: onDone };
        if (address) patch(route('account.addresses.update', address.id), opts); else post(route('account.addresses.store'), opts);
    };
    const text = (k, label, p = {}) => <Field label={label} required={p.required} error={errors[k]}><input value={data[k]} onChange={(e) => setData(k, e.target.value)} className={inputCls} {...p} /></Field>;
    return (
        <form onSubmit={submit} className="space-y-3">
            {text('recipient_name', 'ชื่อผู้รับ', { required: true, autoComplete: 'name' })}
            <div className="grid grid-cols-2 gap-3">{text('phone', 'เบอร์โทร', { type: 'tel', autoComplete: 'tel', required: true })}{text('label', 'ป้ายกำกับ', { placeholder: 'บ้าน / ที่ทำงาน', required: true })}</div>
            <Field label="ที่อยู่" required error={errors.address_line}><textarea required rows={2} value={data.address_line} onChange={(e) => setData('address_line', e.target.value)} className={inputCls} /></Field>
            <div className="grid grid-cols-2 gap-3">
                <Field label="จังหวัด" error={errors.province}><select value={data.province} onChange={(e) => setData('province', e.target.value)} className={inputCls}><option value="">เลือก</option>{[...new Set([...PROVINCES, data.province].filter(Boolean))].map((p) => <option key={p}>{p}</option>)}</select></Field>
                {text('postal_code', 'รหัสไปรษณีย์', { inputMode: 'numeric', maxLength: 5 })}
            </div>
            <label className="flex items-center gap-2.5 py-1 text-[14px]"><input type="checkbox" checked={data.is_default} onChange={(e) => setData('is_default', e.target.checked)} className={checkCls} /> ใช้เป็นที่อยู่หลัก</label>
            <Btn type="submit" disabled={processing} className="w-full">บันทึกที่อยู่</Btn>
        </form>
    );
}
