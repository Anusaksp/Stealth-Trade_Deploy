import { baht } from '@/utils/constants';

// ใช้เมื่อในตลาดยังมีสินค้าไม่พอให้เลื่อนวน
const SAMPLES = [
    { id: 's1', name: 'เครื่องเล่นแผ่นเสียง Direct Drive Aluminum', price: 5600, src: '/images/homepage/testitem/04-turntable.jpg' },
    { id: 's2', name: 'กล้องฟิล์ม Olympus Mju II Silver Titanium', price: 3850, src: '/images/homepage/testitem/01-camera-olympus.jpg' },
    { id: 's3', name: 'หูฟังสตูดิโอ รุ่น Monitor Silver Edition', price: 2190, src: '/images/homepage/testitem/02-headphones-monitor.jpg' },
    { id: 's4', name: 'นาฬิกา Field Watch Stainless Steel 38mm', price: 4200, src: '/images/homepage/testitem/03-watch-field.jpg' },
];

const CSS = `
@keyframes hero-scroll { from { transform: translateY(-50%); } to { transform: translateY(0); } }
@keyframes hero-wave-a { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(-40px, 10px); } }
@keyframes hero-wave-b { 0%, 100% { transform: translate(-30px, 5px); } 50% { transform: translate(20px, -8px); } }
.hero-scroll { animation: hero-scroll 14s linear infinite; }
.hero-scroll:hover { animation-play-state: paused; }
.hero-wave-a { animation: hero-wave-a 12s ease-in-out infinite; }
.hero-wave-b { animation: hero-wave-b 16s ease-in-out infinite; }
.hero-tilt { transform: rotateY(-12deg) rotateX(4deg) rotateZ(-.5deg); transition: transform .6s cubic-bezier(.22, 1, .36, 1); }
.hero-tilt:hover { transform: rotateY(-5deg) rotateX(2deg); }
@media (prefers-reduced-motion: reduce) { .hero-scroll, .hero-wave-a, .hero-wave-b { animation: none; } }
`;

/** เส้นคลื่นหลังส่วนหัว แสดงเฉพาะจอคอม */
export function HeroWaves() {
    return (
        <svg aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-16 hidden h-full w-[120%] opacity-50 lg:block" viewBox="0 0 1440 600" fill="none" preserveAspectRatio="none" stroke="#9ca3af" strokeWidth="1.2">
            <g className="hero-wave-a">
                <path d="M-100 280C250 210 550 350 900 270C1150 210 1350 290 1540 250" />
                <path d="M-100 420C300 350 650 490 1000 400C1250 340 1400 430 1540 390" />
            </g>
            <g className="hero-wave-b">
                <path d="M-100 350C280 420 600 290 950 360C1200 410 1380 330 1540 360" />
                <path d="M-100 500C320 440 700 560 1050 480C1280 430 1420 510 1540 470" />
            </g>
        </svg>
    );
}

/** หน้าจอจำลองที่มีสินค้าเลื่อนวน แสดงเฉพาะจอคอม */
export default function HeroScreen({ items }) {
    const list = items.length >= 4 ? items.map((i) => ({ ...i, src: `/images/${i.cover_image}` })) : SAMPLES;
    return (
        <div aria-hidden="true" className="hidden [perspective:1400px] lg:block">
            <style>{CSS}</style>
            <div className="hero-tilt relative">
                <div className="rounded-b-lg rounded-t-2xl border border-neutral-800 bg-[#111] p-3 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.25)]">
                    <div className="overflow-hidden rounded-xl bg-[#fafafa]">
                        <div className="border-b border-neutral-100 bg-white py-2 text-center text-[11px] font-medium text-neutral-500">stealth.trade</div>
                        <div className="px-7 pb-2 pt-6">
                            <p className="mb-1 text-[11px] text-neutral-500">Stealth / Private marketplace</p>
                            <p className="mb-4 text-2xl font-semibold">Trust, proven privately.</p>
                            <div className="relative h-[240px] overflow-hidden">
                                <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5 bg-gradient-to-b from-[#fafafa] to-transparent" />
                                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-8 bg-gradient-to-t from-[#fafafa] to-transparent" />
                                {/* สองชุดต่อกันเพื่อให้วนได้ไม่สะดุด */}
                                <div className="hero-scroll" style={{ animationDuration: `${list.length * 3.5}s` }}>
                                    {[...list, ...list].map((i, n) => (
                                        <div key={n} className="flex items-center gap-3.5 border-b border-neutral-200/70 py-3">
                                            <img src={i.src} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-neutral-200 object-cover" />
                                            <span className="min-w-0 flex-1 truncate text-sm text-neutral-700">{i.name}</span>
                                            <span className="shrink-0 text-sm font-semibold">{baht(i.price)}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="mx-1 flex h-2.5 justify-center rounded-b-xl bg-gradient-to-b from-neutral-300 via-neutral-200 to-neutral-400 shadow-md"><div className="h-1 w-16 rounded-b-full bg-neutral-400/60" /></div>
                <div className="absolute -bottom-2 right-4 rounded-full border border-neutral-200 bg-white px-4 py-1.5 text-xs font-medium text-neutral-700 shadow-lg">ZKP verified</div>
            </div>
        </div>
    );
}
