import { useState, useEffect, useRef } from 'react';
import { Head, Link } from '@inertiajs/react';
import '../../css/lab0.css';
import {
    ArrowLeft,
    ArrowRight,
    ArrowUpRight,
    BadgeCheck,
    ChevronDown,
    ChevronLeft,
    Coins,
    Eye,
    KeyRound,
    Landmark,
    Layers,
    Lock,
    RotateCcw,
    Shield,
    ShieldCheck,
    Smartphone,
    User,
    UserCheck,
    Vote,
} from 'lucide-react';

const TOTAL_SECTIONS = 4;

const DEMO_QUESTIONS = [
    {
        id: 1,
        title: 'ข้อที่ 1 : หนุ่มเสื้อขาวใส่หูฟัง',
        name: 'หนุ่มเสื้อขาวใส่หูฟัง',
        mainImage: '/images/lab0_beach.jpg',
        targetImage: '/images/lab0_target_beach.jpg',
        storyTitle: '🏖️ ข้อที่ 1 : ลองนึกภาพแบบนี้ก่อน',
        storyP1: 'สมมติเราเล่นเกมตามหา <b>หนุ่มเสื้อขาวใส่หูฟังที่แอบอยู่ในฝูงชน</b> กับเพื่อน เราก็บอกเพื่อนไปว่าเราหาเจอแล้ว แต่เพื่อนไม่เชื่อ หาว่าเราโม้',
        storyP2: 'ทีนี้ปัญหาคือ ถ้าเราชี้ให้ดูตรง ๆ เกมก็จบ เพื่อนได้คำตอบไปฟรี และจะทำให้เกมที่เล่นไม่สนุก เพราะฉะนั้นเราจะพิสูจน์ให้เพื่อนดูว่าเราสามารถหาเจอแล้วจริงๆ <b>โดยไม่บอกว่ามันอยู่ตรงไหน</b>?',
        noteIdle: '🔍 หนุ่มเสื้อขาวใส่หูฟังซ่อนอยู่บนชายหาด — ลองเลือกวิธีพิสูจน์ให้เพื่อนดู',
        x: 61.5,
        y: 84.0,
        spanX: 17.5,
        spanY: 22.0,
        patch: 20,
    },
    {
        id: 2,
        title: 'ข้อที่ 2 : สาวชุดชมพูหมวกเหลือง',
        name: 'สาวชุดชมพูหมวกเหลือง',
        mainImage: '/images/lab0_beach.jpg',
        targetImage: '/images/lab0_target_beach2.jpg',
        storyTitle: '👒 ข้อที่ 2 : นักท่องเที่ยวริมร้านค้า',
        storyP1: 'คราวนี้เปลี่ยนมาหา <b>สาวชุดชมพูหมวกเหลือง</b> ที่กำลังเดินชิลอยู่ท่ามกลางฝูงชนริมชายหาด เราบอกเพื่อนว่าเราเจอเธอแล้ว!',
        storyP2: 'เพื่อนท้าให้เราแสดงหลักฐานอีกรอบ! เราจะพิสูจน์ให้เพื่อนเชื่อได้ไหม <b>โดยที่เพื่อนยังไม่รู้ตำแหน่งจริง</b>?',
        noteIdle: '🔍 สาวชุดชมพูหมวกเหลืองซ่อนอยู่บนชายหาด — ลองเลือกวิธีพิสูจน์ให้เพื่อนดู',
        x: 12.6,
        y: 19.8,
        spanX: 6.5,
        spanY: 16.0,
        patch: 15,
    },
    {
        id: 3,
        title: 'ข้อที่ 3 : สาวผมฟูสีส้ม',
        name: 'สาวผมฟูสีส้ม',
        mainImage: '/images/lab0_beach.jpg',
        targetImage: '/images/lab0_target_beach3.jpg',
        storyTitle: '🌊 ข้อที่ 3 : เดินเล่นริมน้ำทะเล',
        storyP1: 'ลองมองหา <b>สาวผมฟูสีส้มเสื้อกล้ามม่วง</b> ที่กำลังเดินเล่นอยู่แถวริมน้ำท่ามกลางผู้คน',
        storyP2: 'ถ้าเราเปิดทั้งหาดให้เพื่อนดู เพื่อนก็จะรู้ทันทีว่าเธอเดินอยู่ตรงไหน แต่ถ้าเราใช้ <b>Zero-Knowledge Proof</b> เราจะพิสูจน์ได้ว่าเรารู้จริงโดยไม่เปิดเผยตำแหน่ง!',
        noteIdle: '🔍 สาวผมฟูสีส้มซ่อนอยู่บนชายหาด — ลองเลือกวิธีพิสูจน์ให้เพื่อนดู',
        x: 72.5,
        y: 42.5,
        spanX: 7.5,
        spanY: 18.0,
        patch: 16,
    },
    {
        id: 4,
        title: 'ข้อที่ 4 : เด็กชายเสื้อลายเขียวขาว',
        name: 'เด็กเสื้อลายเขียวขาว',
        mainImage: '/images/lab0_beach.jpg',
        targetImage: '/images/lab0_target_beach4.jpg',
        storyTitle: '🏃 ข้อที่ 4 : เด็กน้อยวิ่งเล่นบนหาดทราย',
        storyP1: 'ข้อท้าทายสุดท้าย! มี <b>เด็กชายใส่เสื้อลายทางสีเขียวขาว</b> กำลังวิ่งเล่นอย่างสนุกสนานอยู่บนหาดทราย',
        storyP2: 'ลองแสดง ZKP ให้เพื่อนของคุณดูอีกครั้งเพื่อตอกย้ำความเข้าใจว่า ทำไม ZKP ถึงพิสูจน์ความจริงได้ <b>โดยไม่หลุดตำแหน่งออกไปเลย</b>!',
        noteIdle: '🔍 เด็กเสื้อลายเขียวขาวซ่อนอยู่บนชายหาด — ลองเลือกวิธีพิสูจน์ให้เพื่อนดู',
        x: 74.2,
        y: 71.0,
        spanX: 7.5,
        spanY: 18.0,
        patch: 16,
    },
];

const ZKP_STARS = [
    {
        id: 'zcash',
        name: 'Zcash',
        category: 'Private Payments',
        title: 'Zcash — โอนเงินคริปโตแบบปกปิดจำนวนและคู่กรณี',
        desc: 'ใช้ zk-SNARKs พิสูจน์ว่าธุรกรรมถูกต้อง (ไม่ได้ใช้เงินเกินหรือปลอมเงิน) โดยไม่เปิดเผยผู้ส่ง ผู้รับ หรือจำนวนเงินบนบล็อกเชนสาธารณะ',
        since: 'ตั้งแต่ 2016',
        sourceLabel: 'z.cash',
        url: 'https://z.cash',
        Icon: Coins,
        angleDeg: -90, // 12 o'clock
    },
    {
        id: 'zk-rollups',
        name: 'ZK-Rollups',
        category: 'Ethereum Scaling',
        title: 'ZK-Rollups — รวมธุรกรรมนับพันไว้ในหลักฐานเดียว',
        desc: 'ประมวลผลธุรกรรมนอกเชนหลัก (Layer 2) แล้วส่งเพียง Validity Proof ไปยืนยันบน Ethereum ช่วยให้ค่าธรรมเนียมถูกลงและเร็วขึ้นมาก',
        since: 'ตั้งแต่ 2020',
        sourceLabel: 'ethereum.org',
        url: 'https://ethereum.org/en/developers/docs/scaling/zk-rollups/',
        Icon: Layers,
        angleDeg: -30, // 2 o'clock
    },
    {
        id: 'google-wallet',
        name: 'Google Wallet',
        category: 'Privacy Identity',
        title: 'Google Wallet — ยืนยันอายุโดยไม่เปิดเผยวันเกิด',
        desc: 'นำ ZKP มาใช้กับการยืนยันอายุในระบบดิจิทัล ผู้ใช้พิสูจน์ได้ว่าอายุถึงเกณฑ์โดยไม่ต้องส่งชื่อ วันเกิด หรือเลขบัตรประชาชนให้เว็บไซต์เก็บไว้',
        since: 'ตั้งแต่ 2025',
        sourceLabel: 'blog.google',
        url: 'https://blog.google/products/google-pay/google-wallet-age-verification-zkp/',
        Icon: BadgeCheck,
        angleDeg: 30, // 4 o'clock
    },
    {
        id: 'world-id',
        name: 'World ID',
        category: 'Proof of Personhood',
        title: 'World ID — พิสูจน์ว่าเป็นมนุษย์จริงโดยไม่ระบุตัวตน',
        desc: 'ใช้ Zero-Knowledge Proof ยืนยันว่าบัญชีนี้เป็นคนจริงไม่ซ้ำกับใคร (ป้องกันบอทและ Sybil Attack) โดยไม่สามารถโยงกลับมาที่ตัวตนจริงได้',
        since: 'ตั้งแต่ 2023',
        sourceLabel: 'world.org',
        url: 'https://world.org/world-id',
        Icon: UserCheck,
        angleDeg: 90, // 6 o'clock
    },
    {
        id: 'binance',
        name: 'Binance',
        category: 'Proof of Reserves',
        title: 'Binance — พิสูจน์เงินสำรองครบโดยไม่เปิดเผยยอดลูกค้า',
        desc: 'ผสาน Merkle Tree และ zk-SNARK เพื่อพิสูจน์ว่าศูนย์ซื้อขายถือสินทรัพย์สำรองครบ 100% ของยอดผู้ใช้ทั้งหมด โดยไม่เปิดเผยยอดเงินรายบุคคล',
        since: 'ตั้งแต่ 2023',
        sourceLabel: 'binance.com',
        url: 'https://www.binance.com/en/proof-of-reserves',
        Icon: Landmark,
        angleDeg: 150, // 8 o'clock
    },
    {
        id: 'maci',
        name: 'MACI',
        category: 'Private Voting',
        title: 'MACI — ลงคะแนนลับและป้องกันการซื้อเสียง',
        desc: 'ระบบโหวตบนบล็อกเชนที่ใช้ ZKP ปกปิดว่าใครโหวตเลือกอะไร และป้องกันไม่ให้ผู้โหวตนำหลักฐานไปพิสูจน์เพื่อรับเงินซื้อเสียงได้',
        since: 'ตั้งแต่ 2019',
        sourceLabel: 'maci.pse.dev',
        url: 'https://maci.pse.dev',
        Icon: Vote,
        angleDeg: 210, // 10 o'clock
    },
];

