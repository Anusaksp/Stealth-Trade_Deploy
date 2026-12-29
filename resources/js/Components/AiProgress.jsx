import { useEffect, useRef, useState } from 'react';
import { Check, LoaderCircle } from 'lucide-react';
import { cx } from '@/Components/ui';

const STEPS = ['เตรียมรูปและข้อมูลสินค้า', 'AI เทียบรูปถ่ายสดกับประกาศ', 'สรุปผล'];
// ขั้นที่เซิร์ฟเวอร์รายงานมาจริง -> [ลำดับขั้น, คำอธิบายเพิ่ม]
const STAGES = {
    prepare: [0],
    ask: [1, 'ดูว่าเป็นของชิ้นเดียวกันไหม ครบ 4 ด้านไหม และรหัสบนรูปตรงไหม'],
    retry: [1, 'AI มีคนใช้เยอะ กำลังลองใหม่'],
    spare: [1, 'AI ตอบช้า กำลังสลับไปใช้ตัวสำรอง'],
    conclude: [2],
};

/**
 * บอกว่า AI กำลังทำอะไรอยู่ ใช้ทั้งหน้าผู้ขายและแอดมิน
 * onDone: เรียกเมื่อเซิร์ฟเวอร์แจ้งว่าไม่ได้ตรวจอยู่แล้ว (ไม่ส่งมา = หน้านั้นรอผลเอง)
 */
export default function AiProgress({ proofId, onDone }) {
    const [stage, setStage] = useState('prepare');
    const [seconds, setSeconds] = useState(0);
    const done = useRef(onDone);
    done.current = onDone;

    useEffect(() => {
        let stop = false;
        let timer;
        let start = Date.now();
        const clock = setInterval(() => setSeconds(Math.max(0, Math.floor((Date.now() - start) / 1000))), 1000);
        // ถามทีละครั้ง รอคำตอบก่อนค่อยถามใหม่ เซิร์ฟเวอร์ที่ช้าจะได้ไม่มีคำขอกองกัน
        const ask = async () => {
            try {
                const { data } = await window.axios.get(route('proofs.ai-status', proofId));
                if (stop) return;
                if (data.status === 'running') {
                    start = Date.now() - data.seconds * 1000;
                    if (STAGES[data.stage]) setStage(data.stage);
                } else if (data.status !== 'queued' && done.current) {
                    done.current();
                    return;
                }
            } catch { /* เน็ตหลุดชั่วคราว ลองใหม่รอบหน้า */ }
            if (!stop) timer = setTimeout(ask, 2500);
        };
        timer = setTimeout(ask, 1200);
        // php artisan serve บน Windows ตอบทีละคำขอ จึงถามสถานะระหว่างตรวจไม่ได้ ขั้นเตรียมรูปใช้ไม่กี่วินาที เลยจากนั้นคือรอ AI
        const guess = setTimeout(() => setStage((s) => (s === 'prepare' ? 'ask' : s)), 6000);
        return () => { stop = true; clearTimeout(timer); clearTimeout(guess); clearInterval(clock); };
    }, [proofId]);

    const [at, note] = STAGES[stage];
    return (
        <div>
            <ol className="space-y-2.5" aria-live="polite">
                {STEPS.map((label, i) => (
                    <li key={label} className={cx('flex gap-2.5 text-[13.5px]', i > at && 'opacity-50')}>
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                            {i < at ? <Check size={16} /> : i === at ? <LoaderCircle size={18} className="animate-spin" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                        </span>
                        <span><span className={cx(i === at && 'font-semibold')}>{label}</span>{i === at && note && <span className="block text-[12.5px] opacity-75">{note}</span>}</span>
                    </li>
                ))}
            </ol>
            <p className="mt-3 text-[12.5px] opacity-75">ผ่านไป {seconds} วินาที · {seconds < 40 ? 'อาจใช้เวลาถึง 2 นาที' : 'ยังทำงานอยู่ ไม่ได้ค้าง รออีกสักครู่'}</p>
        </div>
    );
}
