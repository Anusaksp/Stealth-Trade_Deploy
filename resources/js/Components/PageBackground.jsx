/**
 * PageBackground
 * ──────────────────────────────────────────────────────────────
 * พื้นหลังขาว + Radial Gradient Blobs ใช้ร่วมกันทุกหน้า
 * - variant="default" : ชมพู/ม่วง (หน้าแรก, Lab, ZKP)
 * - variant="silver"  : เทาอ่อนเรียบ (หน้า Marketplace)
 * ──────────────────────────────────────────────────────────────
 */

const styles = {
    wrapper: {
        position: 'relative',
        minHeight: '100vh',
        overflowX: 'clip',
    },
    content: {
        position: 'relative',
        zIndex: 1,
    },
};

const WRAPPER_BGS = {
    default: '#fdfdfd',
    silver: '#f3f3f3',
};

const BACKDROP_BASE = {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '100vh',
    zIndex: 0,
    pointerEvents: 'none',
};

const BACKDROPS = {
    default: [
        'radial-gradient(ellipse 50% 70% at 100% 50%, #5A3282 0%, transparent 60%)',
        'radial-gradient(ellipse 50% 50% at 65% 65%, #FF96C8 0%, transparent 40%)',
        'radial-gradient(ellipse 60% 60% at 0% 20%, #eef2f5 0%, transparent 80%)',
    ].join(', '),
    silver: 'none',
};

export default function PageBackground({ children, className = '', style = {}, variant = 'default' }) {
    const wrapperBg = WRAPPER_BGS[variant] ?? WRAPPER_BGS.default;

    return (
        <div style={{ ...styles.wrapper, background: wrapperBg, ...style }} className={className}>
            <div
                style={{ ...BACKDROP_BASE, background: BACKDROPS[variant] ?? BACKDROPS.default }}
                aria-hidden="true"
            />
            <div style={styles.content}>
                {children}
            </div>
        </div>
    );
}
