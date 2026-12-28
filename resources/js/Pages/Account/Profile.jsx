import { Head, useForm, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { Camera, ExternalLink, User } from 'lucide-react';
import AccountLayout, { AccountMenu } from '@/Layouts/AccountLayout';
import { Btn, Card, Field, inputCls, Thumb } from '@/Components/ui';
import { compressImage } from '@/utils/compressImage';
import { baht, PROVINCES } from '@/utils/constants';

export default function Profile({ profile, summary }) {
    const { auth } = usePage().props;
    const [preview, setPreview] = useState(null);
    const { data, setData, post, processing, errors } = useForm({
        display_name: profile?.display_name ?? '', shop_handle: profile?.shop_handle ?? '', phone: profile?.phone ?? '',
        province: profile?.province ?? '', bio: profile?.bio ?? '', avatar: null,
    });
    useEffect(() => {
        if (!data.avatar) { setPreview(null); return undefined; }
        const u = URL.createObjectURL(data.avatar);
        setPreview(u);
        return () => URL.revokeObjectURL(u);
    }, [data.avatar]);
    const avatar = preview ?? (profile?.avatar_path ? `/images/${profile.avatar_path}` : null);
    const pic = (cls, Icon) => (avatar ? <Thumb src={avatar} className={`${cls} rounded-full`} /> : <span className={`${cls} flex items-center justify-center rounded-full bg-neutral-100 text-neutral-600`}><Icon size={20} /></span>);
    const stats = [['พอยท์', baht(profile?.balance)], ['คำสั่งซื้อ', summary.orders], ['ชาเลนจ์ที่ใช้', `${summary.challenges}/${summary.challengeLimit}`]];

    return (
        <AccountLayout active="profile" title="บัญชีของฉัน">
            <Head title="บัญชีของฉัน" />
            <div className="space-y-4">
                <Card>
                    <div className="flex items-center gap-3">
                        {pic('h-12 w-12 shrink-0', User)}
                        <div className="min-w-0 flex-1"><div className="truncate text-[16px] font-bold">{profile?.display_name || auth.user.name}</div><div className="truncate text-[12.5px] text-neutral-600">{profile?.shop_handle || 'ยังไม่ได้ตั้งชื่อร้าน'}</div></div>
                        <Btn size="sm" variant="outline" href={route('sellers.show', auth.user.id)}><ExternalLink size={14} /> หน้าร้าน</Btn>
                    </div>
                    <dl className="mt-4 grid grid-cols-3 gap-2">{stats.map(([k, v]) => <div key={k} className="rounded-xl bg-neutral-100 px-3 py-2.5"><dt className="text-[11.5px] text-neutral-600">{k}</dt><dd className="truncate text-[16px] font-bold">{v}</dd></div>)}</dl>
                </Card>
                <Card className="!py-1 lg:hidden"><AccountMenu extra={{ wallet: baht(profile?.balance) }} /></Card>
                <Card>
                    <h2 className="mb-4 text-[16px] font-bold">ข้อมูลร้านค้า</h2>
                    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); post(route('account.profile.update'), { forceFormData: true, preserveScroll: true, onSuccess: () => setData('avatar', null) }); }}>
                        <div className="flex items-center gap-3">
                            {pic('h-12 w-12 shrink-0', Camera)}
                            <div className="flex-1"><div className="text-[14px] font-semibold">รูปโปรไฟล์ร้าน</div><div className="text-[12px] text-neutral-600">แสดงบนหน้าสินค้าและหน้าร้าน</div></div>
                            <label className="cursor-pointer rounded-full border border-neutral-200 px-4 py-2 text-[13px] font-semibold focus-within:ring-2 focus-within:ring-neutral-950 hover:border-neutral-400">อัปโหลด<input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setData('avatar', await compressImage(f)); }} /></label>
                        </div>
                        {errors.avatar && <p className="text-[12px] text-red-600">{errors.avatar}</p>}
                        <div className="grid gap-4 lg:grid-cols-2">
                            <Field label="ชื่อที่แสดง" error={errors.display_name}><input value={data.display_name} onChange={(e) => setData('display_name', e.target.value)} className={inputCls} /></Field>
                            <Field label="ชื่อร้าน (นามแฝง)" hint="แสดงต่อผู้ซื้อ" error={errors.shop_handle}><input value={data.shop_handle} onChange={(e) => setData('shop_handle', e.target.value)} placeholder="เช่น analog.room" className={inputCls} /></Field>
                            <Field label="เบอร์โทร" hint="ไม่แสดงต่อสาธารณะ" error={errors.phone}><input type="tel" value={data.phone} onChange={(e) => setData('phone', e.target.value)} placeholder="09xxxxxxxx" className={inputCls} /></Field>
                            <Field label="จังหวัดหลัก" error={errors.province}><select value={data.province} onChange={(e) => setData('province', e.target.value)} className={inputCls}><option value="">ไม่ระบุ</option>{[...new Set([...PROVINCES, data.province].filter(Boolean))].map((p) => <option key={p}>{p}</option>)}</select></Field>
                        </div>
                        <Field label="แนะนำร้าน" error={errors.bio}><textarea rows={3} value={data.bio} onChange={(e) => setData('bio', e.target.value)} className={inputCls} /></Field>
                        <Btn type="submit" disabled={processing} className="w-full lg:w-auto">บันทึก</Btn>
                    </form>
                </Card>
            </div>
        </AccountLayout>
    );
}
