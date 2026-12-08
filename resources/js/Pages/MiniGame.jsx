/**
 * =====================================================
 * มินิเกม ZKP Two-Ball Protocol
 * Lab 01: ปริศนาลูกบอล 2 สี — Stealth Trade ZKP Lab
 *
 * รองรับโหมดทดสอบ 3 แบบ:
 *  - mystery (โหมดปริศนา): สุ่มว่าเพื่อนซื่อสัตย์หรือโกง แล้วเฉลยตอนจบ
 *  - honest (เพื่อนซื่อสัตย์ · Completeness): answer = didSwap (ถูกทุกรอบ)
 *  - cheat (เพื่อนโกง · Soundness): answer = random < 0.5 (เดา 50/50)
 * รองรับปรับจำนวนรอบ 1–10 รอบ (ล็อกระหว่างเล่น)
 * =====================================================
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Head, Link } from '@inertiajs/react';
import '../../css/ball.css';

const BALL_COLORS = {
    blue: { hex: '#3b82f6', name: 'น้ำเงิน' },
    red: { hex: '#ef4444', name: 'แดง' },
    pearl: { hex: '#e2e8f0', name: 'ขาว' },
    obsidian: { hex: '#334155', name: 'ดำ' },
};

// ==========================================
// SVG ICONS (NO EMOJIS)
// ==========================================
function EyeIcon({ size = 16, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
        </svg>
    );
}

function EyeOffIcon({ size = 16, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696" />
            <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696" />
            <path d="m2 2 20 20" />
        </svg>
    );
}

function CheckIcon({ size = 16, color = 'currentColor', strokeWidth = 2.5 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
        </svg>
    );
}

function XIcon({ size = 16, color = 'currentColor', strokeWidth = 2.5 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
    );
}

function ResetIcon({ size = 15, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
        </svg>
    );
}

function UserIcon({ size = 18, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
        </svg>
    );
}

function FileTextIcon({ size = 15, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
        </svg>
    );
}

function MessageSquareIcon({ size = 15, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
    );
}

function BookIcon({ size = 15, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
        </svg>
    );
}

function TargetIcon({ size = 15, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <circle cx="12" cy="12" r="6" />
            <circle cx="12" cy="12" r="2" />
        </svg>
    );
}

function SwapIcon({ size = 15, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <polyline points="17 2 21 6 17 10" />
            <path d="M3 6h18" />
            <polyline points="7 22 3 18 7 14" />
            <path d="M21 18H3" />
        </svg>
    );
}

function InfoIcon({ size = 15, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
    );
}

function HelpCircleIcon({ size = 16, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
    );
}

function ShieldIcon({ size = 16, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            <path d="m9 12 2 2 4-4" />
        </svg>
    );
}

function AlertTriangleIcon({ size = 16, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
    );
}

function LockIcon({ size = 15, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
    );
}

function ScaleIcon({ size = 15, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
            <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
            <path d="M7 21h10" />
            <path d="M12 3v18" />
            <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
        </svg>
    );
}

function LightbulbIcon({ size = 15, color = 'currentColor', strokeWidth = 2 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
            <path d="M9 18h6" />
            <path d="M10 22h4" />
        </svg>
    );
}

// ──────────────────────────────────────────────────────
// คอมโพเนนต์ลูกบอล 3D
// ──────────────────────────────────────────────────────
function Ball({ color, hidden = false, size = 84, mobileSize }) {
    const c = BALL_COLORS[color] || BALL_COLORS.blue;
    const ballColor = hidden ? '#cbd5e1' : c.hex;
    const mSize = mobileSize ?? Math.round(size * 0.68);

    const sphere = hidden
        ? {
            background: `radial-gradient(circle at 34% 26%, #ffffff 0%, #e2e8f0 32%, #94a3b8 72%, #475569 100%)`,
            boxShadow: `inset -6px -8px 14px rgba(15,23,42,0.4), inset 5px 6px 12px rgba(255,255,255,0.6), 0 10px 20px -8px rgba(15,23,42,0.45)`,
        }
        : {
            background: `radial-gradient(circle at 34% 26%,
                #ffffff 0%,
                color-mix(in srgb, ${ballColor} 45%, #ffffff) 16%,
                ${ballColor} 58%,
                color-mix(in srgb, ${ballColor} 62%, #000000) 100%)`,
            boxShadow: `inset -6px -8px 14px color-mix(in srgb, ${ballColor} 55%, #000000),
                        inset 5px 6px 12px rgb(255 255 255 / 0.45),
                        0 10px 20px -8px color-mix(in srgb, ${ballColor} 60%, transparent)`,
        };

    return (
        <div
            className="lab1-ball-wrap"
            style={{
                '--ball-desktop': `${size}px`,
                '--ball-mobile': `${mSize}px`,
            }}
        >
            <span
                style={{
                    position: 'absolute',
                    inset: -8,
                    borderRadius: '50%',
                    background: ballColor,
                    filter: 'blur(18px)',
                    opacity: hidden ? 0.12 : 0.22,
                }}
            />
            <div
                style={{
                    ...sphere,
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    position: 'relative',
                    transition: 'all 0.45s ease',
                }}
            />
            <span className="lab1-ball-highlight" />
        </div>
    );
}

// ──────────────────────────────────────────────────────
// คอมโพเนนต์แถบความเชื่อมั่น (Confidence Engine)
// ──────────────────────────────────────────────────────
function ConfidenceCard({ passedCount, totalRounds }) {
    const pctRaw = passedCount === 0 ? 0 : (1 - Math.pow(0.5, passedCount)) * 100;
    const pctDisplay = passedCount === 0 ? '0%' : `${Number(pctRaw.toFixed(1))}%`;
    const guessChance = passedCount === 0 ? '—' : `${Number((Math.pow(0.5, passedCount) * 100).toFixed(1))}%`;

    return (
        <div className="lab1-card" style={{ padding: '1.15rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '8px' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>
                    ความมั่นใจว่าเพื่อนพูดจริง
                </span>
                <span style={{ fontSize: '0.7rem', fontFamily: 'monospace', color: '#64748b', background: '#f1f5f9', padding: '2px 8px', borderRadius: '6px' }}>
                    1 − (½)ⁿ · n = {passedCount}
                </span>
            </div>

            <div style={{ fontSize: '2.1rem', fontWeight: 800, color: '#111827', lineHeight: 1.1, marginBottom: '0.6rem' }}>
                {pctDisplay}
            </div>

            <div style={{ width: '100%', height: '6px', background: '#e2e8f0', borderRadius: '9999px', overflow: 'hidden', marginBottom: '0.9rem' }}>
                <div
                    style={{
                        width: `${pctRaw}%`,
                        height: '100%',
                        background: '#111827',
                        borderRadius: '9999px',
                        transition: 'width 0.35s ease',
                    }}
                />
            </div>

            <div className="lab1-keep-2col" style={{ gap: '8px' }}>
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '8px 10px' }}>
                    <div style={{ fontSize: '0.7rem', color: '#64748b', marginBottom: '2px' }}>ผ่านแล้ว</div>
                    <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>{passedCount}/{totalRounds} รอบ</div>
                </div>
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '8px 10px' }}>
                    <div style={{ fontSize: '0.7rem', color: '#64748b', marginBottom: '2px' }}>ถ้าเดามั่ว จะรอดถึงตรงนี้</div>
                    <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>{guessChance}</div>
                </div>
            </div>
        </div>
    );
}

// ──────────────────────────────────────────────────────
// คอมโพเนนต์ตารางบันทึกการทดสอบ
// ──────────────────────────────────────────────────────
function RoundTable({ log, totalRounds }) {
    return (
        <div className="lab1-card" style={{ padding: '1.15rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.84rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.75rem' }}>
                <FileTextIcon size={15} color="#111827" />
                <span>บันทึกการทดสอบ</span>
            </div>

            <table className="lab1-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                <thead>
                    <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#64748b', textAlign: 'left', fontSize: '0.72rem' }}>
                        <th style={{ padding: '6px 0' }}>รอบ</th>
                        <th style={{ padding: '6px 4px' }}>คุณทำ</th>
                        <th style={{ padding: '6px 4px' }}>เพื่อนตอบ</th>
                        <th style={{ padding: '6px 0', textAlign: 'right' }}>ผล</th>
                    </tr>
                </thead>
                <tbody>
                    {Array.from({ length: totalRounds }).map((_, idx) => {
                        const rNum = idx + 1;
                        const entry = log.find((e) => e.round === rNum);
                        return (
                            <tr key={rNum} style={{ borderBottom: '1px solid #f1f5f9', color: entry ? '#0f172a' : '#94a3b8' }}>
                                <td style={{ padding: '8px 0', fontWeight: 700 }}>{rNum}</td>
                                <td style={{ padding: '8px 4px', fontWeight: entry ? 600 : 400 }}>{entry ? entry.playerDidText : '—'}</td>
                                <td style={{ padding: '8px 4px' }}>{entry ? entry.friendAnsweredText : '—'}</td>
                                <td style={{ padding: '8px 0', textAlign: 'right' }}>
                                    {!entry ? (
                                        <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>รอเล่น</span>
                                    ) : entry.matched ? (
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#ecfdf5', color: '#059669', borderRadius: '9999px', padding: '2px 8px', fontSize: '0.72rem', fontWeight: 700 }}>
                                            <CheckIcon size={11} color="#059669" /> ตรงกัน
                                        </span>
                                    ) : (
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#fef2f2', color: '#dc2626', borderRadius: '9999px', padding: '2px 8px', fontSize: '0.72rem', fontWeight: 700 }}>
                                            <XIcon size={11} color="#dc2626" /> ไม่ตรง
                                        </span>
                                    )}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

// ══════════════════════════════════════════════════════
// คอมโพเนนต์หลัก: Lab 01 (Two-Ball Protocol)
// ══════════════════════════════════════════════════════
export default function MiniGame() {
    // Steps: 0 = Intro Hero, 1..8 = Guided Steps
    const [step, setStep] = useState(0);
    const [showGlossary, setShowGlossary] = useState(false);

    // Step 3: Game Mode & Round Settings
    const [selectedMode, setSelectedMode] = useState('mystery'); // 'mystery' | 'honest' | 'cheat'
    const [actualMode, setActualMode] = useState(() => (Math.random() < 0.5 ? 'honest' : 'cheat'));
    const [totalRounds, setTotalRounds] = useState(5);

    // Step 4: Arena State
    const [currentRound, setCurrentRound] = useState(1);
    const [roundPhase, setRoundPhase] = useState('choosing'); // 'choosing' | 'answered' | 'rejected'
    const [selectedAction, setSelectedAction] = useState('swap'); // 'swap' | 'keep'
    const [swapAnim, setSwapAnim] = useState(false);
    const [isAnimating, setIsAnimating] = useState(false);
    const [log, setLog] = useState([]);
    const [lastFriendGuess, setLastFriendGuess] = useState(null);

    // Step 8: 3-Question Quiz State
    const [quizIndex, setQuizIndex] = useState(0);
    const [quizAnswers, setQuizAnswers] = useState({ 0: null, 1: null, 2: null });
    const [quizCompleted, setQuizCompleted] = useState(false);
    const [progressDispatched, setProgressDispatched] = useState(false);

    const passedCount = log.filter((e) => e.matched).length;
    const isRejected = roundPhase === 'rejected';
    const isAllRoundsPassed = passedCount >= totalRounds && !isRejected;

    // Dispatch lab-progress event once upon completion (per Figma dev note)
    useEffect(() => {
        if (quizCompleted && !progressDispatched && typeof window !== 'undefined') {
            window.dispatchEvent(
                new CustomEvent('lab-progress', {
                    detail: { labId: 'lab-01-two-ball', status: 'completed' },
                })
            );
            setProgressDispatched(true);
        }
    }, [quizCompleted, progressDispatched]);

    // Determine effective friend behavior
    const resolveActualMode = useCallback((mode) => {
        if (mode === 'mystery') return Math.random() < 0.5 ? 'honest' : 'cheat';
        return mode;
    }, []);

    // Start game from Step 3
    const startGame = useCallback(() => {
        const effective = resolveActualMode(selectedMode);
        setActualMode(effective);
        setCurrentRound(1);
        setRoundPhase('choosing');
        setSelectedAction('swap');
        setSwapAnim(false);
        setIsAnimating(false);
        setLog([]);
        setLastFriendGuess(null);
        setStep(4);
    }, [selectedMode, resolveActualMode]);

    // Restart Arena with current settings
    const replayArena = useCallback(() => {
        const effective = resolveActualMode(selectedMode);
        setActualMode(effective);
        setCurrentRound(1);
        setRoundPhase('choosing');
        setSelectedAction('swap');
        setSwapAnim(false);
        setIsAnimating(false);
        setLog([]);
        setLastFriendGuess(null);
    }, [selectedMode, resolveActualMode]);

    // Reset entire Lab
    const resetAll = useCallback(() => {
        setSelectedMode('mystery');
        setActualMode(Math.random() < 0.5 ? 'honest' : 'cheat');
        setTotalRounds(5);
        setCurrentRound(1);
        setRoundPhase('choosing');
        setSelectedAction('swap');
        setSwapAnim(false);
        setIsAnimating(false);
        setLog([]);
        setLastFriendGuess(null);
        setQuizIndex(0);
        setQuizAnswers({ 0: null, 1: null, 2: null });
        setQuizCompleted(false);
        setProgressDispatched(false);
        setShowGlossary(false);
        setStep(0);
    }, []);

    // Confirm player's secret choice in Step 4
    const handleConfirmChoice = useCallback(() => {
        if (roundPhase !== 'choosing' || isAnimating) return;

        const didSwap = selectedAction === 'swap';
        // Spec: honest => answer = didSwap; cheat => answer = Math.random() < 0.5
        const friendGuessedSwap = actualMode === 'honest' ? didSwap : Math.random() < 0.5;
        const matched = friendGuessedSwap === didSwap;

        setIsAnimating(true);
        if (didSwap) {
            setSwapAnim(true);
        }

        setTimeout(() => {
            setSwapAnim(false);
            setLastFriendGuess({
                round: currentRound,
                didSwap,
                friendGuessedSwap,
                matched,
            });
            setLog((prev) => [
                ...prev,
                {
                    round: currentRound,
                    didSwap,
                    playerDidText: didSwap ? 'สลับ' : 'ไม่สลับ',
                    friendAnsweredText: friendGuessedSwap ? 'สลับ' : 'ไม่สลับ',
                    matched,
                },
            ]);
            setRoundPhase(matched ? 'answered' : 'rejected');
            setIsAnimating(false);
        }, didSwap ? 550 : 250);
    }, [roundPhase, isAnimating, selectedAction, actualMode, currentRound]);

    // Next round or go to Summary (Step 5)
    const handleAdvanceFromRound = useCallback(() => {
        if (currentRound >= totalRounds) {
            setStep(5);
            return;
        }
        setCurrentRound((r) => r + 1);
        setRoundPhase('choosing');
    }, [currentRound, totalRounds]);

    // Step titles
    const stepTitles = {
        1: 'ขั้นที่ 1 · ทำความรู้จักตัวละคร',
        2: 'ขั้นที่ 2 · กติกา 3 จังหวะต่อรอบ',
        3: 'ขั้นที่ 3 · ตั้งค่าเกมและเลือกโหมด',
        4: `ขั้นที่ 4 · ทดสอบ - รอบ ${currentRound}/${totalRounds}`,
        5: 'ขั้นที่ 5 · สรุปผลการทดสอบ',
        6: selectedMode === 'mystery' ? 'ขั้นที่ 6 · เฉลย - โหมดปริศนา' : 'ขั้นที่ 6 · เฉลยและคุณสมบัติ 3 ข้อ',
        7: 'ขั้นที่ 7 · ใช้จริงในการเทรด',
        8: quizCompleted ? 'ขั้นที่ 8 · เสร็จแล้ว!' : `ขั้นที่ 8 · ควิซ - ข้อ ${quizIndex + 1}/3`,
    };

    const mobileStepLabels = {
        1: 'ทำความรู้จักตัวละคร',
        2: 'กติกา 3 จังหวะต่อรอบ',
        3: 'ตั้งค่าเกม',
        4: `ทดสอบ · รอบ ${currentRound}/${totalRounds}`,
        5: 'สรุปผลการทดสอบ',
        6: selectedMode === 'mystery' ? 'เฉลย · โหมดปริศนา' : 'เฉลยผลลัพธ์',
        7: 'ใช้จริงในการเทรด',
        8: quizCompleted ? 'เสร็จแล้ว!' : `ควิซ · ข้อ ${quizIndex + 1}/3`,
    };

    // Confidence math helpers
    const fullConfPct = Number(((1 - Math.pow(0.5, totalRounds)) * 100).toFixed(1));
    const fullGuessDenom = Math.pow(2, totalRounds);
    const fullGuessPct = Number((100 / fullGuessDenom).toFixed(1));

    // ==========================================
    // SCREEN 0: HERO INTRO
    // ==========================================
    if (step === 0) {
        return (
            <div
                className="lab1-root"
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    padding: '2rem 1rem',
                    paddingBottom: '2rem',
                    background: 'linear-gradient(180deg, #ffffff 0%, #f1f5f9 65%, #e2e8f0 100%)',
                }}
            >
                <Head title="Lab 01 — ปริศนาลูกบอล 2 สี (Two-Ball Protocol)" />

                <div style={{ maxWidth: '1040px', width: '100%', margin: '0 auto' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                        <Link href="/dashboard" className="lab1-btn-outline" style={{ padding: '7px 16px', fontSize: '0.82rem' }}>
                            &larr; กลับหน้าหลัก
                        </Link>
                        <span style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '9999px', padding: '5px 14px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', letterSpacing: '0.06em' }}>
                            STEALTH TRADE · ZKP LAB 01
                        </span>
                    </div>

                    <div className="lab1-card lab1-hero-grid" style={{ padding: '3rem 2.5rem', borderRadius: '24px', background: 'linear-gradient(145deg, #ffffff 0%, #f1f5f9 100%)' }}>
                        <div>
                            <div style={{ display: 'inline-block', background: '#111827', color: '#ffffff', fontSize: '0.72rem', fontWeight: 700, padding: '4px 12px', borderRadius: '9999px', letterSpacing: '0.06em', marginBottom: '1rem' }}>
                                LAB 01 · ZERO-KNOWLEDGE PROOF
                            </div>
                            <h1 className="lab1-hero-title" style={{ fontSize: '2.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.2, margin: '0 0 0.75rem' }}>
                                ปริศนาลูกบอล 2 สี
                            </h1>
                            <div style={{ fontSize: '1.1rem', fontWeight: 600, color: '#475569', marginBottom: '1.25rem' }}>
                                Two-Ball Protocol — พิสูจน์ความจริงโดยไม่เปิดเผยข้อมูลลับ
                            </div>
                            <p style={{ fontSize: '0.94rem', color: '#64748b', lineHeight: 1.7, marginBottom: '1.75rem' }}>
                                คุณเป็นคนตาบอดสี ส่วนเพื่อนอ้างว่าลูกบอล 2 ลูกนี้คนละสีกัน คุณจะจับโกงหรือเชื่อเพื่อนได้อย่างไร โดยไม่เคยเห็นสีจริงเลยสักครั้ง?
                            </p>

                            <div className="lab1-hero-pills" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '2rem' }}>
                                <span style={{ background: '#ffffff', border: '1px solid #e2e8f0', padding: '6px 14px', borderRadius: '9999px', fontSize: '0.8rem', fontWeight: 600, color: '#334155' }}>
                                    3 โหมดจำลอง
                                </span>
                                <span style={{ background: '#ffffff', border: '1px solid #e2e8f0', padding: '6px 14px', borderRadius: '9999px', fontSize: '0.8rem', fontWeight: 600, color: '#334155' }}>
                                    Confidence 1 − (½)ⁿ
                                </span>
                                <span style={{ background: '#ffffff', border: '1px solid #e2e8f0', padding: '6px 14px', borderRadius: '9999px', fontSize: '0.8rem', fontWeight: 600, color: '#334155' }}>
                                    8 ขั้นตอน
                                </span>
                            </div>

                            <button onClick={() => setStep(1)} className="lab1-btn-black" style={{ padding: '13px 32px', fontSize: '1rem' }}>
                                <span>เริ่มเรียนรู้</span>
                                <span>&rarr;</span>
                            </button>
                        </div>

                        <div
                            className="lab1-hero-visual"
                            style={{
                                background: 'linear-gradient(145deg, #ffffff 0%, #e5e7eb 100%)',
                                border: '1px solid #e2e8f0',
                                borderRadius: '24px',
                                padding: '3.5rem 2rem',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: '0 20px 45px rgba(15, 23, 42, 0.1)',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '1.5rem' }}>
                                <Ball color="pearl" size={104} mobileSize={72} />
                                <Ball color="obsidian" size={104} mobileSize={72} />
                            </div>
                            <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#64748b', textAlign: 'center' }}>
                                มุมมองผู้ตรวจสอบ (Verifier): เห็นเพียงรูปทรง ไม่เห็นสีจริง
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // ==========================================
    // STEPS 1 TO 8
    // ==========================================
    return (
        <div className="lab1-root">
            <Head title={`Lab 01 — ${mobileStepLabels[step]}`} />

            {/* Sticky Top Header + Stepper */}
            <header className="lab1-header" style={{ position: 'sticky', top: 0, zIndex: 100, background: '#ffffff', borderBottom: '1px solid #e2e8f0', padding: '0.9rem 1.25rem' }}>
                <div style={{ maxWidth: '1080px', margin: '0 auto' }}>
                    {/* Desktop Header Row + 8-Circle Black Stepper */}
                    <div className="lab1-desktop-header-bar">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', gap: '8px' }}>
                            <Link href="/dashboard" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#475569', fontSize: '0.8rem', minWidth: 0 }}>
                                <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: '#f1f5f9', border: '1px solid #e2e8f0', color: '#0f172a', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.72rem', flexShrink: 0 }}>
                                    S
                                </span>
                                <span>
                                    <strong style={{ color: '#0f172a' }}>Stealth Trade</strong>
                                    <span style={{ color: '#cbd5e1', margin: '0 6px' }}>|</span>
                                    <span style={{ color: '#64748b' }}>ZKP Lab</span>
                                    <span style={{ color: '#cbd5e1', margin: '0 6px' }}>|</span>
                                    <span style={{ color: '#64748b' }}>Lab 01</span>
                                </span>
                            </Link>
                            <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>
                                Lab 01 — ลูกบอล 2 สี
                            </div>
                            <button
                                onClick={() => setShowGlossary(!showGlossary)}
                                style={{ background: showGlossary ? '#f1f5f9' : '#ffffff', border: '1px solid #e2e8f0', borderRadius: '9999px', padding: '5px 14px', fontSize: '0.76rem', fontWeight: 600, color: '#0f172a', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                            >
                                <BookIcon size={14} color="#0f172a" />
                                <span>ศัพท์ที่เพิ่งเจอ</span>
                            </button>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px', maxWidth: '580px', margin: '0 auto 0.45rem' }}>
                            {[1, 2, 3, 4, 5, 6, 7, 8].map((s, idx) => {
                                const isDone = s < step;
                                const isActive = s === step;
                                return (
                                    <React.Fragment key={s}>
                                        <button
                                            className="lab1-stepper-btn"
                                            onClick={() => {
                                                setStep(s);
                                                if (s === 8) setQuizCompleted(false);
                                            }}
                                            style={{
                                                borderRadius: '50%',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontWeight: 700,
                                                cursor: 'pointer',
                                                transition: 'all 0.2s',
                                                background: isDone || isActive ? '#111827' : '#ffffff',
                                                color: isDone || isActive ? '#ffffff' : '#94a3b8',
                                                border: isDone || isActive ? '2px solid #111827' : '1.5px solid #cbd5e1',
                                                padding: 0,
                                                flexShrink: 0,
                                            }}
                                        >
                                            {isDone ? <CheckIcon size={13} color="#ffffff" strokeWidth={3} /> : s}
                                        </button>
                                        {idx < 7 && (
                                            <div className="lab1-stepper-line" style={{ background: s < step ? '#111827' : '#e2e8f0' }} />
                                        )}
                                    </React.Fragment>
                                );
                            })}
                        </div>

                        <div style={{ textAlign: 'center', fontSize: '0.8rem', color: '#64748b', fontWeight: 500 }}>
                            {stepTitles[step]}
                        </div>
                    </div>

                    {/* Mobile Header Row + 8-Segment Progress Bar (exact 393px Figma) */}
                    <div className="lab1-mobile-header-bar">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                            {step > 1 ? (
                                <button
                                    onClick={() => {
                                        if (step === 8 && quizCompleted) {
                                            setQuizCompleted(false);
                                        } else {
                                            setStep(step - 1);
                                        }
                                    }}
                                    style={{ width: '32px', height: '32px', borderRadius: '50%', border: '1px solid #e2e8f0', background: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#0f172a', fontSize: '0.9rem' }}
                                    aria-label="ย้อนกลับ"
                                >
                                    &larr;
                                </button>
                            ) : (
                                <Link
                                    href="/dashboard"
                                    style={{ width: '32px', height: '32px', borderRadius: '50%', border: '1px solid #e2e8f0', background: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', color: '#0f172a', fontSize: '0.9rem' }}
                                    aria-label="กลับหน้าหลัก"
                                >
                                    &larr;
                                </Link>
                            )}

                            <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
                                Lab 01 — ลูกบอล 2 สี
                            </div>

                            <button
                                onClick={() => setShowGlossary(!showGlossary)}
                                style={{ width: '32px', height: '32px', borderRadius: '50%', border: '1px solid #e2e8f0', background: showGlossary ? '#f1f5f9' : '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                                aria-label="ศัพท์ที่เพิ่งเจอ"
                            >
                                <BookIcon size={15} color="#0f172a" />
                            </button>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem', marginBottom: '6px' }}>
                            <span style={{ color: '#64748b' }}>ขั้น {step}/8</span>
                            <span style={{ fontWeight: 700, color: '#0f172a' }}>{mobileStepLabels[step]}</span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: '4px' }}>
                            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                                <div
                                    key={s}
                                    onClick={() => {
                                        setStep(s);
                                        if (s === 8) setQuizCompleted(false);
                                    }}
                                    style={{
                                        height: '3px',
                                        borderRadius: '9999px',
                                        background: s <= step ? '#111827' : '#e2e8f0',
                                        cursor: 'pointer',
                                        transition: 'background 0.2s',
                                    }}
                                />
                            ))}
                        </div>
                    </div>

                    {showGlossary && (
                        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px', marginTop: '0.75rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px' }}>
                            {[
                                { term: 'Zero-Knowledge Proof (ZKP)', desc: 'การพิสูจน์ว่าข้อความเป็นจริง โดยไม่เปิดเผยข้อมูลลับแม้แต่บิตเดียว' },
                                { term: 'Completeness (ความครบถ้วน)', desc: 'หากฝ่ายพิสูจน์พูดความจริง จะสามารถผ่านการทดสอบได้เสมอ' },
                                { term: 'Soundness (ความถูกต้อง)', desc: 'หากฝ่ายพิสูจน์โกหก จะหลอกระบบไม่ได้นานและถูกจับได้ในที่สุด' },
                                { term: 'Confidence: 1 − (½)ⁿ', desc: 'ความเชื่อมั่นหลังผ่านการทดสอบ n รอบติดกัน (5 รอบ = 96.9%)' },
                            ].map((g, i) => (
                                <div key={i} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px 10px' }}>
                                    <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#0f172a' }}>{g.term}</div>
                                    <div style={{ fontSize: '0.72rem', color: '#64748b', lineHeight: 1.4 }}>{g.desc}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </header>

            {/* Main Content */}
            <main className="lab1-fade-in lab1-main-container">

                {/* ==========================================
                    STEP 1: ทำความรู้จักตัวละคร
                    ========================================== */}
                {step === 1 && (
                    <div className="lab1-fade-in">
                        <div className="lab1-card" style={{ padding: '1.15rem 1.25rem', marginBottom: '1.25rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.75rem' }}>
                                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#111827', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.88rem', flexShrink: 0 }}>
                                    ซ
                                </div>
                                <div>
                                    <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a' }}>ดร.ซีโร่ วรรณรัตน์</div>
                                    <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Head of Cryptography Research</div>
                                </div>
                            </div>
                            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 14px', fontSize: '0.84rem', color: '#334155', lineHeight: 1.6 }}>
                                สวัสดีครับ! วันนี้เราจะเล่นเกมสั้นๆ ที่เป็น <strong>"หัวใจ"</strong> ของ Zero-Knowledge Proof — ระบบที่ Stealth Trade ใช้ยืนยันว่าคุณมีเงินพอ โดยไม่ต้องเปิดยอดเงินให้ใครเห็น
                            </div>
                        </div>

                        <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b', marginBottom: '2px' }}>
                            ขั้น 1 · ตัวละคร
                        </div>
                        <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: '0 0 1rem' }}>
                            มีคน 2 คน กับ บอล 2 ลูก
                        </h2>

                        <div className="lab1-3col lab1-step1-grid" style={{ marginBottom: '1rem' }}>
                            {/* Prover */}
                            <div className="lab1-card" style={{ padding: '1.15rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.75rem' }}>
                                    <span style={{ background: '#111827', color: '#fff', width: '24px', height: '24px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                        <UserIcon size={13} color="#ffffff" />
                                    </span>
                                    <div>
                                        <div style={{ fontWeight: 700, fontSize: '0.85rem', lineHeight: 1.2 }}>เพื่อน</div>
                                        <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 600 }}>PROVER</div>
                                    </div>
                                </div>
                                <div className="lab1-step1-box">
                                    <Ball color="red" size={64} mobileSize={38} />
                                    <Ball color="blue" size={64} mobileSize={38} />
                                </div>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#ecfdf5', color: '#059669', borderRadius: '9999px', padding: '2px 9px', fontSize: '0.7rem', fontWeight: 700, marginBottom: '6px' }}>
                                    <EyeIcon size={12} color="#059669" /> เห็นสี
                                </div>
                                <div style={{ fontSize: '0.76rem', color: '#475569', lineHeight: 1.45 }}>
                                    มองเห็นสี และอ้างว่า "บอล 2 ลูกนี้คนละสี"
                                </div>
                            </div>

                            {/* Verifier */}
                            <div className="lab1-card" style={{ padding: '1.15rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.75rem' }}>
                                    <span style={{ background: '#111827', color: '#fff', width: '24px', height: '24px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                        <UserIcon size={13} color="#ffffff" />
                                    </span>
                                    <div>
                                        <div style={{ fontWeight: 700, fontSize: '0.85rem', lineHeight: 1.2 }}>คุณ</div>
                                        <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 600 }}>VERIFIER</div>
                                    </div>
                                </div>
                                <div className="lab1-step1-box">
                                    <Ball color="red" hidden size={64} mobileSize={38} />
                                    <Ball color="blue" hidden size={64} mobileSize={38} />
                                </div>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#f1f5f9', color: '#475569', borderRadius: '9999px', padding: '2px 9px', fontSize: '0.7rem', fontWeight: 700, marginBottom: '6px' }}>
                                    <EyeOffIcon size={12} color="#475569" /> ไม่เห็นสี
                                </div>
                                <div style={{ fontSize: '0.76rem', color: '#475569', lineHeight: 1.45 }}>
                                    ตาบอดสี เห็นบอลเป็นสีเทาเหมือนกันทั้งคู่
                                </div>
                            </div>

                            {/* Right Column on Desktop (Mission + Tip) / Spans Full Width on Mobile */}
                            <div className="lab1-step1-right">
                                {/* Dark Mission Card */}
                                <div className="lab1-step1-dark" style={{ background: '#111827', color: '#ffffff', borderRadius: '16px', padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flex: 1 }}>
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.65rem' }}>
                                            <TargetIcon size={16} color="#ffffff" />
                                            <span style={{ fontSize: '0.92rem', fontWeight: 800 }}>ภารกิจของคุณ</span>
                                        </div>
                                        <p style={{ fontSize: '0.8rem', color: '#cbd5e1', lineHeight: 1.55, margin: 0 }}>
                                            ตรวจให้แน่ใจว่าบอล <strong>"คนละสีจริง"</strong> โดยที่เพื่อน <strong>ไม่ต้องบอก</strong> ว่าลูกไหนแดง ลูกไหนฟ้า
                                        </p>
                                    </div>
                                    <div style={{ marginTop: '1rem', paddingTop: '0.7rem', borderTop: '1px solid #1f2937', fontSize: '0.75rem', color: '#10b981', fontWeight: 700 }}>
                                        คำตอบ: Zero-Knowledge Proof (ZKP)
                                    </div>
                                </div>

                                <div className="lab1-card lab1-step1-tip" style={{ padding: '10px 14px', fontSize: '0.78rem', color: '#64748b', background: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <LightbulbIcon size={15} color="#64748b" />
                                    <span>ทำไมต้องลำบาก? เพราะถ้าเพื่อนบอกสีตรงๆ ความลับก็หลุด — แบบเดียวกับการส่งยอดเงินจริงให้ server ดู</span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ==========================================
                    STEP 2: กติกา 3 จังหวะต่อรอบ
                    ========================================== */}
                {step === 2 && (
                    <div className="lab1-fade-in">
                        <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b', marginBottom: '2px' }}>
                            ขั้น 2 · วิธีเล่น
                        </div>
                        <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', margin: '0 0 1rem' }}>
                            1 รอบ มี 3 จังหวะ — คุณเป็นคนคุมเกม
                        </h2>

                        <div className="lab1-3col" style={{ marginBottom: '1.25rem' }}>
                            {[
                                {
                                    icon: <EyeOffIcon size={15} color="#ffffff" />,
                                    title: '1. ซ่อนบอลไว้ข้างหลัง',
                                    desc: 'เพื่อนจะหันหลัง มองไม่เห็นว่าคุณทำอะไรกับบอล',
                                    tag: 'COMMIT',
                                },
                                {
                                    icon: <SwapIcon size={15} color="#ffffff" />,
                                    title: '2. แอบเลือก: สลับ หรือ ไม่สลับ',
                                    desc: 'มีแค่คุณที่รู้ว่าเลือกอะไร นี่คือ "คำถามสุ่ม" ที่เพื่อนเตรียมคำตอบล่วงหน้าไม่ได้',
                                    tag: 'CHALLENGE',
                                },
                                {
                                    icon: <MessageSquareIcon size={15} color="#ffffff" />,
                                    title: '3. เพื่อนหันกลับมาแล้วตอบ',
                                    desc: 'เพื่อนดูสีบอล แล้วบอกว่า "คุณสลับ" หรือ "ไม่สลับ" — คุณเช็กว่าตรงกับที่ทำไหม',
                                    tag: 'RESPONSE',
                                },
                            ].map((item, idx) => (
                                <div key={idx} className="lab1-card lab1-step2-card" style={{ padding: '1.15rem', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                    <span style={{ background: '#111827', color: '#fff', width: '32px', height: '32px', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                        {item.icon}
                                    </span>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a', marginBottom: '3px' }}>{item.title}</div>
                                        <p style={{ fontSize: '0.8rem', color: '#475569', lineHeight: 1.5, margin: '0 0 8px' }}>{item.desc}</p>
                                        <span style={{ display: 'inline-block', background: '#f1f5f9', color: '#475569', fontSize: '0.68rem', fontWeight: 700, padding: '2px 8px', borderRadius: '9999px', letterSpacing: '0.04em' }}>
                                            {item.tag}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', marginBottom: '0.6rem' }}>
                            ทำไมวิธีนี้จับโกงได้?
                        </div>

                        <div className="lab1-2col" style={{ marginBottom: '1rem' }}>
                            <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '14px', padding: '1rem 1.15rem', display: 'flex', gap: '12px', alignItems: 'center' }}>
                                <div style={{ background: '#0a0a0a', borderRadius: '10px', padding: '10px 12px', display: 'flex', gap: '8px', flexShrink: 0 }}>
                                    <Ball color="red" size={38} mobileSize={32} />
                                    <Ball color="blue" size={38} mobileSize={32} />
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontWeight: 800, color: '#065f46', fontSize: '0.86rem', marginBottom: '2px' }}>
                                        ถ้าบอลคนละสีจริง
                                    </div>
                                    <div style={{ fontSize: '0.76rem', color: '#047857', lineHeight: 1.45 }}>
                                        เพื่อนดูสีก็รู้ทันทีว่าสลับไหม &rarr; ตอบถูกทุกรอบ
                                    </div>
                                </div>
                                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#059669', flexShrink: 0 }}>
                                    100%
                                </div>
                            </div>

                            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '14px', padding: '1rem 1.15rem', display: 'flex', gap: '12px', alignItems: 'center' }}>
                                <div style={{ background: '#0a0a0a', borderRadius: '10px', padding: '10px 12px', display: 'flex', gap: '8px', flexShrink: 0 }}>
                                    <Ball color="red" size={38} mobileSize={32} />
                                    <Ball color="red" size={38} mobileSize={32} />
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontWeight: 800, color: '#991b1b', fontSize: '0.86rem', marginBottom: '2px' }}>
                                        ถ้าบอลสีเดียวกัน (โกง)
                                    </div>
                                    <div style={{ fontSize: '0.76rem', color: '#b91c1c', lineHeight: 1.45 }}>
                                        เพื่อนแยกไม่ออก ต้องเดาเอา &rarr; ถูกแค่ครึ่งเดียว
                                    </div>
                                </div>
                                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#dc2626', flexShrink: 0 }}>
                                    50%
                                </div>
                            </div>
                        </div>

                        <div className="lab1-card" style={{ padding: '0.85rem 1.1rem', fontSize: '0.78rem', color: '#475569', background: '#ffffff', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                            <span style={{ flexShrink: 0, marginTop: '1px' }}><InfoIcon size={15} color="#64748b" /></span>
                            <span>ยิ่งเล่นหลายรอบ คนโกงยิ่งรอดยาก: 1 รอบรอด 50% · 5 รอบรอดแค่ 3.1%</span>
                        </div>
                    </div>
                )}

                {/* ==========================================
                    STEP 3: เลือกโหมด (โหมดปริศนา / ซื่อสัตย์ / โกง) + จำนวนรอบ 1-10
                    ========================================== */}
                {step === 3 && (
                    <div className="lab1-fade-in">
                        <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b', marginBottom: '2px' }}>
                            ขั้น 3 · เลือกโหมด
                        </div>
                        <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.35rem' }}>
                            อยากลองแบบไหน?
                        </h2>
                        <p style={{ fontSize: '0.86rem', color: '#64748b', marginBottom: '1.25rem' }}>
                            แนะนำ "โหมดปริศนา" — คุณจะไม่รู้ว่าเพื่อนพูดจริงหรือโกง ต้องตัดสินจากผลการทดสอบเอง
                        </p>

                        {/* 3 Mode Selection Cards (3 cols on Desktop, 1 col stacked on Mobile) */}
                        <div className="lab1-modes-grid" style={{ marginBottom: '1.25rem' }}>
                            {[
                                {
                                    id: 'mystery',
                                    title: 'โหมดปริศนา',
                                    badge: 'แนะนำ',
                                    badgeDark: true,
                                    desc: 'ระบบสุ่มว่าเพื่อนซื่อสัตย์หรือโกง แล้วเฉลยตอนจบ',
                                    icon: <HelpCircleIcon size={18} color={selectedMode === 'mystery' ? '#ffffff' : '#111827'} />,
                                },
                                {
                                    id: 'honest',
                                    title: 'เพื่อนซื่อสัตย์',
                                    badge: 'Completeness',
                                    badgeDark: false,
                                    desc: 'บอลคนละสีจริง ดูว่าคนพูดจริงผ่านทุกรอบยังไง',
                                    icon: <ShieldIcon size={18} color={selectedMode === 'honest' ? '#ffffff' : '#111827'} />,
                                },
                                {
                                    id: 'cheat',
                                    title: 'เพื่อนโกง',
                                    badge: 'Soundness',
                                    badgeDark: false,
                                    desc: 'บอลสีเดียวกัน เพื่อนต้องเดา ดูว่าโดนจับตอนไหน',
                                    icon: <AlertTriangleIcon size={18} color={selectedMode === 'cheat' ? '#ffffff' : '#111827'} />,
                                },
                            ].map((m) => {
                                const isActive = selectedMode === m.id;
                                return (
                                    <div
                                        key={m.id}
                                        onClick={() => setSelectedMode(m.id)}
                                        className="lab1-card lab1-mode-card"
                                        style={{
                                            padding: '1rem 1.15rem',
                                            cursor: 'pointer',
                                            border: isActive ? '2px solid #111827' : '1px solid #e2e8f0',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '12px',
                                            transition: 'all 0.15s',
                                        }}
                                    >
                                        <div
                                            style={{
                                                width: '40px',
                                                height: '40px',
                                                borderRadius: '10px',
                                                background: isActive ? '#111827' : '#f1f5f9',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                flexShrink: 0,
                                            }}
                                        >
                                            {m.icon}
                                        </div>
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '2px' }}>
                                                <span style={{ fontWeight: 800, fontSize: '0.94rem', color: '#0f172a' }}>{m.title}</span>
                                                <span
                                                    style={{
                                                        background: m.badgeDark ? '#111827' : '#f1f5f9',
                                                        color: m.badgeDark ? '#ffffff' : '#475569',
                                                        fontSize: '0.68rem',
                                                        fontWeight: 700,
                                                        padding: '2px 8px',
                                                        borderRadius: '9999px',
                                                    }}
                                                >
                                                    {m.badge}
                                                </span>
                                            </div>
                                            <div style={{ fontSize: '0.78rem', color: '#64748b', lineHeight: 1.45 }}>{m.desc}</div>
                                        </div>
                                        <div
                                            className="lab1-mode-radio"
                                            style={{
                                                width: '20px',
                                                height: '20px',
                                                borderRadius: '50%',
                                                border: isActive ? '6px solid #111827' : '2px solid #cbd5e1',
                                                background: '#ffffff',
                                                flexShrink: 0,
                                            }}
                                        />
                                    </div>
                                );
                            })}
                        </div>

                        {/* Round Count Selector (1-10) */}
                        <div className="lab1-card lab1-round-selector-desktop" style={{ padding: '1.15rem 1.25rem' }}>
                            <div className="lab1-round-top" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '0.85rem' }}>
                                <div>
                                    <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a' }}>จำนวนรอบ</div>
                                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>ปรับได้ 1–10 รอบ (ล็อกระหว่างเล่น)</div>
                                </div>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '9999px', padding: '4px 8px' }}>
                                    <button
                                        onClick={() => setTotalRounds((r) => Math.max(1, r - 1))}
                                        disabled={totalRounds <= 1}
                                        style={{ width: '28px', height: '28px', borderRadius: '50%', border: '1px solid #e2e8f0', background: '#ffffff', fontWeight: 800, cursor: totalRounds <= 1 ? 'not-allowed' : 'pointer', color: '#0f172a' }}
                                    >
                                        −
                                    </button>
                                    <span style={{ fontWeight: 800, fontSize: '0.95rem', minWidth: '20px', textAlign: 'center', color: '#0f172a' }}>
                                        {totalRounds}
                                    </span>
                                    <button
                                        onClick={() => setTotalRounds((r) => Math.min(10, r + 1))}
                                        disabled={totalRounds >= 10}
                                        style={{ width: '28px', height: '28px', borderRadius: '50%', border: '1px solid #e2e8f0', background: '#ffffff', fontWeight: 800, cursor: totalRounds >= 10 ? 'not-allowed' : 'pointer', color: '#0f172a' }}
                                    >
                                        +
                                    </button>
                                </div>
                            </div>

                            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '9px 12px', fontSize: '0.78rem', color: '#475569', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <TargetIcon size={15} color="#475569" />
                                <span>
                                    ผ่านครบ {totalRounds} รอบ = มั่นใจ <strong>{fullConfPct}%</strong> ว่าเพื่อนพูดจริง
                                </span>
                            </div>
                        </div>
                    </div>
                )}

                {/* ==========================================
                    STEP 4: สนามทดลองจริง (ZKP Challenge–Response)
                    ========================================== */}
                {step === 4 && (
                    <div className="lab1-fade-in">
                        <div className="lab1-arena-grid">
                            {/* Left Column: Chamber + Controls */}
                            <div>
                                {/* Round & Micro-Step Bar */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', gap: '8px', flexWrap: 'wrap' }}>
                                    <span style={{ background: '#111827', color: '#ffffff', fontSize: '0.76rem', fontWeight: 700, padding: '4px 12px', borderRadius: '9999px' }}>
                                        รอบ {currentRound}/{totalRounds}
                                    </span>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem' }}>
                                        <span style={{ background: '#ffffff', border: '1px solid #e2e8f0', padding: '3px 9px', borderRadius: '9999px', color: '#059669', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                            <CheckIcon size={11} color="#059669" /> ซ่อน
                                        </span>
                                        <span style={{ color: '#cbd5e1' }}>—</span>
                                        <span
                                            style={{
                                                background: roundPhase === 'choosing' ? '#ffffff' : '#f8fafc',
                                                border: roundPhase === 'choosing' ? '1.5px solid #111827' : '1px solid #e2e8f0',
                                                padding: '3px 9px',
                                                borderRadius: '9999px',
                                                color: roundPhase === 'choosing' ? '#111827' : '#059669',
                                                fontWeight: 700,
                                            }}
                                        >
                                            {roundPhase === 'choosing' ? 'เลือก' : '✓ เลือก'}
                                        </span>
                                        <span style={{ color: '#cbd5e1' }}>—</span>
                                        <span
                                            style={{
                                                background: roundPhase !== 'choosing' ? '#ffffff' : '#f8fafc',
                                                border: roundPhase !== 'choosing' ? '1.5px solid #111827' : '1px solid #e2e8f0',
                                                padding: '3px 9px',
                                                borderRadius: '9999px',
                                                color: roundPhase !== 'choosing' ? '#111827' : '#94a3b8',
                                                fontWeight: roundPhase !== 'choosing' ? 700 : 500,
                                            }}
                                        >
                                            ฟังคำตอบ
                                        </span>
                                    </div>
                                </div>

                                {/* Black ZKP Chamber */}
                                <div
                                    style={{
                                        background: '#0a0a0a',
                                        borderRadius: '18px',
                                        padding: '1.15rem 1.25rem 1.35rem',
                                        marginBottom: '1rem',
                                        color: '#ffffff',
                                    }}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.15rem', gap: '8px' }}>
                                        <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>มุมมองของคุณ · ตาบอดสี</span>
                                        <span style={{ background: '#1e293b', color: '#e2e8f0', fontSize: '0.7rem', fontWeight: 600, padding: '3px 10px', borderRadius: '9999px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                                            {roundPhase === 'choosing' ? <EyeOffIcon size={12} color="#e2e8f0" /> : <EyeIcon size={12} color="#e2e8f0" />}
                                            <span>{roundPhase === 'choosing' ? 'เพื่อนหันหลังอยู่' : 'เพื่อนหันกลับมาแล้ว'}</span>
                                        </span>
                                    </div>

                                    <div className="lab1-chamber-balls" style={{ marginBottom: '1rem' }}>
                                        <div
                                            style={{
                                                display: 'flex',
                                                flexDirection: 'column',
                                                alignItems: 'center',
                                                gap: '8px',
                                                transform: swapAnim ? 'translateX(48px) scale(0.95)' : 'translateX(0) scale(1)',
                                                transition: 'transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)',
                                            }}
                                        >
                                            <Ball color="pearl" hidden size={84} mobileSize={64} />
                                            <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>ซ้าย</span>
                                        </div>

                                        <div
                                            style={{
                                                display: 'flex',
                                                flexDirection: 'column',
                                                alignItems: 'center',
                                                gap: '8px',
                                                transform: swapAnim ? 'translateX(-48px) scale(0.95)' : 'translateX(0) scale(1)',
                                                transition: 'transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)',
                                            }}
                                        >
                                            <Ball color="pearl" hidden size={84} mobileSize={64} />
                                            <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>ขวา</span>
                                        </div>
                                    </div>

                                    <div style={{ textAlign: 'center', fontSize: '0.72rem', color: '#94a3b8' }}>
                                        บอลอยู่ในมือคุณแล้ว · เพื่อนบอกไว้ว่า "แดงอยู่ซ้าย ฟ้าอยู่ขวา"
                                    </div>
                                </div>

                                {/* Sub-state 1: Choosing Swap / Keep */}
                                {roundPhase === 'choosing' && (
                                    <div>
                                        <div style={{ fontWeight: 800, fontSize: '0.98rem', color: '#0f172a', marginBottom: '0.75rem' }}>
                                            แอบเลือกว่าจะทำอะไรกับบอล
                                        </div>

                                        <div className="lab1-keep-2col" style={{ marginBottom: '0.85rem' }}>
                                            <button
                                                onClick={() => setSelectedAction('swap')}
                                                className="lab1-card"
                                                style={{
                                                    padding: '1rem',
                                                    textAlign: 'left',
                                                    cursor: 'pointer',
                                                    border: selectedAction === 'swap' ? '2px solid #111827' : '1px solid #e2e8f0',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: '8px',
                                                }}
                                            >
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                                    <span style={{ background: selectedAction === 'swap' ? '#111827' : '#f1f5f9', width: '32px', height: '32px', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                                                        <SwapIcon size={15} color={selectedAction === 'swap' ? '#ffffff' : '#111827'} />
                                                    </span>
                                                    <span style={{ width: '18px', height: '18px', borderRadius: '50%', border: selectedAction === 'swap' ? '5px solid #111827' : '1.5px solid #cbd5e1', background: '#fff' }} />
                                                </div>
                                                <div>
                                                    <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f172a' }}>สลับซ้าย–ขวา</div>
                                                    <div style={{ fontSize: '0.73rem', color: '#64748b', lineHeight: 1.4 }}>บอลซ้ายไปขวา บอลขวาไปซ้าย</div>
                                                </div>
                                            </button>

                                            <button
                                                onClick={() => setSelectedAction('keep')}
                                                className="lab1-card"
                                                style={{
                                                    padding: '1rem',
                                                    textAlign: 'left',
                                                    cursor: 'pointer',
                                                    border: selectedAction === 'keep' ? '2px solid #111827' : '1px solid #e2e8f0',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: '8px',
                                                }}
                                            >
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                                    <span style={{ background: selectedAction === 'keep' ? '#111827' : '#f1f5f9', width: '32px', height: '32px', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: selectedAction === 'keep' ? '#ffffff' : '#111827' }}>
                                                        =
                                                    </span>
                                                    <span style={{ width: '18px', height: '18px', borderRadius: '50%', border: selectedAction === 'keep' ? '5px solid #111827' : '1.5px solid #cbd5e1', background: '#fff' }} />
                                                </div>
                                                <div>
                                                    <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f172a' }}>ไม่สลับ</div>
                                                    <div style={{ fontSize: '0.73rem', color: '#64748b', lineHeight: 1.4 }}>วางกลับที่เดิมเหมือนตอนแรก</div>
                                                </div>
                                            </button>
                                        </div>

                                        <div className="lab1-card" style={{ padding: '10px 12px', fontSize: '0.76rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.85rem' }}>
                                            <LockIcon size={14} color="#64748b" />
                                            <span>ตัวเลือกของคุณเป็นความลับ — เพื่อนจะเห็นแค่บอล 2 ลูกตอนหันกลับมา</span>
                                        </div>

                                        <button
                                            onClick={handleConfirmChoice}
                                            disabled={isAnimating}
                                            className="lab1-btn-black lab1-step4-mobile-cta"
                                            style={{ width: '100%', padding: '13px 20px' }}
                                        >
                                            <span>{isAnimating ? 'กำลังให้เพื่อนตรวจสอบ...' : 'ยืนยัน · ให้เพื่อนหันกลับมา →'}</span>
                                        </button>
                                    </div>
                                )}

                                {/* Sub-state 2: Answered Correctly */}
                                {roundPhase === 'answered' && lastFriendGuess && (
                                    <div>
                                        {/* Friend Speech Bubble */}
                                        <div className="lab1-card" style={{ padding: '0.9rem 1.15rem', display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '0.75rem' }}>
                                            <span style={{ background: '#111827', color: '#fff', width: '32px', height: '32px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                <UserIcon size={15} color="#ffffff" />
                                            </span>
                                            <div>
                                                <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>เพื่อน (Prover)</div>
                                                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a' }}>
                                                    "{lastFriendGuess.friendGuessedSwap ? 'คุณสลับบอล!' : 'คุณไม่ได้สลับบอล!'}"
                                                </div>
                                            </div>
                                        </div>

                                        {/* Green Match Card */}
                                        <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '14px', padding: '1rem 1.15rem', display: 'flex', gap: '10px', alignItems: 'flex-start', marginBottom: '0.9rem' }}>
                                            <span style={{ background: '#10b981', color: '#fff', width: '24px', height: '24px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: '2px' }}>
                                                <CheckIcon size={14} color="#ffffff" />
                                            </span>
                                            <div>
                                                <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#065f46', marginBottom: '2px' }}>
                                                    ตรงกัน — คุณ{lastFriendGuess.didSwap ? 'สลับจริง' : 'ไม่สลับจริง'}
                                                </div>
                                                <div style={{ fontSize: '0.76rem', color: '#047857', lineHeight: 1.5 }}>
                                                    แต่อย่าเพิ่งเชื่อ! ถ้าเพื่อนแค่เดา ก็ถูกได้ 1 ใน 2 อยู่แล้ว ต้องทดสอบต่ออีกหลายรอบ
                                                </div>
                                            </div>
                                        </div>

                                        <button
                                            onClick={handleAdvanceFromRound}
                                            className="lab1-btn-black lab1-step4-mobile-cta"
                                            style={{ width: '100%', padding: '13px 20px' }}
                                        >
                                            <span>
                                                {currentRound >= totalRounds
                                                    ? 'ดูสรุปผลการทดสอบ →'
                                                    : `รอบถัดไป (${currentRound + 1}/${totalRounds}) →`}
                                            </span>
                                        </button>
                                    </div>
                                )}

                                {/* Sub-state 3: Rejected (Caught Cheating!) */}
                                {roundPhase === 'rejected' && lastFriendGuess && (
                                    <div>
                                        {/* Friend Speech Bubble */}
                                        <div className="lab1-card" style={{ padding: '0.9rem 1.15rem', display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '0.75rem' }}>
                                            <span style={{ background: '#111827', color: '#fff', width: '32px', height: '32px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                <UserIcon size={15} color="#ffffff" />
                                            </span>
                                            <div>
                                                <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>เพื่อน (Prover)</div>
                                                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a' }}>
                                                    "{lastFriendGuess.friendGuessedSwap ? 'อืม... คุณสลับใช่ไหม?' : 'อืม... คุณไม่ได้สลับใช่ไหม?'}"
                                                </div>
                                            </div>
                                        </div>

                                        {/* Red Mismatch Card */}
                                        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '14px', padding: '1rem 1.15rem', display: 'flex', gap: '10px', alignItems: 'flex-start', marginBottom: '0.85rem' }}>
                                            <span style={{ background: '#ef4444', color: '#fff', width: '24px', height: '24px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: '2px' }}>
                                                <XIcon size={14} color="#ffffff" />
                                            </span>
                                            <div>
                                                <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#991b1b', marginBottom: '2px' }}>
                                                    ไม่ตรง — จับโกงได้!
                                                </div>
                                                <div style={{ fontSize: '0.76rem', color: '#b91c1c', lineHeight: 1.5 }}>
                                                    คุณ <strong>{lastFriendGuess.didSwap ? 'สลับ' : 'ไม่ได้สลับ'}</strong> แต่เพื่อนตอบว่า{lastFriendGuess.friendGuessedSwap ? 'สลับ' : 'ไม่สลับ'} คนที่เห็นสีจริงจะไม่มีวันตอบผิด แปลว่าบอลน่าจะสีเดียวกัน และเพื่อนแค่เดา
                                                </div>
                                            </div>
                                        </div>

                                        {/* Reject Analysis Card */}
                                        <div className="lab1-card" style={{ padding: '1rem 1.15rem', marginBottom: '0.9rem' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                                <span style={{ fontWeight: 800, fontSize: '0.84rem', color: '#0f172a' }}>ผลการตรวจสอบ</span>
                                                <span style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', borderRadius: '9999px', padding: '2px 10px', fontSize: '0.7rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                    <XIcon size={11} color="#dc2626" /> REJECT · ไม่เชื่อ
                                                </span>
                                            </div>
                                            <p style={{ fontSize: '0.78rem', color: '#475569', lineHeight: 1.5, margin: '0 0 8px' }}>
                                                แค่ตอบผิด <strong>ครั้งเดียว</strong> ก็พอให้รู้ว่าโกง — เพื่อนรอด {passedCount} รอบแรกด้วยดวง (โอกาส {passedCount === 0 ? 100 : Number((Math.pow(0.5, passedCount) * 100).toFixed(1))}%) แต่หลุดในรอบที่ {currentRound}
                                            </p>
                                            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px 10px', fontSize: '0.74rem', color: '#334155', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                <ScaleIcon size={14} color="#334155" />
                                                <span>นี่คือ <strong>Soundness</strong> — คนโกงหลอกระบบได้ไม่นาน</span>
                                            </div>
                                        </div>

                                        {/* Action Buttons: Replay & Reveal */}
                                        <div className="lab1-keep-2col lab1-step4-mobile-cta">
                                            <button onClick={replayArena} className="lab1-btn-outline" style={{ width: '100%' }}>
                                                <ResetIcon size={14} />
                                                <span>เล่นใหม่</span>
                                            </button>
                                            <button onClick={() => setStep(5)} className="lab1-btn-black" style={{ width: '100%' }}>
                                                <span>ดูเฉลย &rarr;</span>
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Right Column: Confidence Card + Round Log Table */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                <ConfidenceCard passedCount={passedCount} totalRounds={totalRounds} />
                                <RoundTable log={log} totalRounds={totalRounds} />
                            </div>
                        </div>
                    </div>
                )}

                {/* ==========================================
                    STEP 5: สรุปผลการทดสอบ (96.9% & Bar Chart)
                    ========================================== */}
                {step === 5 && (
                    <div className="lab1-fade-in">
                        <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b', marginBottom: '6px' }}>
                            ขั้น 5 · สรุปผล
                        </div>

                        <div className="lab1-step5-wrap">
                            <div className="lab1-step5-grid">
                                {/* Desktop Left Column: Big 96.9% Card + Got / Didn't Get */}
                                <div className="lab1-step5-left">
                                    <div
                                        className="lab1-card lab1-s5-hero"
                                        style={{
                                            padding: '2rem 1.5rem',
                                            textAlign: 'center',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            justifyContent: 'center',
                                            background: 'linear-gradient(180deg, #ffffff 0%, #f3f4f6 55%, #e5e7eb 100%)',
                                        }}
                                    >
                                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', borderRadius: '9999px', padding: '4px 12px', fontSize: '0.76rem', fontWeight: 700, alignSelf: 'center', marginBottom: '0.75rem' }}>
                                            <CheckIcon size={13} color="#059669" />
                                            <span>ผ่าน {passedCount}/{totalRounds} รอบ</span>
                                        </div>
                                        <div style={{ fontSize: '3.15rem', fontWeight: 800, color: '#111827', lineHeight: 1.1, marginBottom: '0.5rem' }}>
                                            {passedCount > 0 ? `${Number(((1 - Math.pow(0.5, passedCount)) * 100).toFixed(1))}%` : `${fullConfPct}%`}
                                        </div>
                                        <div style={{ fontSize: '0.84rem', color: '#475569' }}>
                                            คุณมั่นใจได้ <strong>{passedCount > 0 ? `${Number(((1 - Math.pow(0.5, passedCount)) * 100).toFixed(1))}%` : `${fullConfPct}%`}</strong> ว่าบอล 2 ลูก "คนละสีจริง"
                                        </div>
                                    </div>

                                    <div className="lab1-s5-got-title" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', marginBottom: '0.35rem', marginTop: '0.25rem' }}>
                                        สิ่งที่คุณได้ — และไม่ได้
                                    </div>

                                    <div className="lab1-keep-2col lab1-s5-got-cards" style={{ marginBottom: '0.75rem' }}>
                                        <div className="lab1-card" style={{ padding: '1rem' }}>
                                            <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: '#ecfdf5', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '6px' }}>
                                                <CheckIcon size={13} color="#059669" />
                                            </div>
                                            <div style={{ fontWeight: 800, fontSize: '0.86rem', color: '#0f172a', marginBottom: '2px' }}>คุณรู้แล้ว</div>
                                            <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                                                บอลคนละสีจริง (มั่นใจ {passedCount > 0 ? `${Number(((1 - Math.pow(0.5, passedCount)) * 100).toFixed(1))}%` : `${fullConfPct}%`})
                                            </div>
                                        </div>

                                        <div className="lab1-card" style={{ padding: '1rem' }}>
                                            <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: '#f1f5f9', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '6px' }}>
                                                <EyeOffIcon size={13} color="#475569" />
                                            </div>
                                            <div style={{ fontWeight: 800, fontSize: '0.86rem', color: '#0f172a', marginBottom: '2px' }}>คุณยังไม่รู้</div>
                                            <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                                                ลูกไหนแดง ลูกไหนฟ้า — ความลับยังปลอดภัย
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Desktop Right Column: Bar Chart + Dark ZKP Takeaway */}
                                <div className="lab1-step5-right">
                                    <div className="lab1-card lab1-s5-chart" style={{ padding: '1.35rem' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                            <span style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a' }}>ความมั่นใจเพิ่มขึ้นทุกรอบ</span>
                                            <span style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: '#64748b', background: '#f1f5f9', padding: '2px 8px', borderRadius: '6px' }}>
                                                1 − (½)ⁿ
                                            </span>
                                        </div>

                                        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '8px', height: '130px', paddingTop: '14px', marginBottom: '0.9rem' }}>
                                            {Array.from({ length: totalRounds }).map((_, i) => {
                                                const n = i + 1;
                                                const pct = Number(((1 - Math.pow(0.5, n)) * 100).toFixed(1));
                                                const shades = ['#94a3b8', '#78869b', '#526075', '#334155', '#111827'];
                                                const shade = n === totalRounds ? '#111827' : shades[Math.min(i, shades.length - 2)];
                                                return (
                                                    <div key={n} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', minWidth: 0 }}>
                                                        <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#334155', marginBottom: '3px' }}>{pct}%</div>
                                                        <div style={{ width: '100%', height: `${pct}%`, background: shade, borderRadius: '6px 6px 3px 3px' }} />
                                                        <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: '5px', whiteSpace: 'nowrap' }}>รอบ {n}</div>
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '9px 12px', fontSize: '0.76rem', color: '#475569', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <TargetIcon size={14} color="#475569" />
                                            <span>
                                                ถ้าเพื่อนแค่เดา จะรอดครบ {totalRounds} รอบได้แค่ <strong>1 ใน {fullGuessDenom} ({fullGuessPct}%)</strong>
                                            </span>
                                        </div>
                                    </div>

                                    <div className="lab1-s5-dark" style={{ background: '#111827', color: '#ffffff', borderRadius: '14px', padding: '1rem 1.25rem', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                                        <ShieldIcon size={18} color="#ffffff" />
                                        <div>
                                            <div style={{ fontWeight: 800, fontSize: '0.88rem', marginBottom: '2px' }}>นี่แหละ Zero-Knowledge Proof</div>
                                            <div style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>
                                                เชื่อได้ว่า "จริง" โดยไม่ได้รู้ "ความลับ" เลยแม้แต่นิดเดียว
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ==========================================
                    STEP 6: เฉลย + 3 คุณสมบัติของ ZKP
                    ========================================== */}
                {step === 6 && (
                    <div className="lab1-fade-in">
                        <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b', marginBottom: '8px' }}>
                            ขั้น 6 · เฉลย
                        </div>

                        <div className="lab1-step6-grid">
                            {/* Left on Desktop: Revealed Chamber */}
                            <div style={{ background: '#0a0a0a', borderRadius: '18px', padding: '1.25rem 1.5rem', marginBottom: '1.25rem', color: '#ffffff' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', gap: '8px' }}>
                                    <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>มุมมองของเพื่อน · เห็นสี</span>
                                    <span style={{ background: '#1e293b', color: '#e2e8f0', fontSize: '0.72rem', fontWeight: 600, padding: '3px 10px', borderRadius: '9999px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                                        <EyeIcon size={12} color="#e2e8f0" /> เปิดเผยเฉพาะตอนเฉลย
                                    </span>
                                </div>

                                <div className="lab1-chamber-balls" style={{ marginBottom: '1rem' }}>
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                                        <Ball color={actualMode === 'honest' ? 'blue' : 'red'} size={86} mobileSize={64} />
                                        <span style={{ fontSize: '0.74rem', color: '#cbd5e1' }}>{actualMode === 'honest' ? 'ฟ้า · ซ้าย' : 'แดง · ซ้าย'}</span>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                                        <Ball color="red" size={86} mobileSize={64} />
                                        <span style={{ fontSize: '0.74rem', color: '#cbd5e1' }}>แดง · ขวา</span>
                                    </div>
                                </div>

                                <div style={{ textAlign: 'center', fontSize: '0.76rem', color: actualMode === 'honest' ? '#10b981' : '#f87171', fontWeight: 600 }}>
                                    {actualMode === 'honest'
                                        ? `เพื่อนซื่อสัตย์ — บอลคนละสีจริง (ผ่านการทดสอบ ${passedCount}/${totalRounds} รอบ)`
                                        : 'เพื่อนโกง — บอลสีเดียวกันทั้งคู่! จึงต้องเดาสุ่มและถูกจับได้'}
                                </div>
                            </div>

                            {/* Right on Desktop: 3 Properties */}
                            <div>
                                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.85rem' }}>
                                    คุณเพิ่งได้เห็น 3 คุณสมบัติของ ZKP
                                </h2>

                                <div className="lab1-3col lab1-step6-cards">
                                    {[
                                        {
                                            icon: <CheckIcon size={14} color="#ffffff" />,
                                            title: 'Completeness · ความครบถ้วน',
                                            desc: 'คนที่พูดจริง ผ่านการทดสอบได้ทุกครั้ง',
                                            badge: 'ในเกม: เพื่อนซื่อสัตย์ตอบถูกทุกรอบ',
                                        },
                                        {
                                            icon: <ScaleIcon size={14} color="#ffffff" />,
                                            title: 'Soundness · ความถูกต้อง',
                                            desc: 'คนโกงมีโอกาสโดนจับทุกรอบ ยิ่งหลายรอบยิ่งหลอกยาก',
                                            badge: `ในเกม: คนเดามั่วรอด 5 รอบแค่ 3.1%`,
                                        },
                                        {
                                            icon: <EyeOffIcon size={14} color="#ffffff" />,
                                            title: 'Zero-Knowledge · ไม่รั่วความลับ',
                                            desc: 'ผู้ตรวจรู้แค่ว่า "จริง" แต่ไม่ได้ข้อมูลลับเพิ่มเลย',
                                            badge: 'ในเกม: คุณยังแยกสีบอลไม่ได้เหมือนเดิม',
                                        },
                                    ].map((item, idx) => (
                                        <div key={idx} className="lab1-card" style={{ padding: '1.15rem', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                            <span style={{ background: '#111827', width: '28px', height: '28px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                {item.icon}
                                            </span>
                                            <div>
                                                <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f172a', marginBottom: '3px' }}>{item.title}</div>
                                                <div style={{ fontSize: '0.78rem', color: '#475569', lineHeight: 1.45, marginBottom: '6px' }}>{item.desc}</div>
                                                <span style={{ display: 'inline-block', background: '#f1f5f9', color: '#475569', fontSize: '0.7rem', padding: '3px 8px', borderRadius: '6px', fontWeight: 600 }}>
                                                    {item.badge}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ==========================================
                    STEP 7: ใช้จริงในการเทรด (Stealth Trade Mapping)
                    ========================================== */}
                {step === 7 && (
                    <div className="lab1-fade-in">
                        <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b', marginBottom: '2px' }}>
                            ขั้น 7 · ในโลกจริง
                        </div>
                        <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', margin: '0 0 1rem' }}>
                            เกมนี้ = วิธีที่ Stealth Trade ปกป้องข้อมูลคุณ
                        </h2>

                        <div className="lab1-card" style={{ padding: '1.15rem 1.25rem', marginBottom: '1rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.65rem' }}>
                                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#111827', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.88rem', flexShrink: 0 }}>
                                    ซ
                                </div>
                                <div>
                                    <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a' }}>ดร.ซีโร่ วรรณรัตน์</div>
                                    <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Head of Cryptography Research</div>
                                </div>
                            </div>
                            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 14px', fontSize: '0.83rem', color: '#334155', lineHeight: 1.55 }}>
                                ตอนคุณส่งคำสั่งซื้อ ระบบต้องรู้ว่าคุณ <strong>"มีเงินพอ"</strong> แต่ไม่จำเป็นต้องเห็นยอดเงินจริง — หลักการเดียวกับเกมบอลเลยครับ
                            </div>
                        </div>

                        <div className="lab1-2col">
                            {/* Mapping Table */}
                            <div className="lab1-card" style={{ padding: '1.15rem 1.25rem' }}>
                                <table className="lab1-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                                    <thead>
                                        <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#64748b', textAlign: 'left', fontSize: '0.74rem' }}>
                                            <th style={{ padding: '6px 0' }}>ในเกม</th>
                                            <th style={{ padding: '6px 0' }}>ในการเทรด</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {[
                                            { game: 'ลูกบอล 2 สี', trade: 'ความลับ (ยอดเงิน / private key)' },
                                            { game: 'เพื่อน (Prover)', trade: 'ตัวคุณ ผู้ถือความลับ' },
                                            { game: 'คุณ (Verifier)', trade: 'ระบบ Stealth Trade' },
                                            { game: 'สลับ / ไม่สลับ', trade: 'Challenge สุ่มจากระบบ' },
                                            { game: 'ตอบถูกหลายรอบ', trade: 'Proof ว่า "เงินพอจริง"' },
                                        ].map((r, i) => (
                                            <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                                <td style={{ padding: '10px 4px 10px 0', color: '#64748b' }}>{r.game}</td>
                                                <td style={{ padding: '10px 0', fontWeight: 700, color: '#0f172a' }}>&rarr; {r.trade}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Server Visibility Compare */}
                            <div>
                                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', marginBottom: '0.5rem' }}>
                                    Server เห็นอะไรบ้าง?
                                </div>
                                <div className="lab1-compare-cards" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '14px', padding: '1rem 1.15rem' }}>
                                        <div style={{ fontWeight: 800, color: '#991b1b', fontSize: '0.86rem', marginBottom: '6px' }}>แบบเดิม</div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.76rem', color: '#b91c1c' }}>
                                            <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><EyeIcon size={12} color="#dc2626" /> ยอดเงิน 52,340 USDT</span>
                                            <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><EyeIcon size={12} color="#dc2626" /> สินทรัพย์ทั้งหมด</span>
                                            <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><EyeIcon size={12} color="#dc2626" /> ประวัติการเทรด</span>
                                        </div>
                                    </div>

                                    <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '14px', padding: '1rem 1.15rem' }}>
                                        <div style={{ fontWeight: 800, color: '#065f46', fontSize: '0.86rem', marginBottom: '6px' }}>แบบ ZKP</div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.76rem', color: '#047857' }}>
                                            <span style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 700 }}><CheckIcon size={12} color="#059669" /> "เงินพอ"</span>
                                            <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><EyeOffIcon size={12} color="#059669" /> ไม่เห็นยอดเงิน</span>
                                            <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><EyeOffIcon size={12} color="#059669" /> ไม่เห็นสินทรัพย์</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ==========================================
                    STEP 8: ควิซ 3 ข้อ (ตาม spec dev notes) → จบ Lab 1
                    ========================================== */}
                {step === 8 && (() => {
                    const quizQuestions = [
                        {
                            qIdx: 0,
                            correctId: 2,
                            question: 'เพื่อนตอบถูก 3 รอบติด ถ้าเขาแค่ "เดามั่ว" โอกาสที่จะรอดมาถึงตรงนี้คือเท่าไร?',
                            nextHint: 'ข้อต่อไป: "ข้อไหนคือ Zero-Knowledge?"',
                            explanation: 'ถูกต้อง! แต่ละรอบเดาถูก ½ → 3 รอบ = ½ × ½ × ½ = 1/8 = 12.5% ความมั่นใจจึงเป็น 87.5%',
                            wrongExplanation: 'ยังไม่ถูกต้องครับ ลองคำนวณ ½ × ½ × ½ ดูอีกครั้ง',
                            options: [
                                { id: 0, text: '50%' },
                                { id: 1, text: '25%' },
                                { id: 2, text: '12.5%' },
                                { id: 3, text: '0% — เดาอย่างไรก็ไม่รอด' },
                            ],
                        },
                        {
                            qIdx: 1,
                            correctId: 1,
                            question: 'ข้อไหนคือความหมายของ "Zero-Knowledge"?',
                            nextHint: 'ข้อต่อไป: "ตอบผิด 1 จาก 5 รอบควรสรุปว่าอะไร"',
                            explanation: 'ถูกต้อง! Verifier มั่นใจว่าความจริงเป็นจริง โดยไม่ได้รับข้อมูลลับว่าบอลลูกไหนสีอะไรเลย',
                            wrongExplanation: 'ยังไม่ถูกต้องครับ ลองนึกดูว่า Verifier ได้เห็นสีลูกบอลหรือไม่',
                            options: [
                                { id: 0, text: 'Prover บอกชื่อสีลูกบอลทั้งสองลูกให้ Verifier ฟังตอนจบ' },
                                { id: 1, text: 'Verifier มั่นใจว่า "จริง" โดยไม่ได้รู้ข้อมูลลับว่าลูกไหนสีอะไรเลย' },
                                { id: 2, text: 'ทั้ง Prover และ Verifier มองไม่เห็นสีเหมือนกัน' },
                                { id: 3, text: 'Verifier ต้องรู้รหัสผ่านของ Prover ก่อนจึงตรวจสอบได้' },
                            ],
                        },
                        {
                            qIdx: 2,
                            correctId: 1,
                            question: 'ถ้าเพื่อนตอบถูก 4 รอบแรก แต่ตอบผิดในรอบที่ 5 คุณควรสรุปว่าอย่างไร?',
                            nextHint: 'พร้อมดูสรุปผล Lab 1',
                            explanation: 'ถูกต้อง! คนที่เห็นสีจริงไม่มีทางตอบผิดแม้แต่ครั้งเดียว ตอบผิดเพียงครั้งเดียว = จับโกงได้ทันที (Soundness)',
                            wrongExplanation: 'ยังไม่ถูกต้องครับ ลองนึกดูว่าคนที่มองเห็นสีจริงมีโอกาสตอบผิดหรือไม่',
                            options: [
                                { id: 0, text: 'ให้ผ่าน เพราะถูกตั้ง 4 จาก 5 รอบ (80%)' },
                                { id: 1, text: 'Reject ทันที — เพื่อนน่าจะโกง/เดา เพราะคนรู้จริงไม่มีทางตอบผิด' },
                                { id: 2, text: 'ถามต่ออีกรอบเพื่อให้เพื่อนแก้ตัว' },
                                { id: 3, text: 'บอกไม่ได้ ต้องขอให้เพื่อนบอกสีตรงๆ' },
                            ],
                        },
                    ];

                    const correctCount = quizQuestions.filter((q) => quizAnswers[q.qIdx] === q.correctId).length;
                    const currentQ = quizQuestions[quizIndex];
                    const picked = quizAnswers[currentQ.qIdx];
                    const isRight = picked === currentQ.correctId;

                    if (quizCompleted) {
                        return (
                            <div className="lab1-fade-in">
                                <div
                                    className="lab1-card"
                                    style={{
                                        padding: '2.5rem 2rem',
                                        textAlign: 'center',
                                        marginBottom: '1.5rem',
                                        background: 'linear-gradient(180deg, #ffffff 0%, #f3f4f6 55%, #e5e7eb 100%)',
                                    }}
                                >
                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', borderRadius: '9999px', padding: '5px 14px', fontSize: '0.78rem', fontWeight: 700, marginBottom: '1rem' }}>
                                        <CheckIcon size={14} color="#059669" />
                                        <span>{correctCount} / 3 ข้อถูกต้อง</span>
                                    </div>
                                    <h2 style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.5rem' }}>
                                        จบ Lab 1 แล้ว!
                                    </h2>
                                    <p style={{ fontSize: '0.9rem', color: '#64748b', maxWidth: '720px', margin: '0 auto', lineHeight: 1.6 }}>
                                        คุณพิสูจน์ได้ว่าบอล <strong>คนละสี</strong> โดยไม่เคยรู้ว่าลูกไหนสีอะไร — นี่คือแก่นของ Zero-Knowledge Proof
                                    </p>
                                </div>

                                <div className="lab1-3col" style={{ marginBottom: '1.5rem' }}>
                                    {[
                                        { icon: <EyeOffIcon size={15} color="#ffffff" />, title: 'Hide → Challenge (คำถามสุ่ม)', desc: 'ผู้ตรวจแอบเลือก สลับ/ไม่สลับ ฝ่ายพิสูจน์เตรียมคำตอบล่วงหน้าไม่ได้' },
                                        { icon: <MessageSquareIcon size={15} color="#ffffff" />, title: 'Response (คำตอบ)', desc: 'ฝ่ายพิสูจน์ตอบ ถ้ารู้ความจริงจะตอบถูกทุกครั้ง' },
                                        { icon: <TargetIcon size={15} color="#ffffff" />, title: 'Confidence (ความมั่นใจ)', desc: 'ผ่าน n รอบ มั่นใจ 1 − (½)ⁿ · 5 รอบ = 96.9%' },
                                    ].map((c, idx) => (
                                        <div key={idx} className="lab1-card" style={{ padding: '1.25rem' }}>
                                            <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#111827', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.75rem' }}>
                                                {c.icon}
                                            </div>
                                            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a', marginBottom: '4px' }}>{c.title}</div>
                                            <div style={{ fontSize: '0.8rem', color: '#64748b', lineHeight: 1.5 }}>{c.desc}</div>
                                        </div>
                                    ))}
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                    <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '7px 12px', fontSize: '0.72rem', fontFamily: 'monospace', color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                        <InfoIcon size={13} color="#64748b" />
                                        <span>status: lab-01-two-ball completed</span>
                                    </div>
                                    <div style={{ display: 'flex', gap: '10px' }}>
                                        <button onClick={resetAll} className="lab1-btn-outline">
                                            <ResetIcon size={14} />
                                            <span>เริ่มใหม่อีกครั้ง</span>
                                        </button>
                                        <Link href="/minigamecave" className="lab1-btn-black">
                                            <span>ไป Lab 2</span>
                                            <span>&rarr;</span>
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        );
                    }

                    return (
                        <div className="lab1-fade-in">
                            <div className="lab1-card" style={{ padding: '1.15rem 1.35rem', marginBottom: '1.25rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.65rem' }}>
                                    <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#111827', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.88rem', flexShrink: 0 }}>
                                        ซ
                                    </div>
                                    <div>
                                        <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a' }}>ดร.ซีโร่ วรรณรัตน์</div>
                                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Head of Cryptography Research</div>
                                    </div>
                                </div>
                                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px 12px', fontSize: '0.82rem', color: '#334155' }}>
                                    ลองเช็คความเข้าใจกันหน่อย 3 ข้อ ตอบผิดได้ ระบบจะอธิบายให้ครับ
                                </div>
                            </div>

                            <div className="lab1-card" style={{ padding: '1.35rem', marginBottom: '1.25rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', color: '#64748b', marginBottom: '8px' }}>
                                    <span style={{ fontWeight: 700 }}>ข้อ {quizIndex + 1}/3</span>
                                    <span>{correctCount} / 3 ข้อถูกต้อง</span>
                                </div>
                                <div style={{ width: '100%', height: '3px', background: '#e2e8f0', borderRadius: '9999px', overflow: 'hidden', marginBottom: '1.25rem' }}>
                                    <div style={{ width: `${((quizIndex + 1) / 3) * 100}%`, height: '100%', background: '#111827', transition: 'width 0.3s ease' }} />
                                </div>

                                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: '0 0 1rem' }}>
                                    {currentQ.question}
                                </h3>

                                <div className="lab1-2col" style={{ gap: '10px' }}>
                                    {currentQ.options.map((opt) => {
                                        const isSelected = picked === opt.id;
                                        const isOptCorrect = opt.id === currentQ.correctId;
                                        return (
                                            <button
                                                key={opt.id}
                                                onClick={() => setQuizAnswers((prev) => ({ ...prev, [currentQ.qIdx]: opt.id }))}
                                                style={{
                                                    background: isSelected ? (isOptCorrect ? '#ecfdf5' : '#fef2f2') : '#ffffff',
                                                    border: isSelected ? (isOptCorrect ? '1.5px solid #10b981' : '1.5px solid #ef4444') : '1px solid #e2e8f0',
                                                    borderRadius: '12px',
                                                    padding: '12px 15px',
                                                    textAlign: 'left',
                                                    cursor: 'pointer',
                                                    fontSize: '0.85rem',
                                                    color: isSelected ? (isOptCorrect ? '#065f46' : '#991b1b') : '#334155',
                                                    fontWeight: isSelected ? 600 : 400,
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    gap: '10px',
                                                }}
                                            >
                                                <span>{opt.text}</span>
                                                {isSelected && (
                                                    isOptCorrect
                                                        ? <CheckIcon size={16} color="#059669" />
                                                        : <XIcon size={16} color="#dc2626" />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>

                                {picked !== null && (
                                    <div
                                        style={{
                                            background: isRight ? '#ecfdf5' : '#fef2f2',
                                            border: isRight ? '1px solid #a7f3d0' : '1px solid #fecaca',
                                            borderRadius: '10px',
                                            padding: '10px 14px',
                                            marginTop: '1rem',
                                            color: isRight ? '#065f46' : '#991b1b',
                                            fontSize: '0.82rem',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                        }}
                                    >
                                        {isRight ? <LightbulbIcon size={15} color="#059669" /> : <XIcon size={15} color="#dc2626" />}
                                        <span>{isRight ? currentQ.explanation : currentQ.wrongExplanation}</span>
                                    </div>
                                )}
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                                <button
                                    onClick={() => {
                                        if (quizIndex > 0) setQuizIndex(quizIndex - 1);
                                        else setStep(7);
                                    }}
                                    className="lab1-btn-outline"
                                >
                                    &larr; ย้อนกลับ
                                </button>

                                <span className="lab1-quiz-hint" style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                                    {currentQ.nextHint}
                                </span>

                                {quizIndex < 2 ? (
                                    <button onClick={() => setQuizIndex(quizIndex + 1)} className="lab1-btn-black">
                                        <span>ไปข้อ {quizIndex + 2}</span>
                                        <span>&rarr;</span>
                                    </button>
                                ) : (
                                    <button onClick={() => setQuizCompleted(true)} className="lab1-btn-black">
                                        <span>จบ Lab 1</span>
                                        <span>&rarr;</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })()}
            </main>

            {/* Desktop-only Fixed Bottom Footer for Step 4 (Mobile keeps inline buttons) */}
            {step === 4 && (
                <footer
                    className="lab1-desktop-only-step4-footer"
                    style={{
                        position: 'fixed',
                        bottom: 0,
                        left: 0,
                        right: 0,
                        background: '#ffffff',
                        borderTop: '1px solid #e2e8f0',
                        padding: '12px 24px',
                        zIndex: 50,
                    }}
                >
                    <div style={{ maxWidth: '1040px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                            <button onClick={() => setStep(3)} className="lab1-btn-outline">
                                &larr; ย้อนกลับ
                            </button>
                            <button onClick={replayArena} className="lab1-btn-outline">
                                <ResetIcon size={14} />
                                <span>เล่นใหม่</span>
                            </button>
                        </div>

                        <div>
                            {roundPhase === 'choosing' && (
                                <button onClick={handleConfirmChoice} disabled={isAnimating} className="lab1-btn-black">
                                    <span>{isAnimating ? 'กำลังให้เพื่อนตรวจสอบ...' : 'ยืนยัน · ให้เพื่อนหันกลับมา →'}</span>
                                </button>
                            )}
                            {roundPhase === 'answered' && (
                                <button onClick={handleAdvanceFromRound} className="lab1-btn-black">
                                    <span>
                                        {currentRound >= totalRounds
                                            ? 'ดูสรุปผลการทดสอบ →'
                                            : `รอบถัดไป (${currentRound + 1}/${totalRounds}) →`}
                                    </span>
                                </button>
                            )}
                            {roundPhase === 'rejected' && (
                                <button onClick={() => setStep(5)} className="lab1-btn-black">
                                    <span>ดูเฉลย &rarr;</span>
                                </button>
                            )}
                        </div>
                    </div>
                </footer>
            )}

            {/* Fixed Bottom Navigation Footer (shown on Steps 1-3, 5-7; Step 4 & Step 8 have inline CTAs matching Figma) */}
            {step !== 4 && step !== 8 && (
                <footer
                    className="lab1-footer"
                    style={{
                        position: 'fixed',
                        bottom: 0,
                        left: 0,
                        right: 0,
                        background: '#ffffff',
                        borderTop: '1px solid #e2e8f0',
                        padding: '12px 24px',
                        zIndex: 50,
                    }}
                >
                    {/* Desktop Footer */}
                    <div className="lab1-footer-inner lab1-desktop-footer" style={{ maxWidth: '1040px', margin: '0 auto', justifyContent: 'space-between', alignItems: 'center' }}>
                        <button
                            onClick={resetAll}
                            style={{ background: 'transparent', border: 'none', color: '#64748b', fontSize: '0.84rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        >
                            <ResetIcon size={14} color="#64748b" />
                            <span>รีเซ็ตแลป</span>
                        </button>

                        <div style={{ display: 'flex', gap: '10px' }}>
                            {step > 1 && (
                                <button onClick={() => setStep(step - 1)} className="lab1-btn-outline">
                                    &larr; ย้อนกลับ
                                </button>
                            )}
                            {step === 3 ? (
                                <button onClick={startGame} className="lab1-btn-black">
                                    <span>เริ่มรอบที่ 1</span>
                                    <span>&rarr;</span>
                                </button>
                            ) : (
                                <button onClick={() => setStep(step + 1)} className="lab1-btn-black">
                                    <span>
                                        {step === 1 && 'ต่อไป: วิธีเล่น'}
                                        {step === 2 && 'เข้าใจแล้ว เลือกโหมด'}
                                        {step === 5 && 'เฉลย: เพื่อนพูดจริงไหม?'}
                                        {step === 6 && 'แล้วใช้กับการเทรดยังไง?'}
                                        {step === 7 && 'ทำควิซปิดท้าย'}
                                    </span>
                                    <span>&rarr;</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Mobile Full-Width Black CTA Footer */}
                    <div className="lab1-mobile-footer">
                        {step === 3 ? (
                            <button onClick={startGame} className="lab1-btn-black" style={{ width: '100%', padding: '12px 20px' }}>
                                <span>เริ่มรอบที่ 1 &rarr;</span>
                            </button>
                        ) : (
                            <button onClick={() => setStep(step + 1)} className="lab1-btn-black" style={{ width: '100%', padding: '12px 20px' }}>
                                <span>
                                    {step === 1 && 'ต่อไป: วิธีเล่น →'}
                                    {step === 2 && 'เข้าใจแล้ว เลือกโหมด →'}
                                    {step === 5 && 'เฉลย: เพื่อนพูดจริงไหม? →'}
                                    {step === 6 && 'แล้วใช้กับการเทรดยังไง? →'}
                                    {step === 7 && 'ทำควิซปิดท้าย →'}
                                </span>
                            </button>
                        )}
                    </div>
                </footer>
            )}
        </div>
    );
}