export default function Lab0() {
    const [viewMode, setViewMode] = useState('intro'); // 'intro' | 'demo'
    const [activeSection, setActiveSection] = useState(0);
    const [activeStarId, setActiveStarId] = useState('zcash');
    const sectionRefs = useRef([]);

    // Demo view states (Station 1 & Club)
    const [demoStep, setDemoStep] = useState('crowd'); // 'crowd' | 'club'
    const [clubExpanded, setClubExpanded] = useState(false);
    const [clubRound1, setClubRound1] = useState(false);
    const [clubWrongPass, setClubWrongPass] = useState(false);
    const [ageExpanded, setAgeExpanded] = useState(false);
    const [ageSentProof, setAgeSentProof] = useState(false);
    const [ageVictorAnswer, setAgeVictorAnswer] = useState(false);

    // Summary states
    const [summaryActivity, setSummaryActivity] = useState(1); // 1 | 2 | 3
    const [summaryMode, setSummaryMode] = useState(0); // tab index within activity
    const [currentQIndex, setCurrentQIndex] = useState(0);
    const [solvedQuestions, setSolvedQuestions] = useState(new Set());
    const [demoMode, setDemoMode] = useState('idle'); // 'idle' | 'shown' | 'masked'
    const [showZkpWay, setShowZkpWay] = useState(false);
    const [v1aVerdict, setV1aVerdict] = useState({ cls: '', html: '' });
    const [imgRatio, setImgRatio] = useState(682 / 1024);

    const activeStar = ZKP_STARS.find((s) => s.id === activeStarId) || ZKP_STARS[0];
    const currentQ = DEMO_QUESTIONS[currentQIndex];

    useEffect(() => {
        if (viewMode !== 'intro') return;
        const observers = [];
        sectionRefs.current.forEach((el, idx) => {
            if (!el) return;
            const observer = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            setActiveSection(idx);
                        }
                    });
                },
                { threshold: 0.35 }
            );
            observer.observe(el);
            observers.push(observer);
        });

        return () => {
            observers.forEach((obs) => obs.disconnect());
        };
    }, [viewMode]);

    const scrollToSection = (index) => {
        const target = sectionRefs.current[index];
        if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    const openDemoView = () => {
        setViewMode('demo');
        setDemoStep('crowd');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleSelectQuestion = (idx) => {
        if (idx < 0 || idx >= DEMO_QUESTIONS.length) return;
        setCurrentQIndex(idx);
        setDemoMode('idle');
        setShowZkpWay(false);
        setV1aVerdict({ cls: '', html: '' });
    };

    const handleShowAll = () => {
        setDemoMode('shown');
        setShowZkpWay(false);
        setV1aVerdict({
            cls: 'bad',
            html: `<b>⚠️ เพื่อนเชื่อแล้ว แต่เกมจบเลย</b> เขาเห็น${currentQ.name}ก็จริง แต่เห็นทั้งภาพไปด้วย เลยรู้เลยว่ามันอยู่ตรงไหน ตำแหน่งที่เราอุตส่าห์หาเจอหลุดไปฟรี ๆ — นี่คือแบบเดียวกับการส่งรหัสลับจริงไปให้เขาดู`,
        });
    };

    const handleMask = () => {
        setDemoMode('masked');
        setShowZkpWay(false);
        setSolvedQuestions((prev) => new Set(prev).add(currentQIndex));
        setV1aVerdict({
            cls: 'good',
            html: `<b>✅ เพื่อนเชื่อ แต่ยังหาเองไม่ได้</b> เขาเห็น${currentQ.name}โผล่มาตรงรูพอดี เลยมั่นใจว่าเราหาเจอจริง แต่รอบ ๆ ถูกปิดมืดหมด แถมเรายังขยับกระดาษให้รูมาอยู่กลางจอทุกครั้ง เขาจึงจำไม่ได้ด้วยซ้ำว่ารูนี้มาจากมุมไหนของภาพ — <b class="inline">นี่แหละคือ Zero-Knowledge</b>`,
        });
    };

    const handleResetDemo = () => {
        setDemoMode('idle');
        setShowZkpWay(false);
        setV1aVerdict({ cls: '', html: '' });
    };

    if (viewMode === 'demo' && demoStep === 'summary') {
        const SUMMARY_ACTIVITIES = [
            {
                id: 1,
                tag: 'กิจกรรม 01',
                title: 'เกมตามหาในฝูงชน',
                desc: 'ลองดูว่าเพื่อนเห็นอะไรเมื่อคุณเปิดทั้งภาพ หรือให้ดูผ่านรู แล้วเทียบกับแบบที่เก็บตำแหน่งเป็นความลับ',
                eyebrow: 'กิ จ ก ร ร ม   0 1',
                heading: 'แบบเจาะรู ยังไม่ใช่ ZKP',
                sub: 'ลองสลับทั้งสามวิธี แล้วดูว่าเพื่อนเห็นอะไรบ้างเมื่อคุณพิสูจน์ว่าหาคนในภาพเจอ',
                modes: [
                    {
                        label: 'แบบปกติ',
                        caption: 'แบบปกติ = เปิดภาพให้เพื่อนดูทั้งภาพ',
                        footer: 'เพื่อนตรวจตำแหน่งที่คุณชี้ได้ และรู้คำตอบไปด้วย',
                        rows: [
                            { item: 'ภาพต้นฉบับ', status: 'เห็นทั้งภาพ', tone: 'exposed' },
                            { item: 'ตำแหน่งของคนที่ตามหา', status: 'เห็นชัดเจน', tone: 'exposed' },
                            { item: 'คนที่ตามหา', status: 'เห็นเต็มตัว', tone: 'exposed' },
                            { item: 'เพื่อนรู้ว่าคุณรู้ตำแหน่ง', status: 'ใช่ (เห็นเอง)', tone: 'exposed' },
                            { item: 'หลักฐานแบบ ZKP ในตัวอย่าง', status: 'ไม่มี', tone: 'exposed' },
                        ],
                    },
                    {
                        label: 'แบบเจาะรู',
                        caption: 'แบบเจาะรู = ปิดภาพไว้ เหลือแค่รูรอบตัวคนที่ตามหา',
                        footer: 'เพื่อนยังเห็นคนและฉากหลังบางส่วน จึงยังไม่ใช่ ZKP ที่สมบูรณ์',
                        rows: [
                            { item: 'ภาพต้นฉบับ', status: 'เห็นบางส่วนของฉากหลัง', tone: 'exposed' },
                            { item: 'ตำแหน่งของคนที่ตามหา', status: 'เดาได้จากฉากหลัง', tone: 'exposed' },
                            { item: 'คนที่ตามหา', status: 'เห็นเต็มตัว', tone: 'exposed' },
                            { item: 'เพื่อนรู้ว่าคุณรู้ตำแหน่ง', status: 'ใช่ (เห็นเอง)', tone: 'exposed' },
                            { item: 'หลักฐานแบบ ZKP ในตัวอย่าง', status: 'ไม่มี', tone: 'exposed' },
                        ],
                    },
                    {
                        label: 'แบบ ZKP',
                        caption: 'แบบ ZKP = ไม่ส่งภาพออกไป ส่งแค่หลักฐานทางคณิตศาสตร์',
                        footer: 'เพื่อนมั่นใจว่าคุณรู้ตำแหน่งจริง โดยไม่ได้เห็นภาพหรือตำแหน่งเลย',
                        rows: [
                            { item: 'ภาพต้นฉบับ', status: 'ไม่เห็นเลย', tone: 'safe' },
                            { item: 'ตำแหน่งของคนที่ตามหา', status: 'ไม่เห็นเลย', tone: 'safe' },
                            { item: 'คนที่ตามหา', status: 'ไม่เห็นเลย', tone: 'safe' },
                            { item: 'เพื่อนรู้ว่าคุณรู้ตำแหน่ง', status: 'ใช่ (ตรวจจากหลักฐาน)', tone: 'safe' },
                            { item: 'หลักฐานแบบ ZKP ในตัวอย่าง', status: 'มี (พิสูจน์ได้)', tone: 'safe' },
                        ],
                    },
                ],
            },
            {
                id: 2,
                tag: 'กิจกรรม 02',
                title: 'ยืนยันรหัสลับ',
                desc: 'Victor ตรวจคำตอบได้โดยไม่เห็นรหัสลับ ยิ่งตรวจหลายรอบ คนที่อาศัยการเดาก็ยิ่งผ่านได้ยาก',
                eyebrow: 'กิ จ ก ร ร ม   0 2',
                heading: 'ยืนยันรหัสลับ โดยไม่บอกใคร',
                sub: 'ลองสลับวิธีพิสูจน์ แล้วดูว่า Victor เห็นรหัสลับหรือไม่ และคนโกงมีโอกาสเดาผ่านแค่ไหน',
                modes: [
                    {
                        label: 'บอกรหัสตรง ๆ',
                        caption: 'บอกรหัสตรง ๆ = ส่งรหัสลับให้ Victor ตรวจโดยตรง',
                        footer: 'Victor รู้รหัสลับของ Mina และเอาไปใช้แอบอ้างต่อได้',
                        rows: [
                            { item: 'รหัสลับของ Mina', status: 'เปิดเผยให้ผู้ตรวจเห็น', tone: 'exposed' },
                            { item: 'Victor ตรวจได้ว่าเป็นสมาชิก', status: 'ใช่', tone: 'exposed' },
                            { item: 'ความเสี่ยงถูกขโมยรหัส', status: 'สูงมาก', tone: 'exposed' },
                            { item: 'หลักฐานแบบ ZKP', status: 'ไม่มี', tone: 'exposed' },
                        ],
                    },
                    {
                        label: 'ตรวจ 1 รอบ',
                        caption: 'ตรวจ 1 รอบ = ส่งคำตอบจากโจทย์สุ่มเพียงรอบเดียว',
                        footer: 'ไม่เห็นรหัสลับก็จริง แต่คนโกงยังมีโอกาสเดาถูกถึง 50%',
                        rows: [
                            { item: 'รหัสลับของ Mina', status: 'ไม่เปิดเผย', tone: 'safe' },
                            { item: 'Victor ตรวจได้ว่าเป็นสมาชิก', status: 'ยังไม่มั่นใจเต็มที่', tone: 'exposed' },
                            { item: 'โอกาสคนโกงเดาผ่าน', status: '1 ใน 2 (50%)', tone: 'exposed' },
                            { item: 'หลักฐานแบบ ZKP', status: 'มี (รอบเดียว)', tone: 'safe' },
                        ],
                    },
                    {
                        label: 'ตรวจหลายรอบ (ZKP)',
                        caption: 'ตรวจหลายรอบ = สุ่มโจทย์ซ้ำหลายครั้งจนโอกาสเดาถูกแทบเป็นศูนย์',
                        footer: 'Victor มั่นใจว่า Mina รู้รหัสจริง โดยไม่เคยเห็นรหัสลับเลย',
                        rows: [
                            { item: 'รหัสลับของ Mina', status: 'อยู่ในเครื่องตลอดเวลา', tone: 'safe' },
                            { item: 'Victor ตรวจได้ว่าเป็นสมาชิก', status: 'ใช่ (มั่นใจสูง)', tone: 'safe' },
                            { item: 'โอกาสคนโกงเดาผ่าน (10 รอบ)', status: '1 ใน 1,024', tone: 'safe' },
                            { item: 'หลักฐานแบบ ZKP', status: 'สมบูรณ์', tone: 'safe' },
                        ],
                    },
                ],
            },
            {
                id: 3,
                tag: 'กิจกรรม 03',
                title: 'ยืนยันอายุ 20 ปีขึ้นไป',
                desc: 'ส่งหลักฐานว่าอายุถึงเกณฑ์ แล้วเก็บชื่อ วันเกิด และที่อยู่ไว้กับตัว',
                eyebrow: 'กิ จ ก ร ร ม   0 3',
                heading: 'เปิดเผยเฉพาะสิ่งที่จำเป็น',
                sub: 'เทียบระหว่างการยื่นบัตรจริง กับการส่งเฉพาะหลักฐานอายุแบบ ZKP',
                modes: [
                    {
                        label: 'ยื่นบัตรจริง',
                        caption: 'ยื่นบัตรจริง = เปิดเผยข้อมูลส่วนตัวทั้งหมดบนบัตรให้ผู้ตรวจดู',
                        footer: 'Victor แค่อยากรู้ว่าอายุ 20+ แต่กลับได้ชื่อ วันเกิด และที่อยู่ไปด้วย',
                        rows: [
                            { item: 'ชื่อ-นามสกุล (Mina)', status: 'เห็นทั้งหมด', tone: 'exposed' },
                            { item: 'วันเกิด (14 พ.ค. 2543)', status: 'เห็นชัดเจน', tone: 'exposed' },
                            { item: 'ที่อยู่บ้าน', status: 'เห็นทั้งหมด', tone: 'exposed' },
                            { item: 'รู้ว่าอายุ 20 ปีขึ้นไป', status: 'ใช่', tone: 'safe' },
                            { item: 'การปกป้องข้อมูลเกินจำเป็น', status: 'ไม่มี (ข้อมูลรั่ว)', tone: 'exposed' },
                        ],
                    },
                    {
                        label: 'ส่งหลักฐานอายุ (ZKP)',
                        caption: 'ส่งหลักฐานอายุ = ยืนยันแค่เงื่อนไขที่ถาม โดยเก็บบัตรไว้ในมือถือ',
                        footer: 'Selective Disclosure — ผู้ตรวจรู้แค่คำตอบที่จำเป็น ข้อมูลอื่นยังเป็นความลับ',
                        rows: [
                            { item: 'ชื่อ-นามสกุล (Mina)', status: 'ไม่เห็นเลย', tone: 'safe' },
                            { item: 'วันเกิด (14 พ.ค. 2543)', status: 'ไม่เห็นเลย', tone: 'safe' },
                            { item: 'ที่อยู่บ้าน', status: 'ไม่เห็นเลย', tone: 'safe' },
                            { item: 'รู้ว่าอายุ 20 ปีขึ้นไป', status: 'ใช่ (ตรวจจากหลักฐาน)', tone: 'safe' },
                            { item: 'การปกป้องข้อมูลเกินจำเป็น', status: 'สมบูรณ์ (ZKP)', tone: 'safe' },
                        ],
                    },
                ],
            },
        ];

        const activeAct = SUMMARY_ACTIVITIES.find((a) => a.id === summaryActivity) || SUMMARY_ACTIVITIES[0];
        const safeModeIdx = Math.min(summaryMode, activeAct.modes.length - 1);
        const activeMode = activeAct.modes[safeModeIdx];

        return (
            <div
                style={{
                    position: 'relative',
                    minHeight: '100vh',
                    backgroundColor: '#fafafa',
                    color: '#0f172a',
                    fontFamily: "'Noto Sans Thai', -apple-system, BlinkMacSystemFont, sans-serif",
                    overflowX: 'hidden',
                }}
            >
                <Head title="Lab 0 · สรุปสิ่งที่คุณเพิ่งทำ — Stealth Trade" />

                {/* Subtle grid & radial glow backdrop */}
                <div
                    aria-hidden="true"
                    style={{
                        position: 'fixed',
                        inset: 0,
                        pointerEvents: 'none',
                        zIndex: 0,
                        backgroundImage: [
                            'radial-gradient(circle at 50% 28%, rgba(228, 228, 231, 0.55) 0%, rgba(244, 244, 245, 0.28) 42%, transparent 70%)',
                            'linear-gradient(to right, rgba(148, 163, 184, 0.065) 1px, transparent 1px)',
                            'linear-gradient(to bottom, rgba(148, 163, 184, 0.065) 1px, transparent 1px)',
                        ].join(', '),
                        backgroundSize: '100% 100%, 40px 40px, 40px 40px',
                    }}
                />

                <div
                    style={{
                        position: 'relative',
                        zIndex: 1,
                        maxWidth: '900px',
                        margin: '0 auto',
                        padding: '1.5rem 1.25rem 5rem',
                    }}
                >
                    {/* Top Left Back Button */}
                    <div style={{ marginBottom: '1.75rem' }}>
                        <button
                            type="button"
                            onClick={() => {
                                setDemoStep('age');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.45rem',
                                backgroundColor: 'rgba(255, 255, 255, 0.92)',
                                border: '1px solid #e2e8f0',
                                borderRadius: '9999px',
                                padding: '0.45rem 0.95rem',
                                fontSize: '0.75rem',
                                fontWeight: 500,
                                color: '#475569',
                                cursor: 'pointer',
                                boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
                            }}
                        >
                            <ArrowLeft style={{ width: '0.85rem', height: '0.85rem' }} />
                            กลับไปหน้าประตูคลับ
                        </button>
                    </div>

                    {/* Main Header */}
                    <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                        <h1
                            style={{
                                margin: '0 0 0.5rem',
                                fontSize: 'clamp(1.75rem, 3.8vw, 2.5rem)',
                                fontWeight: 800,
                                lineHeight: 1.25,
                                backgroundImage: 'linear-gradient(90deg, #3f3f46 0%, #09090b 100%)',
                                WebkitBackgroundClip: 'text',
                                backgroundClip: 'text',
                                color: 'transparent',
                            }}
                        >
                            เล่นจบแล้ว — สรุปสิ่งที่คุณเพิ่งทำ
                        </h1>
                        <p style={{ margin: 0, fontSize: '0.875rem', color: '#64748b' }}>
                            เลือกกิจกรรมเพื่อทบทวนว่าผู้ตรวจเห็นอะไร และข้อมูลไหนยังเป็นความลับ
                        </p>
                    </div>

                    {/* 3 Activity Cards */}
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                            gap: '1rem',
                            marginBottom: '2.75rem',
                        }}
                    >
                        {SUMMARY_ACTIVITIES.map((act) => {
                            const isSelected = act.id === summaryActivity;
                            return (
                                <button
                                    key={act.id}
                                    type="button"
                                    onClick={() => {
                                        setSummaryActivity(act.id);
                                        setSummaryMode(0);
                                    }}
                                    style={{
                                        textAlign: 'left',
                                        borderRadius: '1rem',
                                        padding: '1.125rem 1.25rem',
                                        cursor: 'pointer',
                                        background: isSelected
                                            ? 'linear-gradient(145deg, #ffffff 0%, #f4f4f5 100%)'
                                            : '#ffffff',
                                        border: isSelected ? '1.5px solid #27272a' : '1px solid #e2e8f0',
                                        boxShadow: isSelected
                                            ? '0 8px 24px rgba(24, 24, 27, 0.08)'
                                            : '0 2px 8px rgba(15, 23, 42, 0.02)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '0.35rem',
                                        transition: 'all 0.2s ease',
                                    }}
                                >
                                    <span style={{ fontSize: '0.6875rem', fontWeight: 600, color: '#64748b' }}>
                                        {act.tag}
                                    </span>
                                    <span style={{ fontSize: '0.9375rem', fontWeight: 700, color: '#0f172a' }}>
                                        {act.title}
                                    </span>
                                    <span style={{ fontSize: '0.75rem', color: '#64748b', lineHeight: 1.55 }}>
                                        {act.desc}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Active Activity Comparison Section */}
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            textAlign: 'center',
                        }}
                    >
                        <span
                            style={{
                                fontSize: '0.7rem',
                                fontWeight: 600,
                                letterSpacing: '0.24em',
                                paddingLeft: '0.24em',
                                color: '#475569',
                                marginBottom: '0.5rem',
                            }}
                        >
                            {activeAct.eyebrow}
                        </span>

                        <h2
                            style={{
                                margin: '0 0 0.5rem',
                                fontSize: 'clamp(1.5rem, 3.2vw, 2.25rem)',
                                fontWeight: 800,
                                color: '#18181b',
                            }}
                        >
                            {activeAct.heading}
                        </h2>

                        <p
                            style={{
                                margin: '0 0 1.5rem',
                                fontSize: '0.8125rem',
                                color: '#64748b',
                            }}
                        >
                            {activeAct.sub}
                        </p>

                        {/* Segmented Mode Switcher */}
                        <div
                            style={{
                                display: 'inline-grid',
                                gridTemplateColumns: `repeat(${activeAct.modes.length}, 1fr)`,
                                backgroundColor: '#f4f4f5',
                                border: '1px solid #e4e4e7',
                                borderRadius: '9999px',
                                padding: '0.3rem',
                                gap: '0.25rem',
                                marginBottom: '0.625rem',
                                minWidth: 'min(100%, 420px)',
                            }}
                        >
                            {activeAct.modes.map((m, idx) => {
                                const isActive = idx === safeModeIdx;
                                return (
                                    <button
                                        key={m.label}
                                        type="button"
                                        onClick={() => setSummaryMode(idx)}
                                        style={{
                                            border: 'none',
                                            borderRadius: '9999px',
                                            padding: '0.5rem 1.125rem',
                                            fontSize: '0.75rem',
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                            backgroundColor: isActive ? '#1e1b2e' : 'transparent',
                                            color: isActive ? '#ffffff' : '#475569',
                                            transition: 'all 0.2s ease',
                                        }}
                                    >
                                        {m.label}
                                    </button>
                                );
                            })}
                        </div>

                        <p style={{ margin: '0 0 1.25rem', fontSize: '0.6875rem', color: '#64748b' }}>
                            {activeMode.caption}
                        </p>

                        {/* Visibility Table Card */}
                        <div
                            style={{
                                width: '100%',
                                maxWidth: '640px',
                                backgroundColor: '#ffffff',
                                border: '1px solid #e2e8f0',
                                borderRadius: '1rem',
                                overflow: 'hidden',
                                boxShadow: '0 2px 12px rgba(15, 23, 42, 0.03)',
                                textAlign: 'left',
                            }}
                        >
                            {activeMode.rows.map((row, idx) => {
                                const isSafe = row.tone === 'safe';
                                return (
                                    <div
                                        key={row.item}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            padding: '0.875rem 1.25rem',
                                            borderBottom:
                                                idx < activeMode.rows.length - 1 ? '1px solid #f1f5f9' : 'none',
                                            fontSize: '0.8125rem',
                                            gap: '1rem',
                                        }}
                                    >
                                        <span style={{ color: '#475569' }}>{row.item}</span>
                                        <span
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '0.45rem',
                                                fontWeight: 600,
                                                color: '#0f172a',
                                            }}
                                        >
                                            {row.status}
                                            {isSafe ? (
                                                <Lock style={{ width: '0.85rem', height: '0.85rem', color: '#16a34a' }} />
                                            ) : (
                                                <Eye style={{ width: '0.85rem', height: '0.85rem', color: '#ef4444' }} />
                                            )}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>

                        <p style={{ margin: '0.875rem 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                            {activeMode.footer}
                        </p>
                    </div>

                    {/* Bottom Takeaway Section */}
                    <div
                        style={{
                            borderTop: '1px solid #f1f5f9',
                            marginTop: '3.5rem',
                            paddingTop: '2.75rem',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            textAlign: 'center',
                        }}
                    >
                        <h2
                            style={{
                                margin: '0 0 0.5rem',
                                fontSize: 'clamp(1.5rem, 3.2vw, 2.25rem)',
                                fontWeight: 800,
                                color: '#18181b',
                            }}
                        >
                            พิสูจน์ได้ โดยเก็บความลับไว้กับตัว
                        </h2>

                        <p
                            style={{
                                margin: '0 0 1.75rem',
                                fontSize: '0.875rem',
                                color: '#475569',
                            }}
                        >
                            ZKP ช่วยให้ผู้ตรวจเช็กได้ว่าข้อความหนึ่งเป็นจริง โดยไม่ต้องเห็นข้อมูลลับที่ใช้พิสูจน์
                        </p>

                        <div
                            style={{
                                width: '100%',
                                maxWidth: '640px',
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                                gap: '1rem',
                                textAlign: 'left',
                                marginBottom: '1rem',
                            }}
                        >
                            <div
                                style={{
                                    backgroundColor: '#ffffff',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '1rem',
                                    padding: '1.25rem 1.375rem',
                                    boxShadow: '0 2px 10px rgba(15, 23, 42, 0.02)',
                                }}
                            >
                                <div style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.35rem' }}>
                                    สิ่งที่ Victor ตรวจได้
                                </div>
                                <div style={{ fontSize: '0.8125rem', color: '#64748b' }}>
                                    Mina รู้รหัสลับและอายุ 20 ปีขึ้นไป
                                </div>
                            </div>

                            <div
                                style={{
                                    backgroundColor: '#ffffff',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '1rem',
                                    padding: '1.25rem 1.375rem',
                                    boxShadow: '0 2px 10px rgba(15, 23, 42, 0.02)',
                                }}
                            >
                                <div style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.35rem' }}>
                                    สิ่งที่ Mina เก็บไว้
                                </div>
                                <div style={{ fontSize: '0.8125rem', color: '#64748b' }}>
                                    รหัสลับ วันเกิด และข้อมูลอื่นบนบัตร
                                </div>
                            </div>
                        </div>

                        <p style={{ margin: '0 0 2rem', fontSize: '0.75rem', color: '#64748b' }}>
                            ผลตรวจแต่ละครั้งยังบอกข้อมูลบางอย่างได้ เช่น เมื่อรู้ว่าอายุถึง 20 ปีและยังไม่ถึง 30 ปี ก็รู้ช่วงอายุได้
                        </p>

                        <button
                            type="button"
                            onClick={() => {
                                setDemoStep('crowd');
                                setCurrentQIndex(0);
                                setDemoMode('idle');
                                setShowZkpWay(false);
                                setV1aVerdict({ cls: '', html: '' });
                                setClubExpanded(false);
                                setClubRound1(false);
                                setClubWrongPass(false);
                                setAgeExpanded(false);
                                setAgeSentProof(false);
                                setAgeVictorAnswer(false);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            style={{
                                backgroundColor: 'transparent',
                                border: 'none',
                                color: '#0f172a',
                                fontSize: '0.875rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                                padding: '0.5rem 1rem',
                            }}
                        >
                            กลับไปลองเกมอีกครั้ง
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (viewMode === 'demo') {
        const notesMap = {
            idle: currentQ.noteIdle,
            shown: `เพื่อนเห็นทั้งภาพ พร้อมตำแหน่งของ${currentQ.name}`,
            masked: `เห็นแค่${currentQ.name}ผ่านรูที่ฉีก — ไม่มีอะไรบอกได้เลยว่ารูนี้มาจากส่วนไหนของภาพ`,
        };
        const zoom = 100 / currentQ.spanX;
        const aspect = (currentQ.spanY / currentQ.spanX) * imgRatio;
        const isStation1Done = solvedQuestions.size > 0;

        return (
            <div
                className="lab0-root"
                style={{
                    position: 'relative',
                    minHeight: '100vh',
                    backgroundColor: '#fafafa',
                    color: '#09090b',
                    fontFamily: "'Noto Sans Thai', -apple-system, BlinkMacSystemFont, sans-serif",
                    overflowX: 'hidden',
                }}
            >
                <div
                    aria-hidden="true"
                    style={{
                        position: 'fixed',
                        inset: 0,
                        pointerEvents: 'none',
                        zIndex: 0,
                        backgroundImage: [
                            'radial-gradient(circle at 50% 18%, rgba(228, 228, 231, 0.55) 0%, rgba(244, 244, 245, 0.25) 45%, transparent 72%)',
                            'linear-gradient(to right, rgba(161, 161, 170, 0.08) 1px, transparent 1px)',
                            'linear-gradient(to bottom, rgba(161, 161, 170, 0.08) 1px, transparent 1px)',
                        ].join(', '),
                        backgroundSize: '100% 100%, 40px 40px, 40px 40px',
                    }}
                />
                <Head title="Lab 0 · หน้าตัวอย่าง — Stealth Trade" />

                <style>{`
                    @keyframes lab0ChatPop {
                        0% { opacity: 0; transform: translateY(10px) scale(0.98); }
                        100% { opacity: 1; transform: translateY(0) scale(1); }
                    }
                `}</style>

                <div
                    style={{
                        position: 'relative',
                        zIndex: 1,
                        maxWidth: '920px',
                        margin: '0 auto',
                        padding: '1.5rem 1.25rem 4rem',
                    }}
                >
                    {/* Top Header Row */}
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.75rem',
                            marginBottom: '1.25rem',
                            flexWrap: 'wrap',
                        }}
                    >
                        <button
                            type="button"
                            onClick={() => {
                                if (demoStep === 'summary') {
                                    setDemoStep('age');
                                } else if (demoStep === 'age') {
                                    setDemoStep('club');
                                } else if (demoStep === 'club') {
                                    setDemoStep('crowd');
                                } else {
                                    setViewMode('intro');
                                }
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            aria-label={
                                demoStep === 'summary'
                                    ? 'กลับจุดตรวจอายุ'
                                    : demoStep === 'age'
                                    ? 'กลับหน้าคลับ'
                                    : demoStep === 'club'
                                    ? 'กลับสถานีที่ 1'
                                    : 'กลับหน้าบทนำ Lab 0'
                            }
                            style={{
                                width: '2.25rem',
                                height: '2.25rem',
                                borderRadius: '9999px',
                                border: '1px solid #e2e8f0',
                                backgroundColor: '#ffffff',
                                color: '#64748b',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
                            }}
                        >
                            <ChevronLeft style={{ width: '1rem', height: '1rem' }} />
                        </button>

                        {demoStep === 'club' || demoStep === 'age' || demoStep === 'summary' ? (
                            <h1
                                style={{
                                    margin: 0,
                                    fontSize: '1.25rem',
                                    fontWeight: 800,
                                    color: '#18181b',
                                }}
                            >
                                Lab 0: ทำความรู้จัก ZKP
                            </h1>
                        ) : (
                            <>
                                <div
                                    style={{
                                        width: '2.25rem',
                                        height: '2.25rem',
                                        borderRadius: '0.75rem',
                                        background: 'linear-gradient(140deg, #27272a, #09090b)',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        boxShadow: '0 4px 12px rgba(24, 24, 27, 0.18)',
                                        flexShrink: 0,
                                    }}
                                >
                                    <Shield style={{ width: '1.125rem', height: '1.125rem', color: '#ffffff' }} />
                                </div>

                                <span
                                    style={{
                                        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
                                        fontSize: '0.625rem',
                                        fontWeight: 600,
                                        letterSpacing: '0.06em',
                                        color: '#18181b',
                                        backgroundColor: '#f4f4f5',
                                        padding: '0.25rem 0.625rem',
                                        borderRadius: '0.375rem',
                                    }}
                                >
                                    STEALTH TRADE · ZKP EDUCATION LAB
                                </span>

                                <h1
                                    style={{
                                        margin: 0,
                                        fontSize: '1.125rem',
                                        fontWeight: 700,
                                        color: '#1e293b',
                                    }}
                                >
                                    Lab 0: ทำความรู้จัก ZKP{' '}
                                    <span style={{ fontSize: '0.8125rem', fontWeight: 400, color: '#94a3b8' }}>
                                        (Getting Started)
                                    </span>
                                </h1>
                            </>
                        )}
                    </div>

                    {/* Station 1 Card, Club Entrance, Age Check, or Summary */}
                    {demoStep === 'summary' ? (
                        <section
                            style={{
                                backgroundColor: '#ffffff',
                                border: '1px solid #e4e4e7',
                                borderRadius: '1.25rem',
                                padding: '2rem',
                                boxShadow: '0 4px 24px rgba(15, 23, 42, 0.05)',
                                textAlign: 'center',
                            }}
                        >
                            <p style={{ color: '#64748b', fontSize: '0.875rem', marginBottom: '1rem' }}>
                                หน้าสรุปผล (รอภาพต้นแบบจากผู้ใช้)
                            </p>
                            <button
                                type="button"
                                onClick={() => setDemoStep('age')}
                                style={{
                                    backgroundColor: '#f4f4f5',
                                    color: '#18181b',
                                    border: 'none',
                                    borderRadius: '9999px',
                                    padding: '0.5rem 1.25rem',
                                    fontSize: '0.8125rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                }}
                            >
                                ← กลับจุดตรวจอายุ
                            </button>
                        </section>
                    ) : demoStep === 'age' ? (
                        <>
                            <section
                                style={{
                                    backgroundColor: '#ffffff',
                                    border: '1px solid #e4e4e7',
                                    borderRadius: '1.25rem',
                                    padding: '1.5rem',
                                    boxShadow: '0 4px 24px rgba(15, 23, 42, 0.05)',
                                }}
                            >
                                {/* Card Header */}
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'flex-start',
                                        gap: '0.75rem',
                                        marginBottom: '1.25rem',
                                    }}
                                >
                                    <span
                                        style={{
                                            width: '1.75rem',
                                            height: '1.75rem',
                                            borderRadius: '0.5rem',
                                            background: 'linear-gradient(135deg, #27272a, #09090b)',
                                            color: '#ffffff',
                                            fontSize: '0.75rem',
                                            fontWeight: 700,
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            flexShrink: 0,
                                        }}
                                    >
                                        4
                                    </span>
                                    <div>
                                        <h2
                                            style={{
                                                margin: 0,
                                                fontSize: '1.0625rem',
                                                fontWeight: 700,
                                                color: '#18181b',
                                            }}
                                        >
                                            พิสูจน์อายุ โดยไม่เปิดเผยวันเกิด
                                        </h2>
                                        <p
                                            style={{
                                                margin: '0.3rem 0 0',
                                                fontSize: '0.8125rem',
                                                color: '#475569',
                                                lineHeight: 1.6,
                                            }}
                                        >
                                            Mina จะยืนยันว่า{' '}
                                            <span
                                                style={{
                                                    backgroundColor: '#f4f4f5',
                                                    color: '#27272a',
                                                    fontWeight: 600,
                                                    padding: '0.1rem 0.45rem',
                                                    borderRadius: '0.375rem',
                                                }}
                                            >
                                                อายุ 20 ปีขึ้นไป
                                            </span>{' '}
                                            โดย{' '}
                                            <span
                                                style={{
                                                    backgroundColor: '#f4f4f5',
                                                    color: '#27272a',
                                                    fontWeight: 600,
                                                    padding: '0.1rem 0.45rem',
                                                    borderRadius: '0.375rem',
                                                }}
                                            >
                                                เก็บวันเกิดไว้กับตัว
                                            </span>{' '}
                                            ได้อย่างไร?
                                        </p>
                                    </div>
                                </div>

                                {/* Inner Lavender Dialogue Box */}
                                <div
                                    style={{
                                        backgroundColor: '#f8f8fa',
                                        border: '1px solid #e4e4e7',
                                        borderRadius: '1rem',
                                        padding: '1.5rem 1.25rem',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        gap: '1.25rem',
                                    }}
                                >
                                    <span
                                        style={{
                                            backgroundColor: '#f4f4f5',
                                            color: '#18181b',
                                            borderRadius: '9999px',
                                            padding: '0.3rem 0.9rem',
                                            fontSize: '0.75rem',
                                            fontWeight: 700,
                                        }}
                                    >
                                        ก่อนเข้างาน
                                    </span>

                                    {/* Chat Dialogue */}
                                    <div
                                        style={{
                                            width: '100%',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '1rem',
                                        }}
                                    >
                                        {/* Msg 1: Victor (Left) */}
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'flex-start',
                                                justifyContent: 'flex-start',
                                                gap: '0.75rem',
                                                animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                animationDelay: '0.1s',
                                            }}
                                        >
                                            <div
                                                style={{
                                                    width: '2rem',
                                                    height: '2rem',
                                                    borderRadius: '9999px',
                                                    backgroundColor: '#52525b',
                                                    color: '#ffffff',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0,
                                                }}
                                            >
                                                <ShieldCheck style={{ width: '1rem', height: '1rem' }} />
                                            </div>
                                            <div
                                                style={{
                                                    backgroundColor: '#ffffff',
                                                    border: '1px solid #e2e8f0',
                                                    borderRadius: '1rem',
                                                    padding: '0.75rem 1rem',
                                                    maxWidth: '520px',
                                                }}
                                            >
                                                <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                    <span style={{ fontWeight: 700, color: '#18181b' }}>Victor</span>{' '}
                                                    <span style={{ color: '#94a3b8' }}>· ผู้ตรวจ</span>
                                                </div>
                                                <div style={{ fontSize: '0.8125rem', color: '#1e293b', lineHeight: 1.55 }}>
                                                    ยืนยันสมาชิกเรียบร้อยครับ งานนี้เข้าได้ตั้งแต่{' '}
                                                    <span style={{ color: '#18181b', fontWeight: 700 }}>อายุ 20 ปีขึ้นไป</span>{' '}
                                                    ขอดูบัตรเพื่อเช็กอายุหน่อยได้ไหมครับ?
                                                </div>
                                            </div>
                                        </div>

                                        {/* Msg 2: Mina (Right) */}
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'flex-start',
                                                justifyContent: 'flex-end',
                                                gap: '0.75rem',
                                                animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                animationDelay: '0.55s',
                                            }}
                                        >
                                            <div
                                                style={{
                                                    backgroundColor: '#f4f4f5',
                                                    borderRadius: '1rem',
                                                    padding: '0.75rem 1rem',
                                                    maxWidth: '480px',
                                                }}
                                            >
                                                <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                    <span style={{ fontWeight: 700, color: '#18181b' }}>Mina</span>{' '}
                                                    <span style={{ color: '#94a3b8' }}>· ผู้พิสูจน์</span>
                                                </div>
                                                <div style={{ fontSize: '0.8125rem', color: '#1e293b' }}>
                                                    แต่ถ้าให้ดูบัตรเลย คุณก็เห็นที่อยู่กับข้อมูลอย่างอื่นด้วยสิคะ มีวิธีอื่นไหมคะ?
                                                </div>
                                            </div>
                                            <div
                                                style={{
                                                    width: '2rem',
                                                    height: '2rem',
                                                    borderRadius: '9999px',
                                                    backgroundColor: '#18181b',
                                                    color: '#ffffff',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0,
                                                }}
                                            >
                                                <User style={{ width: '1rem', height: '1rem' }} />
                                            </div>
                                        </div>
                                    </div>

                                    {!ageExpanded ? (
                                        <button
                                            type="button"
                                            onClick={() => setAgeExpanded(true)}
                                            style={{
                                                background: 'linear-gradient(135deg, #27272a, #09090b)',
                                                color: '#ffffff',
                                                border: 'none',
                                                borderRadius: '9999px',
                                                padding: '0.65rem 1.5rem',
                                                fontSize: '0.8125rem',
                                                fontWeight: 700,
                                                cursor: 'pointer',
                                                boxShadow: '0 6px 18px rgba(24, 24, 27, 0.18)',
                                                animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                animationDelay: '0.95s',
                                            }}
                                        >
                                            ดูว่าในบัตรมีอะไรบ้าง
                                        </button>
                                    ) : (
                                        <>
                                            <span
                                                style={{
                                                    backgroundColor: '#f4f4f5',
                                                    color: '#18181b',
                                                    borderRadius: '9999px',
                                                    padding: '0.3rem 0.9rem',
                                                    fontSize: '0.75rem',
                                                    fontWeight: 700,
                                                }}
                                            >
                                                ถ้ายื่นบัตรให้ดู
                                            </span>

                                            <p
                                                style={{
                                                    margin: 0,
                                                    fontSize: '0.8125rem',
                                                    color: '#475569',
                                                    textAlign: 'center',
                                                }}
                                            >
                                                ถ้ายื่นบัตรให้ดู Victor จะเห็นชื่อ วันเกิด และที่อยู่พร้อมกัน
                                            </p>

                                            {/* ID Card Data Box */}
                                            <div
                                                style={{
                                                    width: '100%',
                                                    backgroundColor: '#ffffff',
                                                    border: '1px solid #e4e4e7',
                                                    borderRadius: '1rem',
                                                    overflow: 'hidden',
                                                }}
                                            >
                                                {[
                                                    { label: 'ชื่อ', value: 'Mina' },
                                                    { label: 'วันเกิด', value: '14 พ.ค. 2543' },
                                                    { label: 'ที่อยู่', value: '123 ถ.สุขุมวิท กรุงเทพฯ' },
                                                ].map((row, idx) => (
                                                    <div
                                                        key={idx}
                                                        style={{
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'space-between',
                                                            padding: '0.875rem 1.25rem',
                                                            borderBottom: idx < 2 ? '1px solid #f1f5f9' : 'none',
                                                            fontSize: '0.8125rem',
                                                        }}
                                                    >
                                                        <span style={{ color: '#64748b' }}>{row.label}</span>
                                                        <span style={{ fontWeight: 700, color: '#0f172a' }}>
                                                            {row.value}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>

                                            {/* Dialogue */}
                                            <div
                                                style={{
                                                    width: '100%',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: '1rem',
                                                }}
                                            >
                                                {/* Msg 3: Mina (Right) */}
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'flex-start',
                                                        justifyContent: 'flex-end',
                                                        gap: '0.75rem',
                                                        animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                        animationDelay: '0.45s',
                                                    }}
                                                >
                                                    <div
                                                        style={{
                                                            backgroundColor: '#f4f4f5',
                                                            borderRadius: '1rem',
                                                            padding: '0.75rem 1rem',
                                                            maxWidth: '420px',
                                                        }}
                                                    >
                                                        <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                            <span style={{ fontWeight: 700, color: '#18181b' }}>Mina</span>{' '}
                                                            <span style={{ color: '#94a3b8' }}>· ผู้พิสูจน์</span>
                                                        </div>
                                                        <div style={{ fontSize: '0.8125rem', color: '#1e293b' }}>
                                                            ฉันมีบัตรอยู่ในแอปด้วยค่ะ ใช้แบบนั้นได้ไหมคะ?
                                                        </div>
                                                    </div>
                                                    <div
                                                        style={{
                                                            width: '2rem',
                                                            height: '2rem',
                                                            borderRadius: '9999px',
                                                            backgroundColor: '#18181b',
                                                            color: '#ffffff',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            flexShrink: 0,
                                                        }}
                                                    >
                                                        <User style={{ width: '1rem', height: '1rem' }} />
                                                    </div>
                                                </div>

                                                {/* Msg 4: Victor (Left) */}
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'flex-start',
                                                        justifyContent: 'flex-start',
                                                        gap: '0.75rem',
                                                        animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                        animationDelay: '0.9s',
                                                    }}
                                                >
                                                    <div
                                                        style={{
                                                            width: '2rem',
                                                            height: '2rem',
                                                            borderRadius: '9999px',
                                                            backgroundColor: '#52525b',
                                                            color: '#ffffff',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            flexShrink: 0,
                                                        }}
                                                    >
                                                        <ShieldCheck style={{ width: '1rem', height: '1rem' }} />
                                                    </div>
                                                    <div
                                                        style={{
                                                            backgroundColor: '#ffffff',
                                                            border: '1px solid #e2e8f0',
                                                            borderRadius: '1rem',
                                                            padding: '0.75rem 1rem',
                                                            maxWidth: '540px',
                                                        }}
                                                    >
                                                        <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                            <span style={{ fontWeight: 700, color: '#18181b' }}>Victor</span>{' '}
                                                            <span style={{ color: '#94a3b8' }}>· ผู้ตรวจ</span>
                                                        </div>
                                                        <div style={{ fontSize: '0.8125rem', color: '#1e293b', lineHeight: 1.55 }}>
                                                            ได้ครับ ในแอปมีตัวเลือก{' '}
                                                            <span style={{ color: '#18181b', fontWeight: 700 }}>ยืนยันว่าอายุ 20 ปีขึ้นไป</span>{' '}
                                                            กดส่งอันนั้นให้ผมก็พอครับ
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {!ageSentProof ? (
                                                <button
                                                    type="button"
                                                    onClick={() => setAgeSentProof(true)}
                                                    style={{
                                                        background: 'linear-gradient(135deg, #27272a, #09090b)',
                                                        color: '#ffffff',
                                                        border: 'none',
                                                        borderRadius: '9999px',
                                                        padding: '0.65rem 1.5rem',
                                                        fontSize: '0.8125rem',
                                                        fontWeight: 700,
                                                        cursor: 'pointer',
                                                        boxShadow: '0 6px 18px rgba(24, 24, 27, 0.18)',
                                                        animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                        animationDelay: '1.25s',
                                                    }}
                                                >
                                                    ส่งเฉพาะหลักฐานอายุ
                                                </button>
                                            ) : (
                                                <>
                                                    <span
                                                        style={{
                                                            backgroundColor: '#f4f4f5',
                                                            color: '#18181b',
                                                            borderRadius: '9999px',
                                                            padding: '0.3rem 0.9rem',
                                                            fontSize: '0.75rem',
                                                            fontWeight: 700,
                                                        }}
                                                    >
                                                        หลังส่งหลักฐาน
                                                    </span>

                                                    {/* Diagram Card: ส่งแค่หลักฐานอายุ */}
                                                    <div
                                                        style={{
                                                            width: '100%',
                                                            maxWidth: '640px',
                                                            backgroundColor: '#ffffff',
                                                            border: '1px solid #e4e4e7',
                                                            borderRadius: '1rem',
                                                            padding: '1.25rem 1.5rem',
                                                            boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)',
                                                            animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                            animationDelay: '0.1s',
                                                        }}
                                                    >
                                                        <h3
                                                            style={{
                                                                margin: '0 0 1.125rem',
                                                                fontSize: '0.9375rem',
                                                                fontWeight: 700,
                                                                color: '#0f172a',
                                                                textAlign: 'center',
                                                            }}
                                                        >
                                                            ส่งแค่หลักฐานอายุ
                                                        </h3>

                                                        <div
                                                            style={{
                                                                display: 'grid',
                                                                gridTemplateColumns: '1fr 1.25fr 1fr',
                                                                alignItems: 'center',
                                                                gap: '1rem',
                                                            }}
                                                        >
                                                            {/* Left: Mina's Phone */}
                                                            <div
                                                                style={{
                                                                    backgroundColor: '#f4f4f5',
                                                                    borderRadius: '0.875rem',
                                                                    padding: '0.875rem 0.75rem',
                                                                    display: 'flex',
                                                                    flexDirection: 'column',
                                                                    alignItems: 'center',
                                                                    gap: '0.45rem',
                                                                    textAlign: 'center',
                                                                }}
                                                            >
                                                                <Smartphone style={{ width: '1.125rem', height: '1.125rem', color: '#18181b' }} />
                                                                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1e293b' }}>
                                                                    มือถือ Mina
                                                                </div>
                                                                <div
                                                                    style={{
                                                                        width: '100%',
                                                                        backgroundColor: '#ffffff',
                                                                        border: '1px dashed #a1a1aa',
                                                                        borderRadius: '0.5rem',
                                                                        padding: '0.4rem 0.5rem',
                                                                        display: 'flex',
                                                                        flexDirection: 'column',
                                                                        alignItems: 'center',
                                                                        gap: '0.15rem',
                                                                    }}
                                                                >
                                                                    <div
                                                                        style={{
                                                                            fontSize: '0.6875rem',
                                                                            fontWeight: 700,
                                                                            color: '#27272a',
                                                                            display: 'inline-flex',
                                                                            alignItems: 'center',
                                                                            gap: '0.25rem',
                                                                        }}
                                                                    >
                                                                        <Lock style={{ width: '0.7rem', height: '0.7rem' }} />
                                                                        บัตรอยู่ในมือถือ
                                                                    </div>
                                                                    <div style={{ fontSize: '0.625rem', color: '#64748b' }}>
                                                                        ชื่อ · วันเกิด · ที่อยู่
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* Center Arrow */}
                                                            <div
                                                                style={{
                                                                    display: 'flex',
                                                                    flexDirection: 'column',
                                                                    alignItems: 'center',
                                                                    gap: '0.25rem',
                                                                }}
                                                            >
                                                                <span
                                                                    style={{
                                                                        backgroundColor: '#f4f4f5',
                                                                        color: '#27272a',
                                                                        borderRadius: '9999px',
                                                                        padding: '0.25rem 0.75rem',
                                                                        fontSize: '0.6875rem',
                                                                        fontWeight: 700,
                                                                    }}
                                                                >
                                                                    หลักฐานอายุ 20+
                                                                </span>
                                                                <div style={{ color: '#3f3f46', fontWeight: 700, fontSize: '0.8125rem' }}>
                                                                    ──────────────→
                                                                </div>
                                                            </div>

                                                            {/* Right: Victor's Machine */}
                                                            <div
                                                                style={{
                                                                    backgroundColor: '#ecfdf5',
                                                                    borderRadius: '0.875rem',
                                                                    padding: '1.25rem 0.75rem',
                                                                    display: 'flex',
                                                                    flexDirection: 'column',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center',
                                                                    gap: '0.35rem',
                                                                    textAlign: 'center',
                                                                }}
                                                            >
                                                                <ShieldCheck style={{ width: '1.125rem', height: '1.125rem', color: '#16a34a' }} />
                                                                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0f172a' }}>
                                                                    เครื่อง Victor
                                                                </div>
                                                                <div style={{ fontSize: '0.6875rem', fontWeight: 600, color: '#15803d' }}>
                                                                    ผ่าน · อายุถึงเกณฑ์
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Dialogue after sending proof */}
                                                    <div
                                                        style={{
                                                            width: '100%',
                                                            display: 'flex',
                                                            flexDirection: 'column',
                                                            gap: '1rem',
                                                        }}
                                                    >
                                                        {/* Msg 5: Victor (Left) */}
                                                        <div
                                                            style={{
                                                                display: 'flex',
                                                                alignItems: 'flex-start',
                                                                justifyContent: 'flex-start',
                                                                gap: '0.75rem',
                                                                animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                                animationDelay: '0.45s',
                                                            }}
                                                        >
                                                            <div
                                                                style={{
                                                                    width: '2rem',
                                                                    height: '2rem',
                                                                    borderRadius: '9999px',
                                                                    backgroundColor: '#52525b',
                                                                    color: '#ffffff',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center',
                                                                    flexShrink: 0,
                                                                }}
                                                            >
                                                                <ShieldCheck style={{ width: '1rem', height: '1rem' }} />
                                                            </div>
                                                            <div
                                                                style={{
                                                                    backgroundColor: '#ffffff',
                                                                    border: '1px solid #e2e8f0',
                                                                    borderRadius: '1rem',
                                                                    padding: '0.75rem 1rem',
                                                                    maxWidth: '500px',
                                                                }}
                                                            >
                                                                <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                                    <span style={{ fontWeight: 700, color: '#18181b' }}>Victor</span>{' '}
                                                                    <span style={{ color: '#94a3b8' }}>· ผู้ตรวจ</span>
                                                                </div>
                                                                <div style={{ fontSize: '0.8125rem', color: '#1e293b', lineHeight: 1.55 }}>
                                                                    ผ่านแล้วครับ เครื่องผมขึ้นแค่ว่า{' '}
                                                                    <span style={{ color: '#18181b', fontWeight: 700 }}>อายุถึงเกณฑ์</span>{' '}
                                                                    เชิญเข้างานได้เลยครับ
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Msg 6: Mina (Right) */}
                                                        <div
                                                            style={{
                                                                display: 'flex',
                                                                alignItems: 'flex-start',
                                                                justifyContent: 'flex-end',
                                                                gap: '0.75rem',
                                                                animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                                animationDelay: '0.9s',
                                                            }}
                                                        >
                                                            <div
                                                                style={{
                                                                    backgroundColor: '#f4f4f5',
                                                                    borderRadius: '1rem',
                                                                    padding: '0.75rem 1rem',
                                                                    maxWidth: '520px',
                                                                }}
                                                            >
                                                                <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                                    <span style={{ fontWeight: 700, color: '#18181b' }}>Mina</span>{' '}
                                                                    <span style={{ color: '#94a3b8' }}>· ผู้พิสูจน์</span>
                                                                </div>
                                                                <div style={{ fontSize: '0.8125rem', color: '#1e293b', lineHeight: 1.55 }}>
                                                                    ขอถามอีกนิดได้ไหมคะ? ถ้าฉันยืนยันเพิ่มว่า{' '}
                                                                    <span style={{ color: '#18181b', fontWeight: 700 }}>ยังไม่ถึง 30</span>{' '}
                                                                    คุณก็พอเดาช่วงอายุฉันได้แล้วใช่ไหมคะ?
                                                                </div>
                                                            </div>
                                                            <div
                                                                style={{
                                                                    width: '2rem',
                                                                    height: '2rem',
                                                                    borderRadius: '9999px',
                                                                    backgroundColor: '#18181b',
                                                                    color: '#ffffff',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center',
                                                                    flexShrink: 0,
                                                                }}
                                                            >
                                                                <User style={{ width: '1rem', height: '1rem' }} />
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {!ageVictorAnswer ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => setAgeVictorAnswer(true)}
                                                            style={{
                                                                background: 'linear-gradient(135deg, #27272a, #09090b)',
                                                                color: '#ffffff',
                                                                border: 'none',
                                                                borderRadius: '9999px',
                                                                padding: '0.65rem 1.5rem',
                                                                fontSize: '0.8125rem',
                                                                fontWeight: 700,
                                                                cursor: 'pointer',
                                                                boxShadow: '0 6px 18px rgba(24, 24, 27, 0.18)',
                                                                animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                                animationDelay: '1.25s',
                                                            }}
                                                        >
                                                            ดูว่า Victor ตอบยังไง
                                                        </button>
                                                    ) : (
                                                        <>
                                                            <span
                                                                style={{
                                                                    backgroundColor: '#f4f4f5',
                                                                    color: '#18181b',
                                                                    borderRadius: '9999px',
                                                                    padding: '0.3rem 0.9rem',
                                                                    fontSize: '0.75rem',
                                                                    fontWeight: 700,
                                                                }}
                                                            >
                                                                พอรู้สองอย่างพร้อมกัน
                                                            </span>

                                                            <div
                                                                style={{
                                                                    width: '100%',
                                                                    display: 'flex',
                                                                    flexDirection: 'column',
                                                                    gap: '1rem',
                                                                }}
                                                            >
                                                                {/* Msg 7: Victor (Left) */}
                                                                <div
                                                                    style={{
                                                                        display: 'flex',
                                                                        alignItems: 'flex-start',
                                                                        justifyContent: 'flex-start',
                                                                        gap: '0.75rem',
                                                                        animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                                        animationDelay: '0.15s',
                                                                    }}
                                                                >
                                                                    <div
                                                                        style={{
                                                                            width: '2rem',
                                                                            height: '2rem',
                                                                            borderRadius: '9999px',
                                                                            backgroundColor: '#52525b',
                                                                            color: '#ffffff',
                                                                            display: 'flex',
                                                                            alignItems: 'center',
                                                                            justifyContent: 'center',
                                                                            flexShrink: 0,
                                                                        }}
                                                                    >
                                                                        <ShieldCheck style={{ width: '1rem', height: '1rem' }} />
                                                                    </div>
                                                                    <div
                                                                        style={{
                                                                            backgroundColor: '#ffffff',
                                                                            border: '1px solid #e2e8f0',
                                                                            borderRadius: '1rem',
                                                                            padding: '0.75rem 1rem',
                                                                            maxWidth: '520px',
                                                                        }}
                                                                    >
                                                                        <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                                            <span style={{ fontWeight: 700, color: '#18181b' }}>Victor</span>{' '}
                                                                            <span style={{ color: '#94a3b8' }}>· ผู้ตรวจ</span>
                                                                        </div>
                                                                        <div style={{ fontSize: '0.8125rem', color: '#1e293b', lineHeight: 1.55 }}>
                                                                            ใช่ครับ เอาสองคำตอบมารวมกัน ผมก็รู้ว่าคุณอายุ{' '}
                                                                            <span style={{ color: '#18181b', fontWeight: 700 }}>20 ถึง 29 ปี</span>{' '}
                                                                            แต่ยังไม่รู้วันเกิดครับ
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                {/* Msg 8: Mina (Right) */}
                                                                <div
                                                                    style={{
                                                                        display: 'flex',
                                                                        alignItems: 'flex-start',
                                                                        justifyContent: 'flex-end',
                                                                        gap: '0.75rem',
                                                                        animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                                        animationDelay: '0.6s',
                                                                    }}
                                                                >
                                                                    <div
                                                                        style={{
                                                                            backgroundColor: '#f4f4f5',
                                                                            borderRadius: '1rem',
                                                                            padding: '0.75rem 1rem',
                                                                            maxWidth: '500px',
                                                                        }}
                                                                    >
                                                                        <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                                            <span style={{ fontWeight: 700, color: '#18181b' }}>Mina</span>{' '}
                                                                            <span style={{ color: '#94a3b8' }}>· ผู้พิสูจน์</span>
                                                                        </div>
                                                                        <div style={{ fontSize: '0.8125rem', color: '#1e293b' }}>
                                                                            อ๋อ เข้าใจแล้วค่ะ ถ้าเขาขอแค่ 20 ปีขึ้นไป ฉันก็ส่งแค่ข้อนั้นพอ
                                                                        </div>
                                                                    </div>
                                                                    <div
                                                                        style={{
                                                                            width: '2rem',
                                                                            height: '2rem',
                                                                            borderRadius: '9999px',
                                                                            backgroundColor: '#18181b',
                                                                            color: '#ffffff',
                                                                            display: 'flex',
                                                                            alignItems: 'center',
                                                                            justifyContent: 'center',
                                                                            flexShrink: 0,
                                                                        }}
                                                                    >
                                                                        <User style={{ width: '1rem', height: '1rem' }} />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </>
                                                    )}
                                                </>
                                            )}
                                        </>
                                    )}
                                </div>
                            </section>

                            {/* Post-Age Reflection Card */}
                            {ageVictorAnswer && (
                                <section
                                    style={{
                                        backgroundColor: '#ffffff',
                                        border: '1px solid #e4e4e7',
                                        borderRadius: '1.25rem',
                                        padding: '1.75rem 2rem',
                                        boxShadow: '0 4px 24px rgba(15, 23, 42, 0.05)',
                                        marginTop: '1.25rem',
                                        animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                        animationDelay: '0.9s',
                                    }}
                                >
                                    <span
                                        style={{
                                            display: 'inline-block',
                                            backgroundColor: '#f4f4f5',
                                            color: '#18181b',
                                            borderRadius: '9999px',
                                            padding: '0.25rem 0.75rem',
                                            fontSize: '0.6875rem',
                                            fontWeight: 600,
                                            marginBottom: '0.75rem',
                                        }}
                                    >
                                        หลังลองตัวอย่างแล้ว
                                    </span>

                                    <h3
                                        style={{
                                            margin: '0 0 0.625rem',
                                            fontSize: '1.375rem',
                                            fontWeight: 700,
                                            color: '#18181b',
                                            lineHeight: 1.35,
                                        }}
                                    >
                                        ยืนยันว่าอายุถึงเกณฑ์ โดยไม่ต้องบอกวันเกิด
                                    </h3>

                                    <p
                                        style={{
                                            margin: 0,
                                            fontSize: '0.875rem',
                                            color: '#334155',
                                            lineHeight: 1.7,
                                        }}
                                    >
                                        Victor ตรวจได้ว่า Mina อายุ 20 ปีขึ้นไป ส่วนวันเกิดกับที่อยู่ยังอยู่กับ Mina
                                    </p>

                                    <div
                                        style={{
                                            marginTop: '1.25rem',
                                            paddingBottom: '0.5rem',
                                            borderBottom: '1px solid #f1f5f9',
                                            fontSize: '0.75rem',
                                            color: '#94a3b8',
                                        }}
                                    >
                                        ตอบสั้น ๆ
                                    </div>

                                    <div
                                        style={{
                                            padding: '0.875rem 0',
                                            borderBottom: '1px solid #f1f5f9',
                                        }}
                                    >
                                        <div
                                            style={{
                                                fontSize: '0.9375rem',
                                                fontWeight: 700,
                                                color: '#18181b',
                                                marginBottom: '0.25rem',
                                            }}
                                        >
                                            Victor ตรวจอายุโดยไม่เห็นวันเกิดได้อย่างไร?
                                        </div>
                                        <div
                                            style={{
                                                fontSize: '0.8125rem',
                                                color: '#475569',
                                                lineHeight: 1.65,
                                            }}
                                        >
                                            แอปสร้างหลักฐานให้ Victor ตรวจได้สองอย่าง: วันเกิดมาจากบัตรที่ผู้ออกบัตรรับรองไว้ และเมื่อคำนวณจากวันเกิดนั้น Mina อายุ 20 ปีขึ้นไป Victor จึงตรวจได้โดยไม่เห็นวันเกิดหรือบัตรทั้งใบ
                                        </div>
                                    </div>

                                    <div style={{ padding: '0.875rem 0' }}>
                                        <div
                                            style={{
                                                fontSize: '0.9375rem',
                                                fontWeight: 700,
                                                color: '#18181b',
                                                marginBottom: '0.25rem',
                                            }}
                                        >
                                            ถ้าตรวจหลายเงื่อนไข จะรู้อะไรเพิ่ม?
                                        </div>
                                        <div
                                            style={{
                                                fontSize: '0.8125rem',
                                                color: '#475569',
                                                lineHeight: 1.65,
                                            }}
                                        >
                                            ถ้ารู้ทั้งว่าอายุถึง 20 ปีและยังไม่ถึง 30 ปี Victor ก็รู้ช่วงอายุได้ แม้ไม่เคยเห็นวันเกิด
                                        </div>
                                    </div>

                                    <div
                                        style={{
                                            marginTop: '1.25rem',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: '0.625rem',
                                        }}
                                    >
                                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                            ถ้า Victor อยากรู้แค่ว่า Mina อายุถึงเกณฑ์ เขาจำเป็นต้องเห็นวันเกิดไหม?
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setDemoStep('summary');
                                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                            }}
                                            style={{
                                                background: 'linear-gradient(135deg, #27272a, #09090b)',
                                                color: '#ffffff',
                                                border: 'none',
                                                borderRadius: '9999px',
                                                padding: '0.65rem 1.5rem',
                                                fontSize: '0.8125rem',
                                                fontWeight: 700,
                                                cursor: 'pointer',
                                                boxShadow: '0 6px 18px rgba(24, 24, 27, 0.18)',
                                            }}
                                        >
                                            ดูสรุปผล →
                                        </button>
                                    </div>
                                </section>
                            )}

                            <p
                                style={{
                                    margin: '1.5rem 0 0',
                                    fontSize: '0.75rem',
                                    color: '#94a3b8',
                                    textAlign: 'center',
                                }}
                            >
                                Stealth Trade · ZKP Education Lab
                            </p>
                        </>
                    ) : demoStep === 'club' ? (
                        <>
                            <section
                                style={{
                                    backgroundColor: '#ffffff',
                                    border: '1px solid #e4e4e7',
                                    borderRadius: '1.25rem',
                                    padding: '1.5rem',
                                    boxShadow: '0 4px 24px rgba(15, 23, 42, 0.05)',
                                }}
                            >
                                {/* Card Header */}
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'flex-start',
                                        gap: '0.75rem',
                                        marginBottom: '1.25rem',
                                    }}
                                >
                                    <span
                                        style={{
                                            width: '1.75rem',
                                            height: '1.75rem',
                                            borderRadius: '0.5rem',
                                            background: 'linear-gradient(135deg, #27272a, #09090b)',
                                            color: '#ffffff',
                                            fontSize: '0.75rem',
                                            fontWeight: 700,
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            flexShrink: 0,
                                        }}
                                    >
                                        3
                                    </span>
                                    <div>
                                        <h2
                                            style={{
                                                margin: 0,
                                                fontSize: '1.0625rem',
                                                fontWeight: 700,
                                                color: '#18181b',
                                            }}
                                        >
                                            พิสูจน์ว่ารู้รหัสลับ โดยไม่ต้องบอกใคร
                                        </h2>
                                        <p
                                            style={{
                                                margin: '0.3rem 0 0',
                                                fontSize: '0.8125rem',
                                                color: '#475569',
                                                lineHeight: 1.6,
                                            }}
                                        >
                                            Victor จะรู้ได้อย่างไรว่า Mina{' '}
                                            <span
                                                style={{
                                                    backgroundColor: '#f4f4f5',
                                                    color: '#27272a',
                                                    fontWeight: 600,
                                                    padding: '0.1rem 0.45rem',
                                                    borderRadius: '0.375rem',
                                                }}
                                            >
                                                เป็นสมาชิก
                                            </span>{' '}
                                            โดยที่เธอ{' '}
                                            <span
                                                style={{
                                                    backgroundColor: '#f4f4f5',
                                                    color: '#27272a',
                                                    fontWeight: 600,
                                                    padding: '0.1rem 0.45rem',
                                                    borderRadius: '0.375rem',
                                                }}
                                            >
                                                ไม่ต้องบอกหรือส่งรหัสลับให้ใคร
                                            </span>{' '}
                                            ?
                                        </p>
                                    </div>
                                </div>

                                {/* Inner Lavender Dialogue Box */}
                                <div
                                    style={{
                                        backgroundColor: '#f8f8fa',
                                        border: '1px solid #e4e4e7',
                                        borderRadius: '1rem',
                                        padding: '1.5rem 1.25rem',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        gap: '1.25rem',
                                    }}
                                >
                                    <span
                                        style={{
                                            backgroundColor: '#f4f4f5',
                                            color: '#18181b',
                                            borderRadius: '9999px',
                                            padding: '0.3rem 0.9rem',
                                            fontSize: '0.75rem',
                                            fontWeight: 700,
                                        }}
                                    >
                                        ที่ทางเข้างาน
                                    </span>

                                    <p
                                        style={{
                                            margin: 0,
                                            fontSize: '0.8125rem',
                                            color: '#475569',
                                            lineHeight: 1.7,
                                            textAlign: 'center',
                                            maxWidth: '640px',
                                        }}
                                    >
                                        Mina เป็นสมาชิกคลับและเก็บรหัสลับไว้ในแอปบนมือถือของเธอ ตอนสมัคร คลับเก็บไว้เพียงค่าที่คำนวณจากรหัส
                                        ซึ่งใช้ตรวจสอบได้ แต่ย้อนกลับไปหารหัสไม่ได้ วันนี้เธอต้องพิสูจน์ว่าเป็นสมาชิกก่อนเข้างาน
                                    </p>

                                    {/* Chat Dialogue */}
                                    <div
                                        style={{
                                            width: '100%',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '1rem',
                                        }}
                                    >
                                        {/* Msg 1: Mina (Right) */}
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'flex-start',
                                                justifyContent: 'flex-end',
                                                gap: '0.75rem',
                                                animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                animationDelay: '0.1s',
                                            }}
                                        >
                                            <div
                                                style={{
                                                    backgroundColor: '#f4f4f5',
                                                    borderRadius: '1rem',
                                                    padding: '0.75rem 1rem',
                                                    maxWidth: '420px',
                                                }}
                                            >
                                                <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                    <span style={{ fontWeight: 700, color: '#18181b' }}>Mina</span>{' '}
                                                    <span style={{ color: '#94a3b8' }}>· ผู้พิสูจน์</span>
                                                </div>
                                                <div style={{ fontSize: '0.8125rem', color: '#1e293b' }}>
                                                    สวัสดีค่ะ ฉันอยากเข้าร่วมงานของคลับค่ะ
                                                </div>
                                            </div>
                                            <div
                                                style={{
                                                    width: '2rem',
                                                    height: '2rem',
                                                    borderRadius: '9999px',
                                                    backgroundColor: '#18181b',
                                                    color: '#ffffff',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0,
                                                }}
                                            >
                                                <User style={{ width: '1rem', height: '1rem' }} />
                                            </div>
                                        </div>

                                        {/* Msg 2: Victor (Left) */}
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'flex-start',
                                                justifyContent: 'flex-start',
                                                gap: '0.75rem',
                                                animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                animationDelay: '0.55s',
                                            }}
                                        >
                                            <div
                                                style={{
                                                    width: '2rem',
                                                    height: '2rem',
                                                    borderRadius: '9999px',
                                                    backgroundColor: '#52525b',
                                                    color: '#ffffff',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0,
                                                }}
                                            >
                                                <ShieldCheck style={{ width: '1rem', height: '1rem' }} />
                                            </div>
                                            <div
                                                style={{
                                                    backgroundColor: '#ffffff',
                                                    border: '1px solid #e2e8f0',
                                                    borderRadius: '1rem',
                                                    padding: '0.75rem 1rem',
                                                    maxWidth: '440px',
                                                }}
                                            >
                                                <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                    <span style={{ fontWeight: 700, color: '#18181b' }}>Victor</span>{' '}
                                                    <span style={{ color: '#94a3b8' }}>· ผู้ตรวจ</span>
                                                </div>
                                                <div style={{ fontSize: '0.8125rem', color: '#1e293b' }}>
                                                    สวัสดีครับ งานนี้สำหรับสมาชิกครับ คุณมีวิธียืนยันว่าเป็นสมาชิกไหมครับ?
                                                </div>
                                            </div>
                                        </div>

                                        {/* Msg 3: Mina (Right) */}
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'flex-start',
                                                justifyContent: 'flex-end',
                                                gap: '0.75rem',
                                                animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                animationDelay: '1.0s',
                                            }}
                                        >
                                            <div
                                                style={{
                                                    backgroundColor: '#f4f4f5',
                                                    borderRadius: '1rem',
                                                    padding: '0.75rem 1rem',
                                                    maxWidth: '420px',
                                                }}
                                            >
                                                <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                    <span style={{ fontWeight: 700, color: '#18181b' }}>Mina</span>{' '}
                                                    <span style={{ color: '#94a3b8' }}>· ผู้พิสูจน์</span>
                                                </div>
                                                <div style={{ fontSize: '0.8125rem', color: '#1e293b' }}>
                                                    มีค่ะ ต้องบอกรหัสให้คุณฟังไหมคะ?
                                                </div>
                                            </div>
                                            <div
                                                style={{
                                                    width: '2rem',
                                                    height: '2rem',
                                                    borderRadius: '9999px',
                                                    backgroundColor: '#18181b',
                                                    color: '#ffffff',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0,
                                                }}
                                            >
                                                <User style={{ width: '1rem', height: '1rem' }} />
                                            </div>
                                        </div>
                                    </div>

                                    {/* CTA Button or Step 2 Dialogue: ยืนยันตัวตนโดยไม่บอกรหัส */}
                                    {!clubExpanded ? (
                                        <button
                                            type="button"
                                            onClick={() => setClubExpanded(true)}
                                            style={{
                                                background: 'linear-gradient(135deg, #27272a, #09090b)',
                                                color: '#ffffff',
                                                border: 'none',
                                                borderRadius: '9999px',
                                                padding: '0.65rem 1.5rem',
                                                fontSize: '0.8125rem',
                                                fontWeight: 700,
                                                cursor: 'pointer',
                                                boxShadow: '0 6px 18px rgba(24, 24, 27, 0.18)',
                                                animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                animationDelay: '1.35s',
                                            }}
                                        >
                                            ดูวิธียืนยันสมาชิก
                                        </button>
                                    ) : (
                                        <>
                                            <span
                                                style={{
                                                    backgroundColor: '#f4f4f5',
                                                    color: '#18181b',
                                                    borderRadius: '9999px',
                                                    padding: '0.3rem 0.9rem',
                                                    fontSize: '0.75rem',
                                                    fontWeight: 700,
                                                }}
                                            >
                                                ยืนยันตัวตนโดยไม่บอกรหัส
                                            </span>

                                            <p
                                                style={{
                                                    margin: 0,
                                                    fontSize: '0.8125rem',
                                                    color: '#475569',
                                                    textAlign: 'center',
                                                }}
                                            >
                                                Victor ต้องการเช็กว่า Mina เป็นสมาชิกจริง โดยไม่เห็นรหัสลับของเธอ
                                            </p>

                                            <div
                                                style={{
                                                    width: '100%',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: '1rem',
                                                }}
                                            >
                                                {/* Msg 4: Victor (Left) */}
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'flex-start',
                                                        justifyContent: 'flex-start',
                                                        gap: '0.75rem',
                                                        animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                        animationDelay: '0.15s',
                                                    }}
                                                >
                                                    <div
                                                        style={{
                                                            width: '2rem',
                                                            height: '2rem',
                                                            borderRadius: '9999px',
                                                            backgroundColor: '#52525b',
                                                            color: '#ffffff',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            flexShrink: 0,
                                                        }}
                                                    >
                                                        <ShieldCheck style={{ width: '1rem', height: '1rem' }} />
                                                    </div>
                                                    <div
                                                        style={{
                                                            backgroundColor: '#ffffff',
                                                            border: '1px solid #e2e8f0',
                                                            borderRadius: '1rem',
                                                            padding: '0.75rem 1rem',
                                                            maxWidth: '480px',
                                                        }}
                                                    >
                                                        <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                            <span style={{ fontWeight: 700, color: '#18181b' }}>Victor</span>{' '}
                                                            <span style={{ color: '#94a3b8' }}>· ผู้ตรวจ</span>
                                                        </div>
                                                        <div style={{ fontSize: '0.8125rem', color: '#1e293b', lineHeight: 1.55 }}>
                                                            ไม่ต้องครับ ผมไม่ควรเห็นรหัสของคุณ เปิดแอปสมาชิกในมือถือแล้วกดยืนยันตัวตนได้เลยครับ
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Msg 5: Mina (Right) */}
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'flex-start',
                                                        justifyContent: 'flex-end',
                                                        gap: '0.75rem',
                                                        animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                        animationDelay: '0.6s',
                                                    }}
                                                >
                                                    <div
                                                        style={{
                                                            backgroundColor: '#f4f4f5',
                                                            borderRadius: '1rem',
                                                            padding: '0.75rem 1rem',
                                                            maxWidth: '420px',
                                                        }}
                                                    >
                                                        <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                            <span style={{ fontWeight: 700, color: '#18181b' }}>Mina</span>{' '}
                                                            <span style={{ color: '#94a3b8' }}>· ผู้พิสูจน์</span>
                                                        </div>
                                                        <div style={{ fontSize: '0.8125rem', color: '#1e293b' }}>
                                                            แล้วเครื่องของคุณจะเห็นรหัสในแอปฉันไหมคะ?
                                                        </div>
                                                    </div>
                                                    <div
                                                        style={{
                                                            width: '2rem',
                                                            height: '2rem',
                                                            borderRadius: '9999px',
                                                            backgroundColor: '#18181b',
                                                            color: '#ffffff',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            flexShrink: 0,
                                                        }}
                                                    >
                                                        <User style={{ width: '1rem', height: '1rem' }} />
                                                    </div>
                                                </div>

                                                {/* Msg 6: Victor (Left) */}
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'flex-start',
                                                        justifyContent: 'flex-start',
                                                        gap: '0.75rem',
                                                        animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                        animationDelay: '1.05s',
                                                    }}
                                                >
                                                    <div
                                                        style={{
                                                            width: '2rem',
                                                            height: '2rem',
                                                            borderRadius: '9999px',
                                                            backgroundColor: '#52525b',
                                                            color: '#ffffff',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            flexShrink: 0,
                                                        }}
                                                    >
                                                        <ShieldCheck style={{ width: '1rem', height: '1rem' }} />
                                                    </div>
                                                    <div
                                                        style={{
                                                            backgroundColor: '#ffffff',
                                                            border: '1px solid #e2e8f0',
                                                            borderRadius: '1rem',
                                                            padding: '0.75rem 1rem',
                                                            maxWidth: '560px',
                                                        }}
                                                    >
                                                        <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                            <span style={{ fontWeight: 700, color: '#18181b' }}>Victor</span>{' '}
                                                            <span style={{ color: '#94a3b8' }}>· ผู้ตรวจ</span>
                                                        </div>
                                                        <div style={{ fontSize: '0.8125rem', color: '#1e293b', lineHeight: 1.6 }}>
                                                            ไม่เห็นครับ แอปในมือถือคุณจะใช้รหัสคำนวณคำตอบสำหรับโจทย์ที่เครื่องผมสุ่มส่งไป แล้วส่งกลับมาเฉพาะคำตอบให้ผมตรวจ
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {!clubRound1 ? (
                                                <button
                                                    type="button"
                                                    onClick={() => setClubRound1(true)}
                                                    style={{
                                                        background: 'linear-gradient(135deg, #27272a, #09090b)',
                                                        color: '#ffffff',
                                                        border: 'none',
                                                        borderRadius: '9999px',
                                                        padding: '0.65rem 1.5rem',
                                                        fontSize: '0.8125rem',
                                                        fontWeight: 700,
                                                        cursor: 'pointer',
                                                        boxShadow: '0 6px 18px rgba(24, 24, 27, 0.18)',
                                                        animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                        animationDelay: '1.4s',
                                                    }}
                                                >
                                                    ลองตรวจรอบแรก
                                                </button>
                                            ) : (
                                                <>
                                                    <span
                                                        style={{
                                                            backgroundColor: '#f4f4f5',
                                                            color: '#18181b',
                                                            borderRadius: '9999px',
                                                            padding: '0.3rem 0.9rem',
                                                            fontSize: '0.75rem',
                                                            fontWeight: 700,
                                                        }}
                                                    >
                                                        ลองตรวจรอบแรก
                                                    </span>

                                                    {/* Architecture Diagram Card */}
                                                    <div
                                                        style={{
                                                            width: '100%',
                                                            maxWidth: '640px',
                                                            backgroundColor: '#ffffff',
                                                            border: '1px solid #e4e4e7',
                                                            borderRadius: '1rem',
                                                            padding: '1.25rem 1.5rem',
                                                            boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)',
                                                        }}
                                                    >
                                                        <h3
                                                            style={{
                                                                margin: '0 0 1.125rem',
                                                                fontSize: '0.9375rem',
                                                                fontWeight: 700,
                                                                color: '#0f172a',
                                                                textAlign: 'center',
                                                            }}
                                                        >
                                                            มือถือของ Mina กับเครื่องของ Victor ส่งอะไรหากัน?
                                                        </h3>

                                                        <div
                                                            style={{
                                                                display: 'grid',
                                                                gridTemplateColumns: '1fr 1.35fr 1fr',
                                                                alignItems: 'center',
                                                                gap: '1rem',
                                                            }}
                                                        >
                                                            {/* Left: Mina's Phone */}
                                                            <div
                                                                style={{
                                                                    backgroundColor: '#f4f4f5',
                                                                    borderRadius: '0.875rem',
                                                                    padding: '0.875rem 0.75rem',
                                                                    display: 'flex',
                                                                    flexDirection: 'column',
                                                                    alignItems: 'center',
                                                                    gap: '0.35rem',
                                                                    textAlign: 'center',
                                                                }}
                                                            >
                                                                <Smartphone style={{ width: '1.125rem', height: '1.125rem', color: '#18181b' }} />
                                                                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1e293b' }}>
                                                                    มือถือ Mina
                                                                </div>
                                                                <div
                                                                    style={{
                                                                        fontSize: '0.6875rem',
                                                                        color: '#18181b',
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center',
                                                                        gap: '0.2rem',
                                                                    }}
                                                                >
                                                                    <KeyRound style={{ width: '0.7rem', height: '0.7rem' }} />
                                                                    รหัสลับ
                                                                </div>
                                                                <div
                                                                    style={{
                                                                        marginTop: '0.25rem',
                                                                        width: '100%',
                                                                        backgroundColor: '#ffffff',
                                                                        border: '1px dashed #a1a1aa',
                                                                        borderRadius: '0.5rem',
                                                                        padding: '0.3rem 0.5rem',
                                                                        fontSize: '0.6875rem',
                                                                        fontWeight: 600,
                                                                        color: '#27272a',
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'center',
                                                                        gap: '0.25rem',
                                                                    }}
                                                                >
                                                                    <Lock style={{ width: '0.7rem', height: '0.7rem' }} />
                                                                    อยู่ในเครื่อง
                                                                </div>
                                                            </div>

                                                            {/* Center: 3 Exchange Arrows */}
                                                            <div
                                                                style={{
                                                                    display: 'flex',
                                                                    flexDirection: 'column',
                                                                    gap: '0.75rem',
                                                                    fontSize: '0.6875rem',
                                                                    color: '#475569',
                                                                    textAlign: 'center',
                                                                }}
                                                            >
                                                                <div>
                                                                    <div style={{ marginBottom: '0.15rem' }}>1. ส่งค่าตั้งต้นก่อนเห็นโจทย์</div>
                                                                    <div style={{ color: '#3f3f46', fontWeight: 700, letterSpacing: '0.05em' }}>
                                                                        ──────────────→
                                                                    </div>
                                                                </div>
                                                                <div>
                                                                    <div style={{ marginBottom: '0.15rem' }}>2. ส่งโจทย์ที่สุ่มขึ้นมา</div>
                                                                    <div style={{ color: '#3f3f46', fontWeight: 700, letterSpacing: '0.05em' }}>
                                                                        ←──────────────
                                                                    </div>
                                                                </div>
                                                                <div>
                                                                    <div style={{ marginBottom: '0.15rem' }}>3. ส่งคำตอบที่คำนวณจากรหัส</div>
                                                                    <div style={{ color: '#3f3f46', fontWeight: 700, letterSpacing: '0.05em' }}>
                                                                        ──────────────→
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* Right: Victor's Machine */}
                                                            <div
                                                                style={{
                                                                    backgroundColor: '#f4f4f5',
                                                                    borderRadius: '0.875rem',
                                                                    padding: '1.25rem 0.75rem',
                                                                    display: 'flex',
                                                                    flexDirection: 'column',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center',
                                                                    gap: '0.35rem',
                                                                    textAlign: 'center',
                                                                }}
                                                            >
                                                                <ShieldCheck style={{ width: '1.125rem', height: '1.125rem', color: '#18181b' }} />
                                                                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1e293b' }}>
                                                                    เครื่อง Victor
                                                                </div>
                                                                <div style={{ fontSize: '0.6875rem', color: '#64748b' }}>
                                                                    ตรวจคำตอบ
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <p
                                                        style={{
                                                            margin: 0,
                                                            fontSize: '0.75rem',
                                                            color: '#475569',
                                                            textAlign: 'center',
                                                        }}
                                                    >
                                                        ค่าที่ Mina ส่งไปก่อนคือค่าที่ล็อกคำตอบไว้ — พอเห็นโจทย์แล้วเปลี่ยนใจภายหลังไม่ได้
                                                    </p>

                                                    {/* Dialogue after Round 1 */}
                                                    <div
                                                        style={{
                                                            width: '100%',
                                                            display: 'flex',
                                                            flexDirection: 'column',
                                                            gap: '1rem',
                                                        }}
                                                    >
                                                        {/* Msg 7: Victor (Left) */}
                                                        <div
                                                            style={{
                                                                display: 'flex',
                                                                alignItems: 'flex-start',
                                                                justifyContent: 'flex-start',
                                                                gap: '0.75rem',
                                                                animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                                animationDelay: '0.45s',
                                                            }}
                                                        >
                                                            <div
                                                                style={{
                                                                    width: '2rem',
                                                                    height: '2rem',
                                                                    borderRadius: '9999px',
                                                                    backgroundColor: '#52525b',
                                                                    color: '#ffffff',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center',
                                                                    flexShrink: 0,
                                                                }}
                                                            >
                                                                <ShieldCheck style={{ width: '1rem', height: '1rem' }} />
                                                            </div>
                                                            <div
                                                                style={{
                                                                    backgroundColor: '#ffffff',
                                                                    border: '1px solid #e2e8f0',
                                                                    borderRadius: '1rem',
                                                                    padding: '0.75rem 1rem',
                                                                    maxWidth: '540px',
                                                                }}
                                                            >
                                                                <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                                    <span style={{ fontWeight: 700, color: '#18181b' }}>Victor</span>{' '}
                                                                    <span style={{ color: '#94a3b8' }}>· ผู้ตรวจ</span>
                                                                </div>
                                                                <div style={{ fontSize: '0.8125rem', color: '#1e293b', lineHeight: 1.55 }}>
                                                                    รอบนี้ผ่านครับ ผมตรวจคำตอบด้วยค่าที่คำนวณจากรหัสตอนสมัคร ค่านั้นย้อนกลับไปหารหัสไม่ได้
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Msg 8: Mina (Right) */}
                                                        <div
                                                            style={{
                                                                display: 'flex',
                                                                alignItems: 'flex-start',
                                                                justifyContent: 'flex-end',
                                                                gap: '0.75rem',
                                                                animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                                animationDelay: '0.9s',
                                                            }}
                                                        >
                                                            <div
                                                                style={{
                                                                    backgroundColor: '#f4f4f5',
                                                                    borderRadius: '1rem',
                                                                    padding: '0.75rem 1rem',
                                                                    maxWidth: '480px',
                                                                }}
                                                            >
                                                                <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                                    <span style={{ fontWeight: 700, color: '#18181b' }}>Mina</span>{' '}
                                                                    <span style={{ color: '#94a3b8' }}>· ผู้พิสูจน์</span>
                                                                </div>
                                                                <div style={{ fontSize: '0.8125rem', color: '#1e293b' }}>
                                                                    แล้วถ้ามีคนเดาโจทย์ถูกบ้างล่ะคะ? คุณจะรู้ได้ยังไงว่าเขารู้รหัสจริง?
                                                                </div>
                                                            </div>
                                                            <div
                                                                style={{
                                                                    width: '2rem',
                                                                    height: '2rem',
                                                                    borderRadius: '9999px',
                                                                    backgroundColor: '#18181b',
                                                                    color: '#ffffff',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center',
                                                                    flexShrink: 0,
                                                                }}
                                                            >
                                                                <User style={{ width: '1rem', height: '1rem' }} />
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {!clubWrongPass ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => setClubWrongPass(true)}
                                                            style={{
                                                                background: 'linear-gradient(135deg, #27272a, #09090b)',
                                                                color: '#ffffff',
                                                                border: 'none',
                                                                borderRadius: '9999px',
                                                                padding: '0.65rem 1.5rem',
                                                                fontSize: '0.8125rem',
                                                                fontWeight: 700,
                                                                cursor: 'pointer',
                                                                boxShadow: '0 6px 18px rgba(24, 24, 27, 0.18)',
                                                                animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                                animationDelay: '1.25s',
                                                            }}
                                                        >
                                                            ลองใช้รหัสผิดดู
                                                        </button>
                                                    ) : (
                                                        <>
                                                            <span
                                                                style={{
                                                                    backgroundColor: '#f4f4f5',
                                                                    color: '#18181b',
                                                                    borderRadius: '9999px',
                                                                    padding: '0.3rem 0.9rem',
                                                                    fontSize: '0.75rem',
                                                                    fontWeight: 700,
                                                                }}
                                                            >
                                                                ถ้าใช้รหัสผิดล่ะ?
                                                            </span>

                                                            <p
                                                                style={{
                                                                    margin: 0,
                                                                    fontSize: '0.8125rem',
                                                                    color: '#475569',
                                                                    textAlign: 'center',
                                                                }}
                                                            >
                                                                สมมติมีคนแอบอ้างใช้{' '}
                                                                <span style={{ color: '#18181b', fontWeight: 700 }}>
                                                                    รหัสผิด
                                                                </span>{' '}
                                                                ลองดูว่าเกิดอะไรขึ้นเมื่อ Victor ตรวจหลายรอบ
                                                            </p>

                                                            {/* 3-Round Verification Card */}
                                                            <div
                                                                style={{
                                                                    width: '100%',
                                                                    backgroundColor: '#ffffff',
                                                                    border: '1px solid #e4e4e7',
                                                                    borderRadius: '1rem',
                                                                    overflow: 'hidden',
                                                                }}
                                                            >
                                                                {[
                                                                    { label: 'รอบแรก · โจทย์ที่ยังไม่ต้องใช้รหัส', result: 'ผ่าน' },
                                                                    { label: 'รอบสอง · โจทย์ที่ต้องใช้รหัสจริง', result: 'ไม่ผ่าน' },
                                                                    { label: 'รอบสาม · โจทย์ใช้รหัสอีกครั้ง', result: 'ไม่ผ่าน' },
                                                                ].map((row, idx) => (
                                                                    <div
                                                                        key={idx}
                                                                        style={{
                                                                            display: 'flex',
                                                                            alignItems: 'center',
                                                                            justifyContent: 'space-between',
                                                                            padding: '0.875rem 1.25rem',
                                                                            borderBottom: idx < 2 ? '1px solid #f1f5f9' : 'none',
                                                                            fontSize: '0.8125rem',
                                                                        }}
                                                                    >
                                                                        <span style={{ color: '#475569' }}>{row.label}</span>
                                                                        <span style={{ fontWeight: 700, color: '#0f172a' }}>
                                                                            {row.result}
                                                                        </span>
                                                                    </div>
                                                                ))}
                                                            </div>

                                                            <p
                                                                style={{
                                                                    margin: 0,
                                                                    fontSize: '0.75rem',
                                                                    color: '#64748b',
                                                                    textAlign: 'center',
                                                                }}
                                                            >
                                                                ตัวอย่างนี้กำหนดโจทย์ไว้ตายตัวเพื่อให้เห็นภาพ — ของจริงเครื่องผู้ตรวจจะสุ่มโจทย์ใหม่ทุกครั้ง
                                                            </p>

                                                            {/* Msg 9: Victor (Left) */}
                                                            <div
                                                                style={{
                                                                    width: '100%',
                                                                    display: 'flex',
                                                                    alignItems: 'flex-start',
                                                                    justifyContent: 'flex-start',
                                                                    gap: '0.75rem',
                                                                    animation: 'lab0ChatPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
                                                                    animationDelay: '0.55s',
                                                                }}
                                                            >
                                                                <div
                                                                    style={{
                                                                        width: '2rem',
                                                                        height: '2rem',
                                                                        borderRadius: '9999px',
                                                                        backgroundColor: '#52525b',
                                                                        color: '#ffffff',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'center',
                                                                        flexShrink: 0,
                                                                    }}
                                                                >
                                                                    <ShieldCheck style={{ width: '1rem', height: '1rem' }} />
                                                                </div>
                                                                <div
                                                                    style={{
                                                                        backgroundColor: '#ffffff',
                                                                        border: '1px solid #e2e8f0',
                                                                        borderRadius: '1rem',
                                                                        padding: '0.75rem 1rem',
                                                                        maxWidth: '580px',
                                                                    }}
                                                                >
                                                                    <div style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                                                                        <span style={{ fontWeight: 700, color: '#18181b' }}>Victor</span>{' '}
                                                                        <span style={{ color: '#94a3b8' }}>· ผู้ตรวจ</span>
                                                                    </div>
                                                                    <div style={{ fontSize: '0.8125rem', color: '#1e293b', lineHeight: 1.6 }}>
                                                                        รอบแรกผ่านได้เพราะโจทย์ข้อนั้นยังไม่ต้องใช้รหัส — แต่ถ้าให้เดาโจทย์แบบสุ่มจริง คนที่แอบอ้างมีโอกาสผ่านแค่ 1 ใน 2 ครับ ผมจึงให้เครื่องตรวจหลายรอบ ยิ่งตรวจมาก โอกาสที่จะผ่านติดกันก็ยิ่งน้อยลง
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            <p
                                                                style={{
                                                                    margin: '0.25rem 0 0',
                                                                    fontSize: '0.75rem',
                                                                    color: '#64748b',
                                                                    textAlign: 'center',
                                                                }}
                                                            >
                                                                หลังจากนั้น แอปของ Mina ตอบโจทย์ที่เหลือจนครบ เครื่องของ Victor จึงขึ้นว่ายืนยันสมาชิกสำเร็จ
                                                            </p>
                                                        </>
                                                    )}
                                                </>
                                            )}
                                        </>
                                    )}
                                </div>
                            </section>

                            {/* Post-Club Reflection Card */}
                            {clubWrongPass && (
                                <section
                                    style={{
                                        backgroundColor: '#ffffff',
                                        border: '1px solid #e4e4e7',
                                        borderRadius: '1.25rem',
                                        padding: '1.75rem 2rem',
                                        boxShadow: '0 4px 24px rgba(15, 23, 42, 0.05)',
                                        marginTop: '1.25rem',
                                    }}
                                >
                                    <span
                                        style={{
                                            display: 'inline-block',
                                            backgroundColor: '#f4f4f5',
                                            color: '#18181b',
                                            borderRadius: '9999px',
                                            padding: '0.25rem 0.75rem',
                                            fontSize: '0.6875rem',
                                            fontWeight: 600,
                                            marginBottom: '0.75rem',
                                        }}
                                    >
                                        หลังลองตัวอย่างแล้ว
                                    </span>

                                    <h3
                                        style={{
                                            margin: '0 0 0.625rem',
                                            fontSize: '1.375rem',
                                            fontWeight: 700,
                                            color: '#18181b',
                                            lineHeight: 1.35,
                                        }}
                                    >
                                        ทำไม Victor ถึงเชื่อ ทั้งที่ไม่เห็นรหัสลับ?
                                    </h3>

                                    <p
                                        style={{
                                            margin: 0,
                                            fontSize: '0.875rem',
                                            color: '#334155',
                                            lineHeight: 1.7,
                                        }}
                                    >
                                        Victor ตรวจคำตอบได้ด้วยค่าที่คำนวณจากรหัสตอนสมัคร ค่านั้นใช้ตรวจสอบได้แต่ย้อนกลับไปหารหัส
                                        ไม่ได้ เขาจึงไม่ต้องขอรหัสจาก Mina
                                    </p>

                                    <div style={{ borderTop: '1px solid #f1f5f9', margin: '1.125rem 0' }} />

                                    <div style={{ marginBottom: '1.25rem' }}>
                                        <div
                                            style={{
                                                fontSize: '0.9375rem',
                                                fontWeight: 700,
                                                color: '#18181b',
                                                marginBottom: '0.25rem',
                                            }}
                                        >
                                            แล้วถ้ามีคนเดาโจทย์ถูกล่ะ?
                                        </div>
                                        <p
                                            style={{
                                                margin: 0,
                                                fontSize: '0.8125rem',
                                                color: '#475569',
                                                lineHeight: 1.65,
                                            }}
                                        >
                                            Mina ต้องส่งค่าตั้งต้นก่อนเห็นโจทย์ และเปลี่ยนภายหลังไม่ได้ เพราะค่าจะไม่ตรงกับโจทย์ที่ได้รับ ถ้าเดาโจทย์ถูกก็ผ่านได้
                                            แค่รอบนั้น — พอตรวจหลายรอบ โอกาสที่จะผ่านติดกันก็น้อยลงมาก
                                        </p>
                                    </div>

                                    <div
                                        style={{
                                            fontSize: '0.8125rem',
                                            fontWeight: 700,
                                            color: '#0f172a',
                                            marginBottom: '0.625rem',
                                        }}
                                    >
                                        ถ้าโจทย์มีสองแบบและถูกสุ่มด้วยโอกาสเท่ากัน คนที่ตอบได้แค่แบบเดียวจะมีโอกาสผ่านติดกันเท่าไร?
                                    </div>

                                    <div
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: 'repeat(3, 1fr)',
                                            gap: '0.75rem',
                                            marginBottom: '0.75rem',
                                        }}
                                    >
                                        {[
                                            { rounds: '1 รอบ', prob: '1 ใน 2' },
                                            { rounds: '3 รอบ', prob: '1 ใน 8' },
                                            { rounds: '10 รอบ', prob: '1 ใน 1,024' },
                                        ].map((item) => (
                                            <div
                                                key={item.rounds}
                                                style={{
                                                    backgroundColor: '#f8f8fa',
                                                    borderRadius: '0.875rem',
                                                    padding: '0.875rem',
                                                    textAlign: 'center',
                                                }}
                                            >
                                                <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '0.2rem' }}>
                                                    {item.rounds}
                                                </div>
                                                <div style={{ fontSize: '0.9375rem', fontWeight: 700, color: '#27272a' }}>
                                                    {item.prob}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <p
                                        style={{
                                            margin: 0,
                                            fontSize: '0.75rem',
                                            color: '#64748b',
                                            textAlign: 'center',
                                        }}
                                    >
                                        ตัวอย่างนี้ใช้ตัวเลขน้อย ๆ เพื่อเห็นภาพ ไม่ใช่ระดับความปลอดภัยของระบบจริง
                                    </p>

                                    <div
                                        style={{
                                            marginTop: '1.25rem',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: '0.625rem',
                                        }}
                                    >
                                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                            ถ้า Victor อยากรู้แค่ว่า Mina เป็นสมาชิก เขาจำเป็นต้องเห็นรหัสไหม?
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setDemoStep('age');
                                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                            }}
                                            style={{
                                                background: 'linear-gradient(135deg, #27272a, #09090b)',
                                                color: '#ffffff',
                                                border: 'none',
                                                borderRadius: '9999px',
                                                padding: '0.65rem 1.5rem',
                                                fontSize: '0.8125rem',
                                                fontWeight: 700,
                                                cursor: 'pointer',
                                                boxShadow: '0 6px 18px rgba(24, 24, 27, 0.18)',
                                            }}
                                        >
                                            ไปที่จุดตรวจอายุ →
                                        </button>
                                    </div>
                                </section>
                            )}

                            <p
                                style={{
                                    margin: '1.5rem 0 0',
                                    fontSize: '0.75rem',
                                    color: '#94a3b8',
                                    textAlign: 'center',
                                }}
                            >
                                Stealth Trade · ZKP Education Lab
                            </p>
                        </>
                    ) : (
                    <>
                    <section
                        style={{
                            backgroundColor: '#ffffff',
                            border: '1px solid #e4e4e7',
                            borderRadius: '1.25rem',
                            padding: '1.5rem',
                            boxShadow: '0 4px 24px rgba(15, 23, 42, 0.05)',
                        }}
                    >
                        {/* Card Header */}
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                justifyContent: 'space-between',
                                gap: '1rem',
                                marginBottom: '1rem',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                                <span
                                    style={{
                                        width: '1.75rem',
                                        height: '1.75rem',
                                        borderRadius: '0.5rem',
                                        background: 'linear-gradient(135deg, #27272a, #09090b)',
                                        color: '#ffffff',
                                        fontSize: '0.75rem',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        flexShrink: 0,
                                    }}
                                >
                                    1
                                </span>
                                <div>
                                    <h2
                                        style={{
                                            margin: 0,
                                            fontSize: '1.0625rem',
                                            fontWeight: 700,
                                            color: '#18181b',
                                        }}
                                    >
                                        ZKP คืออะไร — เกมตามหาในฝูงชน
                                    </h2>
                                    <p
                                        style={{
                                            margin: '0.15rem 0 0',
                                            fontSize: '0.75rem',
                                            color: '#64748b',
                                        }}
                                    >
                                        ลองเจาะรูอย่างน้อยหนึ่งข้อเพื่อไปหน้าคลับ ข้ออื่นเล่นเพิ่มได้
                                    </p>
                                </div>
                            </div>

                            <span
                                style={{
                                    fontSize: '0.6875rem',
                                    fontWeight: 600,
                                    padding: '0.25rem 0.75rem',
                                    borderRadius: '9999px',
                                    backgroundColor: isStation1Done ? '#ecfdf5' : '#f4f4f5',
                                    color: isStation1Done ? '#16a34a' : '#18181b',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                {isStation1Done ? '✓ ทดลองแล้ว' : 'ยังไม่ทดลอง'}
                            </span>
                        </div>

                        {/* Story Card inside Station 1 */}
                        <div
                            className="lab0-demo-story"
                            style={{
                                background: 'linear-gradient(135deg, #ffffff 0%, #f4f4f5 100%)',
                                border: '1px solid #e4e4e7',
                                borderRadius: '1rem',
                                padding: '1rem 1.25rem',
                                marginBottom: '1.25rem',
                                display: 'flex',
                                alignItems: 'flex-start',
                                justifyContent: 'space-between',
                                gap: '1rem',
                                flexWrap: 'wrap',
                                boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)',
                            }}
                        >
                            <style>{`.lab0-demo-story b { color: #09090b; }`}</style>
                            <div style={{ flex: 1, minWidth: '240px' }}>
                                <div
                                    style={{
                                        fontSize: '0.875rem',
                                        fontWeight: 700,
                                        color: '#18181b',
                                        marginBottom: '0.45rem',
                                    }}
                                >
                                    {currentQ.storyTitle}
                                </div>
                                <p
                                    style={{
                                        margin: '0 0 0.5rem',
                                        fontSize: '0.8125rem',
                                        color: '#475569',
                                        lineHeight: 1.65,
                                    }}
                                    dangerouslySetInnerHTML={{ __html: currentQ.storyP1 }}
                                />
                                <p
                                    style={{
                                        margin: 0,
                                        fontSize: '0.8125rem',
                                        color: '#475569',
                                        lineHeight: 1.65,
                                    }}
                                    dangerouslySetInnerHTML={{ __html: currentQ.storyP2 }}
                                />
                            </div>

                            {/* Target Thumbnail Card */}
                            <figure
                                style={{
                                    width: '96px',
                                    margin: 0,
                                    padding: '0.375rem',
                                    backgroundColor: '#ffffff',
                                    border: '1px solid #e4e4e7',
                                    borderRadius: '0.75rem',
                                    textAlign: 'center',
                                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
                                    flexShrink: 0,
                                }}
                            >
                                <img
                                    key={currentQ.targetImage}
                                    src={currentQ.targetImage}
                                    alt={`ภาพตัวอย่าง${currentQ.name}`}
                                    style={{
                                        display: 'block',
                                        width: '100%',
                                        height: '72px',
                                        objectFit: 'cover',
                                        borderRadius: '0.5rem',
                                    }}
                                />
                                <figcaption
                                    style={{
                                        marginTop: '0.35rem',
                                        fontSize: '0.625rem',
                                        color: '#94a3b8',
                                        lineHeight: 1.35,
                                    }}
                                >
                                    ต้องหาคนนี้
                                    <span
                                        style={{
                                            display: 'block',
                                            fontWeight: 700,
                                            color: '#18181b',
                                            fontSize: '0.6875rem',
                                        }}
                                    >
                                        {currentQ.name}
                                    </span>
                                </figcaption>
                            </figure>
                        </div>

                        {/* Crowd Photo Container */}
                        <div
                            className="lab0-photo"
                            style={{
                                position: 'relative',
                                borderRadius: '1rem',
                                overflow: 'hidden',
                                border: '1px solid #e2e8f0',
                                maxWidth: '720px',
                                margin: '0 auto 1rem',
                            }}
                        >
                            <img
                                key={currentQ.mainImage}
                                src={currentQ.mainImage}
                                alt={`ภาพฝูงชนสำหรับ${currentQ.title}`}
                                onLoad={(e) => {
                                    if (e.target.naturalWidth) {
                                        setImgRatio(e.target.naturalHeight / e.target.naturalWidth);
                                    }
                                }}
                                style={{ display: 'block', width: '100%', height: 'auto', userSelect: 'none' }}
                            />

                            {demoMode === 'shown' && (
                                <span
                                    className="lab0-photo-marker"
                                    style={{
                                        left: `${currentQ.x}%`,
                                        top: `${currentQ.y}%`,
                                        width: `${currentQ.spanX}%`,
                                        height: `${currentQ.spanY}%`,
                                    }}
                                />
                            )}

                            {demoMode === 'masked' && (
                                <div
                                    className="lab0-cover"
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: showZkpWay ? 'center' : 'space-between',
                                        padding: showZkpWay ? '2rem 1.5rem' : '1rem 1rem 1.75rem',
                                        backgroundColor: '#0b0a10',
                                    }}
                                >
                                    {showZkpWay ? (
                                        <div
                                            style={{
                                                display: 'flex',
                                                flexDirection: 'column',
                                                alignItems: 'center',
                                                textAlign: 'center',
                                                maxWidth: '460px',
                                                gap: '0.875rem',
                                            }}
                                        >
                                            <div
                                                style={{
                                                    width: '3rem',
                                                    height: '3rem',
                                                    borderRadius: '9999px',
                                                    backgroundColor: 'rgba(255, 255, 255, 0.08)',
                                                    border: '1px solid rgba(255, 255, 255, 0.14)',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    fontSize: '1.25rem',
                                                }}
                                            >
                                                🔒
                                            </div>

                                            <h3
                                                style={{
                                                    margin: 0,
                                                    fontSize: '1.125rem',
                                                    fontWeight: 700,
                                                    color: '#ffffff',
                                                }}
                                            >
                                                ภาพจำลอง: ผู้ตรวจเห็นอะไรเมื่อใช้ ZKP
                                            </h3>

                                            <p
                                                style={{
                                                    margin: 0,
                                                    fontSize: '0.8125rem',
                                                    color: '#cbd5e1',
                                                    lineHeight: 1.65,
                                                }}
                                            >
                                                คุณไม่เห็นคนที่ตามหา ไม่เห็นตำแหน่ง และไม่เห็นภาพต้นฉบับ — เพื่อนเห็นแค่ &ldquo;หลักฐาน&rdquo; ว่าคุณรู้ตำแหน่ง
                                            </p>

                                            <span
                                                style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '0.375rem',
                                                    backgroundColor: 'rgba(16, 185, 129, 0.14)',
                                                    border: '1px solid rgba(52, 211, 153, 0.35)',
                                                    color: '#6ee7b7',
                                                    borderRadius: '9999px',
                                                    padding: '0.375rem 0.95rem',
                                                    fontSize: '0.75rem',
                                                    fontWeight: 600,
                                                }}
                                            >
                                                🔒 ไม่เปิดเผยข้อมูลต้นฉบับ
                                            </span>

                                            <p
                                                style={{
                                                    margin: '0.25rem 0 0',
                                                    fontSize: '0.75rem',
                                                    color: '#94a3b8',
                                                }}
                                            >
                                                แต่ ZKP ไม่ใช่แค่ซ่อนภาพ — ต้องมีหลักฐานที่เพื่อนตรวจสอบได้ (อ่านต่อด้านล่าง)
                                            </p>
                                        </div>
                                    ) : (
                                        <>
                                            {/* Top Warning Card: ยังไม่ใช่ ZKP */}
                                            <div
                                                style={{
                                                    width: '100%',
                                                    maxWidth: '520px',
                                                    backgroundColor: '#f5edd6',
                                                    border: '1px solid #e6d7ad',
                                                    borderRadius: '0.875rem',
                                                    padding: '0.75rem 1.125rem',
                                                    textAlign: 'center',
                                                    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.25)',
                                                    zIndex: 2,
                                                }}
                                            >
                                                <div
                                                    style={{
                                                        fontSize: '0.8125rem',
                                                        fontWeight: 700,
                                                        color: '#92400e',
                                                        marginBottom: '0.25rem',
                                                    }}
                                                >
                                                    ⚠️ ยังไม่ใช่ ZKP
                                                </div>
                                                <p
                                                    style={{
                                                        margin: 0,
                                                        fontSize: '0.72rem',
                                                        color: '#78350f',
                                                        lineHeight: 1.55,
                                                    }}
                                                >
                                                    แม้การยืนยันหลักฐานด้วยวิธีนี้จะช่วยเพิ่มความปลอดภัยได้ระดับหนึ่ง แต่การที่ยังเห็นข้อมูล
                                                    ต้นฉบับและฉากหลังบางส่วน ยังถือว่ามีช่องโหว่ครับ เพราะยังเสี่ยงต่อการถูกนำรูปคนอื่นมา
                                                    สวมรอย (Spoofing) และการเปิดเผยภาพบางส่วนให้ทายก็นับเป็นข้อมูลรั่วไหล
                                                    (Information Leakage) ซึ่งขัดกับหลักการของ ZKP ที่ต้องไม่เปิดเผยข้อมูลเลย
                                                </p>
                                            </div>

                                            <div
                                                className="lab0-torn"
                                                style={{
                                                    '--patch': `${currentQ.patch}%`,
                                                    aspectRatio: `${(1 / aspect).toFixed(4)}`,
                                                }}
                                            >
                                                <img
                                                    src={currentQ.mainImage}
                                                    alt={`${currentQ.name} ที่มองเห็นผ่านรูบนกระดาษ`}
                                                    style={{
                                                        position: 'absolute',
                                                        maxWidth: 'none',
                                                        userSelect: 'none',
                                                        width: `${zoom * 100}%`,
                                                        left: `calc(50% - ${(currentQ.x * zoom).toFixed(2)}%)`,
                                                        top: `calc(50% - ${((currentQ.y * zoom * imgRatio) / aspect).toFixed(2)}%)`,
                                                    }}
                                                />
                                                <span className="lab0-torn-ring" />
                                            </div>

                                            <p className="lab0-cover-note">กระดาษปิดทับทั้งภาพ · เห็นได้แค่ตรงรูเท่านั้น</p>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Show ZKP Method Button when masked */}
                        {demoMode === 'masked' && (
                            <div
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: '0.625rem',
                                    marginBottom: '0.875rem',
                                }}
                            >
                                <button
                                    type="button"
                                    onClick={() => setShowZkpWay((v) => !v)}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.45rem',
                                        background: 'linear-gradient(135deg, #3f3f46 0%, #09090b 100%)',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: '9999px',
                                        padding: '0.6rem 1.5rem',
                                        fontSize: '0.8125rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        boxShadow: '0 6px 18px rgba(24, 24, 27, 0.18)',
                                        transition: 'transform 0.15s ease',
                                    }}
                                >
                                    <Lock style={{ width: '0.9rem', height: '0.9rem' }} />
                                    {showZkpWay ? 'กลับไปดูแบบกระดาษเจาะรู' : 'แสดงวิธีแบบ ZKP'}
                                </button>
                            </div>
                        )}

                        {/* Centered Question Pagination Bar */}
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.45rem',
                                marginBottom: '0.75rem',
                                flexWrap: 'wrap',
                            }}
                        >
                            <button
                                type="button"
                                onClick={() => handleSelectQuestion(currentQIndex - 1)}
                                disabled={currentQIndex === 0}
                                style={{
                                    width: '1.875rem',
                                    height: '1.875rem',
                                    borderRadius: '0.5rem',
                                    border: '1px solid #e2e8f0',
                                    backgroundColor: '#ffffff',
                                    color: currentQIndex === 0 ? '#cbd5e1' : '#475569',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: currentQIndex === 0 ? 'not-allowed' : 'pointer',
                                }}
                            >
                                ←
                            </button>

                            <span
                                style={{
                                    fontSize: '0.6875rem',
                                    fontWeight: 700,
                                    color: '#18181b',
                                    backgroundColor: '#f4f4f5',
                                    padding: '0.25rem 0.625rem',
                                    borderRadius: '9999px',
                                }}
                            >
                                {currentQIndex + 1} / {DEMO_QUESTIONS.length}
                            </span>

                            {DEMO_QUESTIONS.map((q, idx) => {
                                const isActive = idx === currentQIndex;
                                const isDone = solvedQuestions.has(idx);
                                return (
                                    <button
                                        key={q.id}
                                        type="button"
                                        onClick={() => handleSelectQuestion(idx)}
                                        style={{
                                            minWidth: '1.75rem',
                                            height: '1.75rem',
                                            padding: isDone ? '0 0.5rem' : 0,
                                            borderRadius: '9999px',
                                            border: isActive ? 'none' : '1px solid #e2e8f0',
                                            backgroundColor: isActive
                                                ? '#18181b'
                                                : isDone
                                                ? '#ecfdf5'
                                                : '#ffffff',
                                            color: isActive ? '#ffffff' : isDone ? '#16a34a' : '#64748b',
                                            fontSize: '0.75rem',
                                            fontWeight: 700,
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}
                                    >
                                        {isDone ? `✓ ${q.id}` : q.id}
                                    </button>
                                );
                            })}

                            <button
                                type="button"
                                onClick={() =>
                                    handleSelectQuestion(
                                        currentQIndex < DEMO_QUESTIONS.length - 1 ? currentQIndex + 1 : 0
                                    )
                                }
                                style={{
                                    width: '1.875rem',
                                    height: '1.875rem',
                                    borderRadius: '0.5rem',
                                    border: '1px solid #e2e8f0',
                                    backgroundColor: '#ffffff',
                                    color: '#475569',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                }}
                            >
                                {currentQIndex < DEMO_QUESTIONS.length - 1 ? (
                                    '→'
                                ) : (
                                    <RotateCcw style={{ width: '0.85rem', height: '0.85rem' }} />
                                )}
                            </button>
                        </div>

                        {/* Hint Note (idle only) */}
                        {demoMode === 'idle' && (
                            <p
                                style={{
                                    margin: '0 0 0.875rem',
                                    fontSize: '0.75rem',
                                    color: '#64748b',
                                    textAlign: 'center',
                                }}
                            >
                                {notesMap[demoMode]}
                            </p>
                        )}

                        {/* Action Buttons Row: Segmented Pill Bar */}
                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '0.625rem',
                            }}
                        >
                            <div
                                style={{
                                    width: '100%',
                                    maxWidth: '460px',
                                    backgroundColor: '#f4f4f5',
                                    border: '1px solid #e4e4e7',
                                    borderRadius: '9999px',
                                    padding: '0.3rem',
                                    display: 'grid',
                                    gridTemplateColumns: '1fr 1fr',
                                    gap: '0.25rem',
                                }}
                            >
                                <button
                                    type="button"
                                    onClick={handleShowAll}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '0.45rem',
                                        background:
                                            demoMode === 'shown'
                                                ? 'linear-gradient(135deg, #27272a, #09090b)'
                                                : 'transparent',
                                        color: demoMode === 'shown' ? '#ffffff' : '#475569',
                                        border: 'none',
                                        borderRadius: '9999px',
                                        padding: '0.55rem 1rem',
                                        fontSize: '0.8125rem',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        boxShadow:
                                            demoMode === 'shown' ? '0 4px 12px rgba(24, 24, 27, 0.18)' : 'none',
                                        transition: 'all 0.2s ease',
                                    }}
                                >
                                    <Eye style={{ width: '0.9rem', height: '0.9rem' }} />
                                    เฉลย
                                </button>

                                <button
                                    type="button"
                                    onClick={handleMask}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '0.45rem',
                                        background:
                                            demoMode === 'masked'
                                                ? 'linear-gradient(135deg, #27272a, #09090b)'
                                                : 'transparent',
                                        color: demoMode === 'masked' ? '#ffffff' : '#475569',
                                        border: 'none',
                                        borderRadius: '9999px',
                                        padding: '0.55rem 1rem',
                                        fontSize: '0.8125rem',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        boxShadow:
                                            demoMode === 'masked' ? '0 4px 12px rgba(24, 24, 27, 0.18)' : 'none',
                                        transition: 'all 0.2s ease',
                                    }}
                                >
                                    <KeyRound style={{ width: '0.9rem', height: '0.9rem', color: demoMode === 'masked' ? '#ffffff' : '#a1a1aa' }} />
                                    ใช้กระดาษเจาะรูปิดทับ
                                </button>
                            </div>

                            {demoMode !== 'idle' && (
                                <button
                                    type="button"
                                    onClick={handleResetDemo}
                                    style={{
                                        backgroundColor: '#ffffff',
                                        color: '#64748b',
                                        border: '1px solid #e2e8f0',
                                        borderRadius: '9999px',
                                        padding: '0.45rem 1rem',
                                        fontSize: '0.75rem',
                                        fontWeight: 500,
                                        cursor: 'pointer',
                                    }}
                                >
                                    ดูภาพเปล่าอีกครั้ง
                                </button>
                            )}
                        </div>

                        {/* Verdict Box */}
                        {v1aVerdict.html && (
                            <div
                                className={`lab0-verdict show ${v1aVerdict.cls}`}
                                style={{ marginTop: '1rem' }}
                                dangerouslySetInnerHTML={{ __html: v1aVerdict.html }}
                            />
                        )}
                    </section>

                    {/* Post-Demo Reflection Card: หลังลองตัวอย่างแล้ว */}
                    {isStation1Done && (
                        <section
                            style={{
                                backgroundColor: '#ffffff',
                                border: '1px solid #e4e4e7',
                                borderRadius: '1.25rem',
                                padding: '1.75rem 2rem',
                                boxShadow: '0 4px 24px rgba(15, 23, 42, 0.05)',
                                marginTop: '1.25rem',
                            }}
                        >
                            <span
                                style={{
                                    display: 'inline-block',
                                    backgroundColor: '#f4f4f5',
                                    color: '#18181b',
                                    borderRadius: '9999px',
                                    padding: '0.25rem 0.75rem',
                                    fontSize: '0.6875rem',
                                    fontWeight: 600,
                                    marginBottom: '0.75rem',
                                }}
                            >
                                หลังลองตัวอย่างแล้ว
                            </span>

                            <h3
                                style={{
                                    margin: '0 0 0.625rem',
                                    fontSize: '1.375rem',
                                    fontWeight: 700,
                                    color: '#18181b',
                                    lineHeight: 1.35,
                                }}
                            >
                                ถ้าเพื่อนยังเดาตำแหน่งได้จากฉากหลังล่ะ?
                            </h3>

                            <p
                                style={{
                                    margin: 0,
                                    fontSize: '0.875rem',
                                    color: '#334155',
                                    lineHeight: 1.7,
                                }}
                            >
                                การเจาะรูเมื่อกี้ยังไม่ใช่ ZKP เพราะยังเปิดเผยคนที่ตามหาและฉากหลัง และถ้าคนโกหกเอารูปเขามาแปะ
                                ก็หลอกได้ — ในเกมนี้คุณคือผู้พิสูจน์ เพื่อนคือผู้ตรวจ และความลับคือ &ldquo;ตำแหน่งของคนที่ตามหา&rdquo; ไม่ใช่ตัวเขา
                            </p>

                            <div
                                style={{
                                    marginTop: '1.25rem',
                                    paddingBottom: '0.5rem',
                                    borderBottom: '1px solid #f1f5f9',
                                    fontSize: '0.75rem',
                                    color: '#94a3b8',
                                }}
                            >
                                ตอบสั้น ๆ
                            </div>

                            <div
                                style={{
                                    padding: '0.875rem 0',
                                    borderBottom: '1px solid #f1f5f9',
                                }}
                            >
                                <div
                                    style={{
                                        fontSize: '0.9375rem',
                                        fontWeight: 700,
                                        color: '#18181b',
                                        marginBottom: '0.25rem',
                                    }}
                                >
                                    ZKP ในเกมนี้พิสูจน์อะไร?
                                </div>
                                <div
                                    style={{
                                        fontSize: '0.8125rem',
                                        color: '#475569',
                                        lineHeight: 1.6,
                                    }}
                                >
                                    พิสูจน์ว่าคุณรู้ตำแหน่งของคนที่ตามหา โดยไม่บอกว่าอยู่ตรงไหน
                                </div>
                            </div>

                            <div style={{ padding: '0.875rem 0' }}>
                                <div
                                    style={{
                                        fontSize: '0.9375rem',
                                        fontWeight: 700,
                                        color: '#18181b',
                                        marginBottom: '0.25rem',
                                    }}
                                >
                                    ถ้าขอให้ชี้ตำแหน่งไม่ได้ ผู้ตรวจจะเชื่อได้อย่างไร?
                                </div>
                                <div
                                    style={{
                                        fontSize: '0.8125rem',
                                        color: '#475569',
                                        lineHeight: 1.65,
                                    }}
                                >
                                    ผู้ตรวจเช็กคำตอบได้จากกติกาที่ผูกกับความลับของคุณ ลองเอาโจทย์นี้ไปใช้หน้าคลับ คุณจะทำให้คนเฝ้าประตูเชื่อว่ารู้รหัสลับได้อย่างไร โดยเก็บรหัสไว้กับตัว?
                                </div>
                            </div>

                            <div
                                style={{
                                    marginTop: '1.25rem',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: '0.625rem',
                                }}
                            >
                                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                    คราวนี้สิ่งที่ต้องเก็บเป็นความลับคือรหัสลับของคุณ
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDemoStep('club');
                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.45rem',
                                        background: 'linear-gradient(135deg, #27272a, #09090b)',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: '9999px',
                                        padding: '0.65rem 1.5rem',
                                        fontSize: '0.8125rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        boxShadow: '0 6px 18px rgba(24, 24, 27, 0.18)',
                                    }}
                                >
                                    ไปหน้าคลับ →
                                </button>
                            </div>
                        </section>
                    )}
                    </>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div
            style={{
                position: 'relative',
                minHeight: '100vh',
                backgroundColor: '#fafafa',
                color: '#0f172a',
                fontFamily: "'Noto Sans Thai', -apple-system, BlinkMacSystemFont, sans-serif",
                overflowX: 'hidden',
            }}
        >
            <Head title="Lab 0 · Zero-Knowledge Proof — Stealth Trade" />

            <style>{`
                @keyframes lab0FloatDown {
                    0%, 100% { transform: translateY(0); opacity: 0.7; }
                    50% { transform: translateY(5px); opacity: 1; }
                }
                .lab0-scroll-chevron {
                    animation: lab0FloatDown 2s ease-in-out infinite;
                }
                .lab0-back-pill:hover {
                    background-color: #f8fafc !important;
                    border-color: #cbd5e1 !important;
                    color: #0f172a !important;
                }
            `}</style>

            {/* Subtle grid & radial glow backdrop */}
            <div
                aria-hidden="true"
                style={{
                    position: 'fixed',
                    inset: 0,
                    pointerEvents: 'none',
                    zIndex: 0,
                    backgroundImage: [
                        'radial-gradient(circle at 50% 40%, rgba(228, 228, 231, 0.55) 0%, rgba(244, 244, 245, 0.28) 38%, transparent 70%)',
                        'linear-gradient(to right, rgba(148, 163, 184, 0.065) 1px, transparent 1px)',
                        'linear-gradient(to bottom, rgba(148, 163, 184, 0.065) 1px, transparent 1px)',
                    ].join(', '),
                    backgroundSize: '100% 100%, 40px 40px, 40px 40px',
                }}
            />

            {/* Top Floating Navigation: Back button (left) & 4 Dots (center) */}
            <div
                style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    zIndex: 40,
                    pointerEvents: 'none',
                    padding: '1.25rem 1.5rem 1.75rem',
                    background: 'linear-gradient(to bottom, rgba(250, 250, 250, 0.94) 0%, rgba(250, 250, 250, 0.68) 60%, transparent 100%)',
                }}
            >
                <div
                    style={{
                        position: 'relative',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        minHeight: '36px',
                    }}
                >
                    {/* Left: กลับแดชบอร์ด */}
                    <Link
                        href="/stealth-dashboard"
                        className="lab0-back-pill"
                        style={{
                            position: 'absolute',
                            left: 0,
                            pointerEvents: 'auto',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            backgroundColor: 'rgba(255, 255, 255, 0.92)',
                            backdropFilter: 'blur(8px)',
                            border: '1px solid #e2e8f0',
                            borderRadius: '9999px',
                            padding: '0.45rem 0.95rem',
                            fontSize: '0.75rem',
                            fontWeight: 500,
                            color: '#475569',
                            textDecoration: 'none',
                            boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
                            transition: 'all 0.2s ease',
                        }}
                    >
                        <ArrowLeft style={{ width: '0.85rem', height: '0.85rem' }} />
                        กลับแดชบอร์ด
                    </Link>

                    {/* Center: 4 Pagination Dots */}
                    <div
                        role="tablist"
                        aria-label="ส่วนของบทเรียน Lab 0"
                        style={{
                            pointerEvents: 'auto',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            padding: '0.45rem 0.75rem',
                            borderRadius: '9999px',
                            backgroundColor: 'rgba(255, 255, 255, 0.86)',
                            backdropFilter: 'blur(8px)',
                            border: '1px solid rgba(226, 232, 240, 0.75)',
                            boxShadow: '0 1px 3px rgba(15, 23, 42, 0.03)',
                        }}
                    >
                        {Array.from({ length: TOTAL_SECTIONS }).map((_, idx) => {
                            const isActive = activeSection === idx;
                            return (
                                <button
                                    key={idx}
                                    type="button"
                                    aria-label={`ไปยังส่วนที่ ${idx + 1}`}
                                    aria-selected={isActive}
                                    onClick={() => scrollToSection(idx)}
                                    style={{
                                        width: isActive ? '1.125rem' : '0.375rem',
                                        height: '0.375rem',
                                        borderRadius: '9999px',
                                        border: 'none',
                                        padding: 0,
                                        cursor: 'pointer',
                                        backgroundColor: isActive ? '#0f172a' : '#cbd5e1',
                                        transition: 'all 0.25s ease',
                                    }}
                                />
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Page Sections */}
            <main style={{ position: 'relative', zIndex: 1 }}>
                {/* ── Section 1: Hero ── */}
                <section
                    ref={(el) => (sectionRefs.current[0] = el)}
                    style={{
                        minHeight: '100vh',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '5rem 1.5rem 3.5rem',
                        position: 'relative',
                        textAlign: 'center',
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            maxWidth: '720px',
                            marginTop: '-2rem',
                        }}
                    >
                        {/* Pill Badge */}
                        <div
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.45rem',
                                backgroundColor: 'rgba(255, 255, 255, 0.88)',
                                border: '1px solid #e2e8f0',
                                borderRadius: '9999px',
                                padding: '0.375rem 0.95rem',
                                marginBottom: '1.75rem',
                                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
                            }}
                        >
                            <Shield style={{ width: '0.85rem', height: '0.85rem', color: '#475569' }} />
                            <span
                                style={{
                                    fontFamily: "'JetBrains Mono', ui-monospace, monospace",
                                    fontSize: '0.6875rem',
                                    fontWeight: 600,
                                    letterSpacing: '0.12em',
                                    color: '#475569',
                                }}
                            >
                                LAB 0 · ZERO-KNOWLEDGE PROOF
                            </span>
                        </div>

                        {/* Gradient Hero Headline */}
                        <h1
                            style={{
                                margin: '0 0 1.25rem',
                                fontSize: 'clamp(2.25rem, 5.2vw, 3.75rem)',
                                fontWeight: 800,
                                lineHeight: 1.22,
                                letterSpacing: '-0.015em',
                                backgroundImage: 'linear-gradient(170deg, #71717a 0%, #3f3f46 35%, #18181b 70%, #09090b 100%)',
                                WebkitBackgroundClip: 'text',
                                backgroundClip: 'text',
                                color: 'transparent',
                            }}
                        >
                            พิสูจน์ว่าคุณรู้
                            <br />
                            โดยไม่ต้องเปิดเผยความลับ
                        </h1>

                        {/* Subtitle */}
                        <p
                            style={{
                                margin: 0,
                                fontSize: 'clamp(0.875rem, 1.5vw, 1rem)',
                                color: '#64748b',
                                lineHeight: 1.75,
                                maxWidth: '580px',
                                fontWeight: 400,
                            }}
                        >
                            ZKP คือเทคนิคที่ทำให้คุณ “พิสูจน์ว่าสิ่งที่คุณพูดเป็นจริง” ได้ โดยไม่ต้องส่งข้อมูลดิบให้
                            <br className="hidden sm:inline" />
                            ใครดู และไม่ต้องให้ใครมาเป็นคนกลางที่ต้องเชื่อใจ
                        </p>
                    </div>

                    {/* Bottom Scroll Indicator */}
                    <button
                        type="button"
                        onClick={() => scrollToSection(1)}
                        style={{
                            position: 'absolute',
                            bottom: '2.5rem',
                            left: '50%',
                            transform: 'translateX(-50%)',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '0.375rem',
                            color: '#94a3b8',
                            padding: '0.5rem',
                        }}
                    >
                        <span
                            style={{
                                fontSize: '0.75rem',
                                fontWeight: 500,
                                letterSpacing: '0.3em',
                                paddingLeft: '0.3em',
                            }}
                        >
                            เลื่อนลง
                        </span>
                        <ChevronDown
                            className="lab0-scroll-chevron"
                            style={{ width: '1rem', height: '1rem', color: '#94a3b8' }}
                        />
                    </button>
                </section>

                {/* ── Section 2: Zero · Knowledge · Proof ── */}
                <section
                    ref={(el) => (sectionRefs.current[1] = el)}
                    style={{
                        minHeight: '100vh',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '5.5rem 1.5rem 4rem',
                        borderBottom: '1px solid rgba(226, 232, 240, 0.7)',
                    }}
                >
                    <div
                        style={{
                            width: '100%',
                            maxWidth: '900px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            textAlign: 'center',
                        }}
                    >
                        <span
                            style={{
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                letterSpacing: '0.24em',
                                paddingLeft: '0.24em',
                                color: '#475569',
                                marginBottom: '0.625rem',
                            }}
                        >
                            ถอดความหมาย ZKP
                        </span>

                        <h2
                            style={{
                                margin: '0 0 0.75rem',
                                fontSize: 'clamp(1.875rem, 4vw, 2.75rem)',
                                fontWeight: 800,
                                lineHeight: 1.2,
                                backgroundImage: 'linear-gradient(90deg, #52525b 0%, #27272a 50%, #09090b 100%)',
                                WebkitBackgroundClip: 'text',
                                backgroundClip: 'text',
                                color: 'transparent',
                            }}
                        >
                            Zero · Knowledge · Proof
                        </h2>

                        <p
                            style={{
                                margin: '0 0 2.75rem',
                                fontSize: '0.875rem',
                                color: '#64748b',
                                lineHeight: 1.65,
                                maxWidth: '600px',
                            }}
                        >
                            ZKP ช่วยให้คนอื่นตรวจได้ว่าข้อความหนึ่งเป็นจริง โดยคุณเก็บข้อมูลลับที่ใช้พิสูจน์ไว้กับตัว
                        </p>

                        {/* 3 Concept Cards */}
                        <div
                            style={{
                                width: '100%',
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                                gap: '1.25rem',
                            }}
                        >
                            {[
                                {
                                    en: 'ZERO',
                                    title: 'เก็บรายละเอียดไว้กับตัว',
                                    desc: 'หลักฐานไม่เผยความลับเพิ่มจากสิ่งที่อนุมานได้จากข้อที่พิสูจน์และข้อมูลสาธารณะ',
                                    core: 'เช่น รู้ว่าอายุถึงเกณฑ์โดยไม่เห็นวันเกิด',
                                },
                                {
                                    en: 'KNOWLEDGE',
                                    title: 'ผู้ตรวจได้รู้อะไร',
                                    desc: 'ผู้ตรวจมั่นใจขึ้นว่าข้อความที่ตกลงกันเป็นจริง',
                                    core: 'ผลจากหลายคำถามอาจช่วยให้เดาช่วงอายุได้แคบลง',
                                },
                                {
                                    en: 'PROOF',
                                    title: 'มีวิธีตรวจหลักฐาน',
                                    desc: 'ผู้ตรวจใช้กติกาที่ตกลงกันเพื่อตรวจหลักฐาน',
                                    core: 'ระบบที่ออกแบบดีทำให้โอกาสยอมรับข้อความเท็จต่ำมาก',
                                },
                            ].map((card) => (
                                <div
                                    key={card.en}
                                    style={{
                                        backgroundColor: '#ffffff',
                                        border: '1px solid #f1f5f9',
                                        borderRadius: '1.25rem',
                                        padding: '1.75rem 1.375rem',
                                        boxShadow: '0 2px 14px rgba(15, 23, 42, 0.03)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        textAlign: 'center',
                                    }}
                                >
                                    <span
                                        style={{
                                            fontSize: '0.75rem',
                                            fontWeight: 700,
                                            letterSpacing: '0.22em',
                                            paddingLeft: '0.22em',
                                            color: '#0f172a',
                                        }}
                                    >
                                        {card.en}
                                    </span>

                                    <h3
                                        style={{
                                            margin: '0.625rem 0 0',
                                            fontSize: '1rem',
                                            fontWeight: 700,
                                            color: '#3f3f46',
                                        }}
                                    >
                                        {card.title}
                                    </h3>

                                    <p
                                        style={{
                                            margin: '0.625rem 0 0',
                                            fontSize: '0.8125rem',
                                            color: '#64748b',
                                            lineHeight: 1.65,
                                            flex: 1,
                                        }}
                                    >
                                        {card.desc}
                                    </p>

                                    <div
                                        style={{
                                            width: '100%',
                                            borderTop: '1px solid #f1f5f9',
                                            margin: '1.25rem 0 0.875rem',
                                        }}
                                    />

                                    <p
                                        style={{
                                            margin: 0,
                                            fontSize: '0.75rem',
                                            color: '#64748b',
                                            lineHeight: 1.6,
                                        }}
                                    >
                                        <span style={{ color: '#3f3f46', fontWeight: 600 }}>หัวใจของคำนี้ · </span>
                                        {card.core}
                                    </p>
                                </div>
                            ))}
                        </div>

                        <p
                            style={{
                                margin: '2.5rem 0 0',
                                fontSize: '0.75rem',
                                color: '#94a3b8',
                            }}
                        >
                            ลองคิดดูว่า หากต้องยืนยันอายุ คุณอยากให้ผู้ตรวจรู้อะไรบ้าง
                        </p>
                    </div>
                </section>

                {/* ── Section 3: ZKP Real-World Constellation ── */}
                <section
                    ref={(el) => (sectionRefs.current[2] = el)}
                    style={{
                        minHeight: '100vh',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '5.5rem 1.5rem 4rem',
                        borderBottom: '1px solid rgba(226, 232, 240, 0.7)',
                    }}
                >
                    <div
                        style={{
                            width: '100%',
                            maxWidth: '820px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            textAlign: 'center',
                        }}
                    >
                        <span
                            style={{
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                letterSpacing: '0.24em',
                                paddingLeft: '0.24em',
                                color: '#475569',
                                marginBottom: '0.625rem',
                            }}
                        >
                            ใช้จริงบนโลกแล้ว
                        </span>

                        <h2
                            style={{
                                margin: '0 0 0.875rem',
                                fontSize: 'clamp(1.875rem, 4vw, 2.75rem)',
                                fontWeight: 800,
                                lineHeight: 1.22,
                                backgroundImage: 'linear-gradient(170deg, #52525b 0%, #27272a 50%, #09090b 100%)',
                                WebkitBackgroundClip: 'text',
                                backgroundClip: 'text',
                                color: 'transparent',
                            }}
                        >
                            หนึ่งแนวคิด แตกดาว
                            <br />
                            ออกไปทั่วโลกจริง
                        </h2>

                        <p
                            style={{
                                margin: '0 0 2rem',
                                fontSize: '0.875rem',
                                color: '#64748b',
                                lineHeight: 1.7,
                                maxWidth: '580px',
                            }}
                        >
                            จากงานวิจัยปี 1985 วันนี้ zero-knowledge proof แผ่ขยายเป็นการใช้งานจริงมากมาย แตะที่
                            <br className="hidden sm:inline" />
                            ดวงดาวแต่ละดวงเพื่อดูว่าใครนำไปใช้ ทุกกรณีมีแหล่งอ้างอิงให้ตามอ่านต่อ
                        </p>

                        {/* Constellation Orbit Canvas */}
                        <div
                            style={{
                                position: 'relative',
                                width: '100%',
                                maxWidth: '540px',
                                aspectRatio: '520 / 430',
                                margin: '0 auto 1.5rem',
                            }}
                        >
                            {/* Connector Lines & Subtle Specks */}
                            <svg
                                viewBox="0 0 520 430"
                                style={{
                                    position: 'absolute',
                                    inset: 0,
                                    width: '100%',
                                    height: '100%',
                                    pointerEvents: 'none',
                                }}
                            >
                                {/* Subtle background star specks */}
                                <circle cx="96" cy="52" r="1.5" fill="#cbd5e1" />
                                <circle cx="328" cy="70" r="1.5" fill="#cbd5e1" />
                                <circle cx="430" cy="82" r="1" fill="#e2e8f0" />
                                <circle cx="46" cy="188" r="1" fill="#e2e8f0" />
                                <circle cx="476" cy="235" r="1.5" fill="#e2e8f0" />
                                <circle cx="262" cy="408" r="1.5" fill="#cbd5e1" />

                                {/* Lines from center (260, 215) to each star */}
                                {ZKP_STARS.map((star) => {
                                    const rad = (star.angleDeg * Math.PI) / 180;
                                    const x2 = 260 + 162 * Math.cos(rad);
                                    const y2 = 215 + 162 * Math.sin(rad);
                                    const isActive = star.id === activeStarId;
                                    return (
                                        <line
                                            key={star.id}
                                            x1="260"
                                            y1="215"
                                            x2={x2}
                                            y2={y2}
                                            stroke={isActive ? 'rgba(24, 24, 27, 0.45)' : 'rgba(161, 161, 170, 0.35)'}
                                            strokeWidth={isActive ? '1.5' : '1'}
                                        />
                                    );
                                })}
                            </svg>

                            {/* Center ZKP Circle */}
                            <div
                                style={{
                                    position: 'absolute',
                                    left: '50%',
                                    top: '50%',
                                    transform: 'translate(-50%, -50%)',
                                    width: 'clamp(92px, 21vw, 118px)',
                                    height: 'clamp(92px, 21vw, 118px)',
                                    borderRadius: '9999px',
                                    background: 'radial-gradient(circle at 50% 40%, #ffffff 45%, #f4f4f5 100%)',
                                    border: '1px solid #f1f5f9',
                                    boxShadow: '0 10px 35px rgba(15, 23, 42, 0.08), 0 0 0 10px rgba(228, 228, 231, 0.45)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.2rem',
                                    zIndex: 2,
                                }}
                            >
                                <span
                                    style={{
                                        fontSize: '1.125rem',
                                        fontWeight: 800,
                                        backgroundImage: 'linear-gradient(135deg, #3f3f46 0%, #09090b 100%)',
                                        WebkitBackgroundClip: 'text',
                                        backgroundClip: 'text',
                                        color: 'transparent',
                                        letterSpacing: '0.04em',
                                    }}
                                >
                                    ZKP
                                </span>
                                <span style={{ fontSize: '0.6875rem', color: '#64748b', fontWeight: 500 }}>
                                    พิสูจน์โดยไม่เปิดเผย
                                </span>
                            </div>

                            {/* 6 Star Nodes */}
                            {ZKP_STARS.map((star) => {
                                const rad = (star.angleDeg * Math.PI) / 180;
                                const cx = 260 + 162 * Math.cos(rad);
                                const cy = 215 + 162 * Math.sin(rad);
                                const leftPct = (cx / 520) * 100;
                                const topPct = (cy / 430) * 100;
                                const isActive = star.id === activeStarId;
                                const StarIcon = star.Icon;

                                return (
                                    <a
                                        key={star.id}
                                        href={star.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onMouseEnter={() => setActiveStarId(star.id)}
                                        onFocus={() => setActiveStarId(star.id)}
                                        style={{
                                            position: 'absolute',
                                            left: `${leftPct}%`,
                                            top: `${topPct}%`,
                                            transform: 'translate(-50%, -50%)',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: '0.375rem',
                                            textDecoration: 'none',
                                            zIndex: 3,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <div
                                            style={{
                                                width: '3.25rem',
                                                height: '3.25rem',
                                                borderRadius: '1rem',
                                                background: isActive
                                                    ? 'linear-gradient(145deg, #ffffff 0%, #f4f4f5 100%)'
                                                    : '#ffffff',
                                                border: isActive ? '1.5px solid #18181b' : '1px solid #e2e8f0',
                                                boxShadow: isActive
                                                    ? '0 8px 24px rgba(24, 24, 27, 0.12), 0 0 0 1px rgba(24, 24, 27, 0.08)'
                                                    : '0 2px 10px rgba(15, 23, 42, 0.04)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                color: isActive ? '#334155' : '#475569',
                                                transform: isActive ? 'scale(1.06)' : 'scale(1)',
                                                transition: 'all 0.2s ease',
                                            }}
                                        >
                                            <StarIcon style={{ width: '1.25rem', height: '1.25rem' }} />
                                        </div>
                                        <span
                                            style={{
                                                fontSize: '0.6875rem',
                                                fontWeight: isActive ? 700 : 500,
                                                color: isActive ? '#1e293b' : '#64748b',
                                                whiteSpace: 'nowrap',
                                                transition: 'color 0.2s ease',
                                            }}
                                        >
                                            {star.name}
                                        </span>
                                    </a>
                                );
                            })}
                        </div>

                        {/* Active Star Detail Card */}
                        <a
                            href={activeStar.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                                width: '100%',
                                maxWidth: '680px',
                                backgroundColor: '#f4f4f6',
                                border: '1px solid #e2e8f0',
                                borderRadius: '1.125rem',
                                padding: '1.375rem 1.5rem',
                                textDecoration: 'none',
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '1.125rem',
                                textAlign: 'left',
                                transition: 'all 0.2s ease',
                                boxShadow: '0 2px 10px rgba(15, 23, 42, 0.02)',
                            }}
                        >
                            <div
                                style={{
                                    width: '2.75rem',
                                    height: '2.75rem',
                                    borderRadius: '0.75rem',
                                    backgroundColor: '#ffffff',
                                    border: '1px solid #e2e8f0',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: '#334155',
                                    flexShrink: 0,
                                    marginTop: '0.125rem',
                                }}
                            >
                                <activeStar.Icon style={{ width: '1.25rem', height: '1.25rem' }} />
                            </div>

                            <div style={{ flex: 1, minWidth: 0 }}>
                                <div
                                    style={{
                                        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
                                        fontSize: '0.6875rem',
                                        color: '#64748b',
                                        marginBottom: '0.25rem',
                                    }}
                                >
                                    {activeStar.category}
                                </div>
                                <h3
                                    style={{
                                        margin: '0 0 0.5rem',
                                        fontSize: '1.0625rem',
                                        fontWeight: 700,
                                        color: '#0f172a',
                                        lineHeight: 1.4,
                                    }}
                                >
                                    {activeStar.title}
                                </h3>
                                <p
                                    style={{
                                        margin: '0 0 0.875rem',
                                        fontSize: '0.8125rem',
                                        color: '#64748b',
                                        lineHeight: 1.65,
                                    }}
                                >
                                    {activeStar.desc}
                                </p>
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '1rem',
                                        fontSize: '0.75rem',
                                    }}
                                >
                                    <span style={{ color: '#64748b' }}>{activeStar.since}</span>
                                    <span
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.25rem',
                                            color: '#0f172a',
                                            fontWeight: 600,
                                        }}
                                    >
                                        ที่มา · {activeStar.sourceLabel}
                                        <ArrowUpRight style={{ width: '0.8rem', height: '0.8rem' }} />
                                    </span>
                                </div>
                            </div>
                        </a>

                        <p
                            style={{
                                margin: '1.5rem 0 0',
                                fontSize: '0.6875rem',
                                color: '#94a3b8',
                            }}
                        >
                            หมายเหตุ: โลโก้และชื่อบริการเป็นของเจ้าของแต่ละราย ใช้เพื่อการอ้างอิงเชิงการศึกษาเท่านั้น คลิกที่การ์ดหรือดวงดาวเพื่อไปยังแหล่งข้อมูลต้นทาง
                        </p>
                    </div>
                </section>

                {/* ── Section 4: Ready CTA ── */}
                <section
                    ref={(el) => (sectionRefs.current[3] = el)}
                    style={{
                        minHeight: '75vh',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '5rem 1.5rem 6rem',
                        textAlign: 'center',
                    }}
                >
                    <div
                        style={{
                            width: '100%',
                            maxWidth: '640px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                        }}
                    >
                        <span
                            style={{
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                letterSpacing: '0.26em',
                                paddingLeft: '0.26em',
                                color: '#475569',
                                marginBottom: '0.625rem',
                            }}
                        >
                            พร้อมหรือยัง
                        </span>

                        <h2
                            style={{
                                margin: '0 0 0.75rem',
                                fontSize: 'clamp(1.75rem, 4vw, 2.5rem)',
                                fontWeight: 800,
                                lineHeight: 1.25,
                                backgroundImage: 'linear-gradient(90deg, #3f3f46 0%, #09090b 100%)',
                                WebkitBackgroundClip: 'text',
                                backgroundClip: 'text',
                                color: 'transparent',
                            }}
                        >
                            ลงมือพิสูจน์ด้วยตัวเอง
                        </h2>

                        <p
                            style={{
                                margin: '0 0 2rem',
                                fontSize: '0.875rem',
                                color: '#64748b',
                                lineHeight: 1.65,
                            }}
                        >
                            ต่อไปคือหน้าตัวอย่าง ที่คุณจะได้เป็นผู้พิสูจน์และผู้ตรวจด้วยตัวเอง
                        </p>

                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexWrap: 'wrap',
                                gap: '0.75rem',
                            }}
                        >
                            <button
                                type="button"
                                onClick={openDemoView}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.5rem',
                                    backgroundColor: '#09090b',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: '9999px',
                                    padding: '0.75rem 1.5rem',
                                    fontSize: '0.8125rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    boxShadow: '0 8px 20px rgba(15, 23, 42, 0.16)',
                                    transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                                }}
                            >
                                ไปหน้าตัวอย่าง
                                <ArrowRight style={{ width: '0.9rem', height: '0.9rem' }} />
                            </button>

                            <Link
                                href="/stealth-dashboard"
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    backgroundColor: '#f8fafc',
                                    color: '#334155',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '9999px',
                                    padding: '0.75rem 1.5rem',
                                    fontSize: '0.8125rem',
                                    fontWeight: 500,
                                    textDecoration: 'none',
                                    transition: 'background-color 0.15s ease',
                                }}
                            >
                                กลับแดชบอร์ด
                            </Link>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}
