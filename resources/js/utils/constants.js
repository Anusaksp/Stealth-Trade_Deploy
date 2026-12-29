export const PROVINCES = ('กรุงเทพมหานคร กระบี่ กาญจนบุรี กาฬสินธุ์ กำแพงเพชร ขอนแก่น จันทบุรี ฉะเชิงเทรา ชลบุรี ชัยนาท ชัยภูมิ ชุมพร เชียงราย เชียงใหม่ ตรัง ตราด ตาก นครนายก นครปฐม นครพนม นครราชสีมา นครศรีธรรมราช นครสวรรค์ นนทบุรี นราธิวาส น่าน บึงกาฬ บุรีรัมย์ ปทุมธานี ประจวบคีรีขันธ์ ปราจีนบุรี ปัตตานี พระนครศรีอยุธยา พะเยา พังงา พัทลุง พิจิตร พิษณุโลก เพชรบุรี เพชรบูรณ์ แพร่ ภูเก็ต มหาสารคาม มุกดาหาร แม่ฮ่องสอน ยโสธร ยะลา ร้อยเอ็ด ระนอง ระยอง ราชบุรี ลพบุรี ลำปาง ลำพูน เลย ศรีสะเกษ สกลนคร สงขลา สตูล สมุทรปราการ สมุทรสงคราม สมุทรสาคร สระแก้ว สระบุรี สิงห์บุรี สุโขทัย สุพรรณบุรี สุราษฎร์ธานี สุรินทร์ หนองคาย หนองบัวลำภู อ่างทอง อำนาจเจริญ อุดรธานี อุตรดิตถ์ อุทัยธานี อุบลราชธานี').split(' ');

export const ANGLES = [
    { key: 'front', label: 'ด้านหน้า', short: 'หน้า' },
    { key: 'back', label: 'ด้านหลัง', short: 'หลัง' },
    { key: 'left', label: 'ด้านซ้าย', short: 'ซ้าย' },
    { key: 'right', label: 'ด้านขวา', short: 'ขวา' },
];
// มุมที่ถ่ายเพิ่มได้ และ "ตำหนิ" จากคำขอรุ่นเก่า
const EXTRA = { top: 'บน', bottom: 'ล่าง', defect: 'ตำหนิ' };
export const angleLabel = (key) => ANGLES.find((a) => a.key === key)?.short ?? EXTRA[key] ?? key?.replace('shot', 'รูป ');
/** เช่น "4/4 ด้าน" หรือ "4/4 ด้าน · เพิ่ม 2" */
export const sidesText = (photos) => {
    const sides = photos.filter((p) => ANGLES.some((a) => a.key === p.angle)).length;
    return `${sides}/4 ด้าน${photos.length > sides ? ` · เพิ่ม ${photos.length - sides}` : ''}`;
};

export const baht = (n) => '฿' + Number(n ?? 0).toLocaleString('th-TH', { maximumFractionDigits: 2 });
export const num = (n) => Number(n ?? 0).toLocaleString('th-TH', { maximumFractionDigits: 2 });
export const day = (iso) => (iso ? new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) : '-');
export const clock = (iso) => (iso ? new Date(iso).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : '');
export const dayTime = (iso) => (iso ? `${day(iso)} · ${clock(iso)}` : '-');
export const ago = (iso) => {
    const min = Math.floor((Date.now() - new Date(iso)) / 60000);
    if (min < 1) return 'เมื่อสักครู่';
    if (min < 60) return `${min} นาทีที่แล้ว`;
    if (min < 1440) return `${Math.floor(min / 60)} ชั่วโมงที่แล้ว`;
    if (min < 2880) return `เมื่อวาน ${clock(iso)}`;
    return day(iso);
};
/** เวลาที่เหลือ เช่น "4 ชม. 52 นาที" */
export const remaining = (iso) => {
    const min = Math.max(0, Math.ceil((new Date(iso) - Date.now()) / 60000));
    return min >= 60 ? `${Math.floor(min / 60)} ชม. ${min % 60} นาที` : `${min} นาที`;
};
