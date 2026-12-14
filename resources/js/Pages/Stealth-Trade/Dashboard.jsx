import StealthTradeLayout from '@/Layouts/StealthTradeLayout';
import { Head, Link } from '@inertiajs/react';

const LESSONS = [
    {
        lab: 'LAB 0',
        title: 'ทำความรู้จัก ZKP',
        desc: 'ทำความเข้าใจ ZKP ผ่านภาพและเกม เช่น การตามหาคนในฝูงชน รหัสผ่าน และประตูลับ',
        image: '/images/dashboardlogo/0.png',
        href: '/lab0',
    },
    {
        lab: 'LAB 1',
        title: 'ปริศนาลูกบอล 2 สี',
        desc: 'พิสูจน์ว่าลูกบอลสองลูกมีสีต่างกัน โดยไม่ต้องเปิดเผยว่าสีอะไร',
        image: '/images/dashboardlogo/lab1.png',
        href: '/minigameball',
    },
    {
        lab: 'LAB 2',
        title: 'ปริศนาถ้ำ Ali Baba',
        desc: 'สถานการณ์ในถ้ำ ให้ Victor สุ่มทางออก แล้วใช้การพิสูจน์เพื่อแสดงว่ารู้รหัสประตู',
        image: '/images/dashboardlogo/lab2.png',
        href: '/minigamecave',
    },
    {
        lab: 'LAB 3',
        title: 'ภารกิจจับผิดสายลับ',
        desc: 'จับคนโกงด้วยขั้นตอน Commit → Challenge → Response และโจทย์แบบสุ่ม',
        image: '/images/dashboardlogo/lab3.png',
        href: '/minigame_cipher',
    },
    {
        lab: 'LAB 4',
        title: 'ล็อกก่อน เปิดทีหลัง',
        desc: 'ล็อกคำตอบให้ปลอดภัย เพื่อไม่ให้แก้ไขหรือเปิดเผยภายหลังได้',
        image: '/images/dashboardlogo/lab4.png',
        href: '/minigame_commitreveal',
    },
    {
        lab: 'LAB 5',
        title: 'Merkle Proof of Inclusion',
        desc: 'พิสูจน์ว่าข้อมูลหรือออร์เดอร์หนึ่งอยู่ในชุดข้อมูลจริง โดยไม่เปิดเผยรายการอื่น',
        image: '/images/dashboardlogo/lab5.png',
        href: '/lab5',
    },
];

