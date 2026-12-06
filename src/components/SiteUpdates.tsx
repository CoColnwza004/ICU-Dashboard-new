import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { fmtDateShort } from '../lib/date';
import { useStore } from '../lib/store';
import { SITE_UPDATES, useSiteUpdates, visibleItems, type SiteUpdate } from '../lib/updates';
import { Button, Modal } from './ui';

const PREVIEW = 3;

function Items({ u, isStaff, limit }: { u: SiteUpdate; isStaff: boolean; limit?: number }) {
  const items = visibleItems(u, isStaff);
  return (
    <ul className="space-y-1.5">
      {items.slice(0, limit ?? items.length).map((i) => (
        <li key={i.text} className="flex gap-2 text-[13px] leading-relaxed text-ink-2">
          <span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent" />
          <span>
            {i.text}
            {i.staff && <span className="ml-1 text-[11px] text-ink-3">(เจ้าหน้าที่)</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** การ์ดแจ้ง “อัปเดตเว็บไซต์” มุมล่างของจอ — อยู่ 3 วันแล้วหายเอง หรือกด “รับทราบ” */
export function SiteUpdateNotice() {
  const { isStaff } = useStore();
  const { active, dismiss, daysLeft } = useSiteUpdates(isStaff);
  const [all, setAll] = useState(false);
  const u = active[0];
  if (!u) return null;
  const items = visibleItems(u, isStaff);
  const more = items.length - PREVIEW + active.slice(1).reduce((n, x) => n + visibleItems(x, isStaff).length, 0);

  return (
    <>
      <aside
        aria-label="อัปเดตเว็บไซต์"
        className="glass glass-strong animate-rise fixed right-3 bottom-[calc(max(12px,env(safe-area-inset-bottom))+68px)] left-3 z-30 mx-auto max-w-[400px] rounded-[22px] p-4 shadow-[var(--shadow-float)] md:right-6 md:bottom-6 md:left-auto md:mx-0 md:w-[380px]"
      >
        <div className="mb-2 flex items-start gap-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent/12 text-accent">
            <Sparkles className="size-[18px]" strokeWidth={1.9} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium tracking-wide text-accent">อัปเดตเว็บไซต์ · {fmtDateShort(u.date)}</p>
            <p className="text-[15px] leading-snug font-semibold text-ink">{u.title}</p>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="ปิดประกาศ"
            className="-mt-1 -mr-1 inline-flex size-8 shrink-0 items-center justify-center rounded-full text-ink-3 hover:bg-fill hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>
        {/* มือถือ: แสดงข้อแรกข้อเดียว ไม่บังจอ */}
        <div className="max-md:[&_li:nth-child(n+2)]:hidden">
          <Items u={u} isStaff={isStaff} limit={PREVIEW} />
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-[11px] text-ink-3">ประกาศนี้จะหายไปเองใน {daysLeft} วัน</span>
          <div className="flex gap-1.5">
            {(more > 0 || items.length > 1) && (
              <Button size="sm" variant="ghost" onClick={() => setAll(true)} className={more > 0 ? undefined : 'md:hidden'}>
                ดูทั้งหมด
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={dismiss}>
              รับทราบ
            </Button>
          </div>
        </div>
      </aside>
      <UpdatesModal open={all} onClose={() => setAll(false)} />
    </>
  );
}

/** รายการอัปเดตทั้งหมด (ใหม่สุดก่อน) */
export function UpdatesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { isStaff } = useStore();
  const list = SITE_UPDATES.filter((u) => visibleItems(u, isStaff).length);
  return (
    <Modal open={open} onClose={onClose} title="ประวัติการอัปเดตเว็บไซต์" subtitle="สิ่งที่เพิ่มหรือเปลี่ยนในเว็บไซต์ ICU Smart Center">
      <div className="space-y-6">
        {list.map((u) => (
          <section key={u.id}>
            <p className="text-[12px] text-ink-3">{fmtDateShort(u.date)} {Number(u.date.slice(0, 4)) + 543}</p>
            <h3 className="mb-2 text-[15px] font-semibold text-ink">{u.title}</h3>
            <Items u={u} isStaff={isStaff} />
          </section>
        ))}
        {!isStaff && <p className="text-[12px] text-ink-3">เจ้าหน้าที่ที่เข้าสู่ระบบจะเห็นรายละเอียดของเครื่องมือแก้ไขเพิ่มเติม</p>}
      </div>
    </Modal>
  );
}

/** ลิงก์ท้ายหน้า → เปิดประวัติการอัปเดต */
export function UpdatesLink() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="hover:text-ink hover:underline">
        ประวัติการอัปเดตเว็บไซต์
      </button>
      <UpdatesModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
