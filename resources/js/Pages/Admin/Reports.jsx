import { Head } from '@inertiajs/react';
import { Flag } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import { Card, Empty } from '@/Components/ui';
import { ago } from '@/utils/constants';

export default function Reports({ reports }) {
    return (
        <AdminLayout>
            <Head title="รายงานปัญหา" />
            <div className="mx-auto max-w-5xl px-4 py-6 lg:py-10">
                <h1 className="mb-4 text-[22px] font-bold lg:text-[28px]">รายงานปัญหา</h1>
                {reports.length ? <div className="space-y-3">{reports.map((r) => (
                    <Card key={r.id}>
                        <div className="flex justify-between gap-3"><b className="text-[14px]">{r.title}</b><span className="shrink-0 text-[12px] text-neutral-500">{ago(r.created_at)}</span></div>
                        <p className="mt-1 whitespace-pre-line text-[14px] text-neutral-700">{r.body}</p>
                        <a href={r.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-[13px] font-semibold underline">ดูสินค้า</a>
                    </Card>
                ))}</div> : <Empty icon={Flag} title="ยังไม่มีรายงานปัญหา" />}
            </div>
        </AdminLayout>
    );
}