export default function Dashboard() {
    return (
        <StealthTradeLayout>
            <Head title="ZKP Dashboard" />

            <style>{`
                @keyframes globeSpin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
                @keyframes globeSpinReverse {
                    from { transform: rotate(360deg); }
                    to { transform: rotate(0deg); }
                }
                @keyframes orbitDot {
                    0% { transform: rotate(0deg) translateX(140px) rotate(0deg); }
                    100% { transform: rotate(360deg) translateX(140px) rotate(-360deg); }
                }
                .globe-spin { animation: globeSpin 22s linear infinite; transform-origin: center; }
                .globe-spin-reverse { animation: globeSpinReverse 16s linear infinite; transform-origin: center; }
                .orbit-dot { animation: orbitDot 12s linear infinite; }
            `}</style>

            <div className="mx-auto w-full max-w-7xl px-4 py-6 space-y-10">
                {/* ── Hero ── */}
                <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#f8f9fa] via-[#f1f3f5] to-[#e9ecef] border border-neutral-200/80 px-6 py-12 sm:px-12 lg:px-16">
                    {/* Wireframe globe animation (decorative) */}
                    <div className="pointer-events-none absolute inset-y-0 right-8 hidden lg:flex items-center justify-center select-none">
                        <div className="relative w-80 h-80">
                            {/* Rotating wireframe sphere */}
                            <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full globe-spin" fill="none" aria-hidden="true">
                                <circle cx="100" cy="100" r="88" stroke="#cbd5e1" strokeWidth="1" opacity="0.7" />
                                <ellipse cx="100" cy="100" rx="88" ry="32" stroke="#cbd5e1" strokeWidth="0.7" opacity="0.45" />
                                <ellipse cx="100" cy="100" rx="88" ry="58" stroke="#cbd5e1" strokeWidth="0.7" opacity="0.45" />
                                <ellipse cx="100" cy="100" rx="32" ry="88" stroke="#cbd5e1" strokeWidth="0.7" opacity="0.45" />
                                <ellipse cx="100" cy="100" rx="58" ry="88" stroke="#cbd5e1" strokeWidth="0.7" opacity="0.45" />
                                {Array.from({ length: 12 }).map((_, i) => {
                                    const a = (i / 12) * Math.PI * 2;
                                    return <circle key={i} cx={100 + 88 * Math.cos(a)} cy={100 + 88 * Math.sin(a)} r="3" fill="#94a3b8" />;
                                })}
                                {Array.from({ length: 6 }).map((_, i) => {
                                    const a = (i / 6) * Math.PI * 2;
                                    return (
                                        <line
                                            key={`l${i}`}
                                            x1={100 + 88 * Math.cos(a)}
                                            y1={100 + 88 * Math.sin(a)}
                                            x2={100 + 88 * Math.cos(a + 2)}
                                            y2={100 + 88 * Math.sin(a + 2)}
                                            stroke="#cbd5e1"
                                            strokeWidth="0.5"
                                            opacity="0.35"
                                        />
                                    );
                                })}
                            </svg>

                            {/* Reverse-rotating inner wireframe */}
                            <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full globe-spin-reverse" fill="none" aria-hidden="true">
                                <ellipse cx="100" cy="100" rx="88" ry="45" stroke="#cbd5e1" strokeWidth="0.6" opacity="0.5" />
                                <ellipse cx="100" cy="100" rx="45" ry="88" stroke="#cbd5e1" strokeWidth="0.6" opacity="0.5" />
                                <circle cx="100" cy="55" r="2.5" fill="#94a3b8" />
                                <circle cx="100" cy="145" r="2.5" fill="#94a3b8" />
                                <circle cx="55" cy="100" r="2.5" fill="#94a3b8" />
                                <circle cx="145" cy="100" r="2.5" fill="#94a3b8" />
                            </svg>

                            {/* Orbiting dot */}
                            <span className="orbit-dot absolute top-1/2 left-1/2 w-2 h-2 -ml-1 -mt-1 rounded-full bg-slate-500" />

                            {/* Scattered outer nodes */}
                            <span className="absolute top-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-slate-400 rounded-full" />
                            <span className="absolute bottom-3 left-4 w-1.5 h-1.5 bg-slate-400 rounded-full" />
                            <span className="absolute top-1/4 right-1 w-1.5 h-1.5 bg-slate-400 rounded-full" />
                            <span className="absolute bottom-8 right-6 w-1.5 h-1.5 bg-slate-400 rounded-full" />
                        </div>
                    </div>

                    <div className="relative max-w-2xl">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.2em] text-neutral-500 uppercase border border-neutral-300 rounded-full px-3 py-1 bg-white/60">
                            Zero-Knowledge
                        </span>
                        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-neutral-900 mt-4">
                            ปลอดภัยและรวดเร็ว
                        </h1>
                        <p className="text-sm sm:text-base text-neutral-600 mt-3 leading-relaxed">
                            มั่นใจได้ในทุกการทำธุรกรรม ทดลองทำความเข้าใจ ZKP ผ่านมินิเกมทั้ง 9 ด่าน
                        </p>
                        <div className="mt-6 flex flex-wrap items-center gap-3">
                            <Link
                                href="/lab0"
                                className="px-5 py-2.5 bg-neutral-900 hover:bg-black text-white text-sm font-semibold rounded-full transition-colors"
                            >
                                เริ่มบทเรียน
                            </Link>
                        </div>
                    </div>
                </section>

                {/* ── ZKP Lab ── */}
                <section>
                    <div className="flex items-end justify-between gap-4 mb-6">
                        <div>
                            <p className="text-[11px] font-medium tracking-[0.2em] text-neutral-400 uppercase mb-2">
                                ZKP LAB
                            </p>
                            <h2 className="text-2xl sm:text-3xl font-bold text-neutral-900">ห้องทดลอง ZKP</h2>
                        </div>
                        <span className="text-sm text-neutral-500 border border-neutral-300 rounded-full px-3.5 py-1 shrink-0">
                            6 บทเรียน
                        </span>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
                        {LESSONS.map((l) => (
                            <Link
                                key={l.lab}
                                href={l.href}
                                className="group bg-white rounded-2xl border border-neutral-200 shadow-sm hover:shadow-md hover:border-neutral-300 transition-all overflow-hidden flex flex-col"
                            >
                                <div className="relative aspect-[4/3] bg-neutral-100 overflow-hidden">
                                    <img
                                        src={l.image}
                                        alt={l.title}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                        loading="lazy"
                                    />
                                    <span className="absolute top-2 left-2 text-[9px] sm:text-[10px] font-semibold tracking-wide text-neutral-800 bg-white/90 rounded-full px-2 py-0.5">
                                        {l.lab}
                                    </span>
                                </div>
                                <div className="p-3 sm:p-4 flex flex-col gap-1 sm:gap-1.5 flex-1">
                                    <h3 className="text-sm sm:text-base font-bold text-neutral-900 leading-snug">{l.title}</h3>
                                    <p className="text-[11px] sm:text-xs text-neutral-500 leading-relaxed">{l.desc}</p>
                                </div>
                            </Link>
                        ))}
                    </div>
                </section>
            </div>
        </StealthTradeLayout>
    );
}
