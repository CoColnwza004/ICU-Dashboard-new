/**
 * ประกาศ “อัปเดตเว็บไซต์” — เพิ่มรายการใหม่ไว้บนสุดทุกครั้งที่ปล่อยฟีเจอร์ใหม่
 *
 * - แต่ละเครื่องเห็นการ์ดแจ้งเตือน {@link SHOW_DAYS} วัน นับจากครั้งแรกที่เปิดเว็บหลังอัปเดต
 *   (กด “รับทราบ” เพื่อซ่อนก่อนได้)
 * - รายการที่เก่ากว่า {@link MAX_AGE_DAYS} วันจะไม่แจ้งอีก (เครื่องที่เพิ่งเปิดครั้งแรกจะไม่เห็นข่าวเก่า)
 * - ข้อที่ `staff: true` แสดงเฉพาะเจ้าหน้าที่ที่เข้าสู่ระบบ
 * - ดูย้อนหลังได้ทุกเมื่อจากลิงก์ “ประวัติการอัปเดต” ท้ายหน้า
 */
import { useEffect, useMemo, useState } from 'react';
import { parseDateKey } from './date';

export type SiteUpdateItem = { text: string; staff?: boolean };
export type SiteUpdate = { id: string; date: string; title: string; items: SiteUpdateItem[] };

export const SHOW_DAYS = 3;
export const MAX_AGE_DAYS = 14;

export const SITE_UPDATES: SiteUpdate[] = [
  {
    id: '2026-12-07',
    date: '2026-12-07',
    title: 'Google Sheet ธีมสีฟ้า อ่านง่ายขึ้น',
    items: [
      { text: 'จัดรูปแบบ Google Sheet ใหม่ทุกแท็บ: หัวตารางสีฟ้า แถวสลับสี และสีตามสถานะเตียง / ระดับความรุนแรง / เหตุการณ์ / เวร', staff: true },
      { text: 'เว็บแจ้งเตือนเมื่อสคริปต์ใน Google Sheet ยังเป็นรุ่นเก่า (สาเหตุที่ข้อมูลบางช่องเด้งกลับหลังบันทึก) พร้อมวิธีอัปเดต', staff: true },
      { text: 'แก้ปัญหาข้อมูลที่เพิ่งบันทึกถูกค่าเก่าจากรอบดึงข้อมูลทับชั่วคราว', staff: true },
    ],
  },
  {
    id: '2026-12-06',
    date: '2026-12-06',
    title: 'ยอดยกมา–ยกไป และข้อมูลผู้ป่วยละเอียดขึ้น',
    items: [
      { text: 'สรุปรายเดือนตัดยอดสิ้นเดือนอัตโนมัติ: ผู้ป่วยที่ยังอยู่ข้ามเดือนแสดงเป็น “ยกไป” และในเดือนถัดไปเป็น “ยกมาจากเดือนก่อน”' },
      { text: 'ตารางเวรและหน้าบุคลากรแสดงบุคลากรชั่วคราวพร้อมช่วงวันที่ปฏิบัติงาน' },
      { text: 'เพิ่ม / แก้ไขบุคลากรชั่วคราว (ระบุวันเริ่ม–วันสิ้นสุด) ได้ในหน้าบุคลากรและตารางเวร', staff: true },
      { text: 'บันทึกชื่อ-นามสกุลผู้ป่วยและการวินิจฉัยได้ — เห็นเฉพาะเจ้าหน้าที่ที่เข้าสู่ระบบ', staff: true },
      { text: 'อายุพิมพ์เองพร้อมหน่วย ปี / เดือน / วัน · เด็กอายุต่ำกว่า 10 ปีระบุได้ เช่น 3 ปี 10 เดือน 10 วัน', staff: true },
      { text: 'ผู้ป่วยที่ยกไปแต่ยังไม่ทราบผล ระบุผลจำหน่ายย้อนหลังได้จากหน้าสรุปรายเดือน', staff: true },
    ],
  },
];

const KEY = 'icu.updates.v1';
const DAY = 86_400_000;
type Seen = { first: Record<string, number>; dismissed: string[] };

const read = (): Seen => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Seen> | null;
    return { first: v?.first ?? {}, dismissed: Array.isArray(v?.dismissed) ? v.dismissed : [] };
  } catch {
    return { first: {}, dismissed: [] };
  }
};
const write = (s: Seen) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* โหมดส่วนตัว / ปิดที่เก็บข้อมูล → แจ้งทุกครั้งที่เปิด ไม่เป็นไร */
  }
};

/** ข้อในประกาศที่ผู้ชมคนนี้เห็นได้ */
export const visibleItems = (u: SiteUpdate, isStaff: boolean) => u.items.filter((i) => isStaff || !i.staff);

/** ประกาศที่ยังอยู่ในช่วงแจ้งเตือนของเครื่องนี้ (ใหม่สุดก่อน) */
export function useSiteUpdates(isStaff: boolean) {
  const [seen, setSeen] = useState(read);
  const now = Date.now();
  const active = useMemo(
    () =>
      SITE_UPDATES.filter((u) => {
        if (seen.dismissed.includes(u.id)) return false;
        if (!visibleItems(u, isStaff).length) return false;
        if (now - parseDateKey(u.date).getTime() > MAX_AGE_DAYS * DAY) return false;
        const first = seen.first[u.id];
        return first === undefined || now - first < SHOW_DAYS * DAY;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seen, isStaff],
  );

  // เริ่มนับ 3 วันตั้งแต่ครั้งแรกที่เครื่องนี้เห็นประกาศ
  useEffect(() => {
    const fresh = active.filter((u) => seen.first[u.id] === undefined);
    if (!fresh.length) return;
    const next = { ...seen, first: { ...seen.first } };
    for (const u of fresh) next.first[u.id] = Date.now();
    write(next);
    setSeen(next);
  }, [active, seen]);

  const dismiss = () => {
    const next = { ...seen, dismissed: [...new Set([...seen.dismissed, ...active.map((u) => u.id)])] };
    write(next);
    setSeen(next);
  };

  /** วันที่เหลือก่อนประกาศหายเอง (ของประกาศล่าสุด) */
  const first = active[0] ? (seen.first[active[0].id] ?? now) : now;
  const daysLeft = Math.max(1, Math.ceil((first + SHOW_DAYS * DAY - now) / DAY));

  return { active, dismiss, daysLeft };
}
