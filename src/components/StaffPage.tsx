import { Camera, Clock3, LayoutList, Network, Search, Trash2, UserPlus } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Staff, StaffGroup } from '../types';
import { deleteStaff, nextStaffId, saveStaff } from '../lib/logic';
import { fmtDateShort, todayKey } from '../lib/date';
import { daysInMonth, joinName, NAME_PREFIXES, realName, splitName, tempEnded, tempPeriod, type NameParts } from '../lib/roster';
import { sheetLink } from '../lib/sheetApi';
import { useStore } from '../lib/store';
import { Avatar } from './Avatar';
import { OrgChart, useActiveStaff, useTempStaff, useTodayDuty } from './OrgChart';
import { Button, cx, Empty, Modal, PageHero, Segmented, Switch, selectAll, toWhole } from './ui';

export const STAFF_GROUPS: StaffGroup[] = ['แพทย์', 'พยาบาล', 'ผู้ช่วยพยาบาล', 'พนักงานช่วยเหลือคนไข้', 'อื่นๆ'];

type Mode = 'org' | 'list';

export function StaffPage({ startNew, onStarted }: { startNew?: boolean; onStarted?: () => void }) {
  const { data, meta, isStaff } = useStore();
  const [mode, setMode] = useState<Mode>('org');
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<'all' | StaffGroup>('all');
  const [editing, setEditing] = useState<Staff | 'new' | null>(null);
  const [bossFor, setBossFor] = useState('');
  const [preset, setPreset] = useState<Partial<Staff> | undefined>();
  const [removing, setRemoving] = useState<Staff | null>(null);
  const duty = useTodayDuty();
  const open = isStaff ? setEditing : undefined;
  const addUnder = isStaff
    ? (b: Staff) => {
        setBossFor(b.id);
        setPreset(undefined);
        setEditing('new');
      }
    : undefined;
  const addNew = () => {
    setBossFor('');
    setPreset(undefined);
    setEditing('new');
  };
  const addTemp = () => {
    setBossFor('');
    setPreset(tempPreset(todayKey().slice(0, 7)));
    setEditing('new');
  };

  useEffect(() => {
    if (!startNew) return;
    if (isStaff) addNew();
    onStarted?.();
  }, [startNew, isStaff, onStarted]);

  const active = useActiveStaff();
  const counts = STAFF_GROUPS.map((g) => ({ g, n: active.filter((s) => s.group === g).length })).filter((x) => x.n > 0);
  const list = active.filter(
    (s) =>
      (group === 'all' || s.group === group) &&
      (!q || `${s.name} ${s.nickname} ${s.position} ${s.skills.join(' ')}`.toLowerCase().includes(q.toLowerCase())),
  );
  const temps = useTempStaff();
  const inactive = isStaff ? data.staff.filter((s) => !s.active || tempEnded(s)) : [];

  return (
    <div className="space-y-10 sm:space-y-12">
      <PageHero
        eyebrow="บุคลากร"
        tone="#6250d6"
        title={mode === 'org' ? 'ผังบริหารงาน ICU' : 'ทีม ICU'}
        subtitle={`${active.length} คน${counts.map((c) => ` · ${c.g} ${c.n}`).join('')}`}
        actions={
          <>
            <Segmented<Mode>
              value={mode}
              onChange={setMode}
              label="รูปแบบการแสดง"
              options={[
                {
                  value: 'org',
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <Network className="size-3.5" /> ผังองค์กร
                    </span>
                  ),
                },
                {
                  value: 'list',
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <LayoutList className="size-3.5" /> รายชื่อ
                    </span>
                  ),
                },
              ]}
            />
            {isStaff && (
              <>
                <Button variant="secondary" onClick={addTemp}>
                  <Clock3 className="size-4" strokeWidth={1.8} />
                  เพิ่มบุคลากรชั่วคราว
                </Button>
                <Button variant="primary" onClick={addNew}>
                  <UserPlus className="size-4" strokeWidth={1.8} />
                  เพิ่มบุคลากร
                </Button>
              </>
            )}
          </>
        }
      />

      {active.length === 0 ? (
        <div className="card">
          <Empty title="ยังไม่มีรายชื่อบุคลากร">
            {isStaff ? 'กด “เพิ่มบุคลากร” หรือกรอกในแท็บ Staff ของ Google Sheet' : 'เจ้าหน้าที่จะเพิ่มรายชื่อบุคลากรที่นี่'}
            {meta?.spreadsheetUrl && (
              <>
                {' · '}
                <a className="link" href={sheetLink(meta, 'staff') ?? '#'} target="_blank" rel="noreferrer">
                  เปิดแท็บ Staff
                </a>
              </>
            )}
          </Empty>
        </div>
      ) : mode === 'org' ? (
        <section>
          <OrgChart staff={active} duty={duty} onOpen={open} onAdd={addUnder} onDelete={isStaff ? setRemoving : undefined} />
        </section>
      ) : (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-3" />
              <input className="field pl-10" placeholder="ค้นหาชื่อ ตำแหน่ง ความเชี่ยวชาญ" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <Segmented<'all' | StaffGroup>
              size="sm"
              value={group}
              onChange={setGroup}
              label="กลุ่มงาน"
              options={[{ value: 'all', label: 'ทั้งหมด' }, ...counts.map((c) => ({ value: c.g, label: c.g }))]}
            />
          </div>
          {list.length === 0 ? (
            <div className="card">
              <Empty title="ไม่พบรายชื่อที่ค้นหา" />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {list.map((s) => (
                <PersonCard key={s.id} s={s} duty={duty.get(s.id)} onOpen={open && (() => open(s))} />
              ))}
            </div>
          )}
        </section>
      )}

      {temps.length > 0 && (
        <section>
          <p className="eyebrow mb-1">บุคลากรชั่วคราว ({temps.length})</p>
          <p className="mb-4 text-[13px] text-ink-3">แสดงในตารางเวรเฉพาะช่วงที่ปฏิบัติงาน · ไม่อยู่ในผังองค์กร</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {temps.map((s) => (
              <TempCard key={s.id} s={s} duty={duty.get(s.id)} onOpen={open && (() => open(s))} />
            ))}
          </div>
        </section>
      )}

      {inactive.length > 0 && (
        <section>
          <p className="eyebrow mb-3">ไม่ใช้งาน / หมดช่วงแล้ว ({inactive.length})</p>
          <div className="flex flex-wrap gap-2">
            {inactive.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => open?.(s)}
                className="btn-glass inline-flex items-center gap-2 rounded-full py-1 pr-3.5 pl-1 text-[13px] text-ink-2 opacity-70 hover:opacity-100"
              >
                <Avatar staff={s} size={26} />
                {s.name}
                {s.temp && s.active && s.until && <span className="text-[11px] text-ink-3">· ชั่วคราว ถึง {fmtDateShort(s.until)}</span>}
              </button>
            ))}
          </div>
        </section>
      )}

      <StaffPanel value={editing} bossFor={bossFor} preset={preset} onClose={() => setEditing(null)} onDelete={(x) => setRemoving(x)} />
      <DeleteStaff person={removing} onClose={() => setRemoving(null)} onDone={() => setEditing(null)} />
    </div>
  );
}

/** ค่าเริ่มต้นของบุคลากรชั่วคราวที่เพิ่มในเดือน ym: วันนี้ (หรือวันที่ 1) ถึงสิ้นเดือน */
export const tempPreset = (ym: string): Partial<Staff> => {
  const today = todayKey();
  const from = today.slice(0, 7) === ym ? today : `${ym}-01`;
  return { temp: true, from, until: `${ym}-${String(daysInMonth(ym)).padStart(2, '0')}`, position: '' };
};

/** การ์ดบุคลากรชั่วคราว (แนวนอน) */
function TempCard({ s, duty, onOpen }: { s: Staff; duty?: string; onOpen?: () => void }) {
  const Tag = onOpen ? 'button' : 'div';
  return (
    <Tag
      {...(onOpen ? { type: 'button' as const, onClick: onOpen } : {})}
      className={cx('card flex w-full items-center gap-3.5 p-4 text-left', onOpen && 'transition-transform duration-500 ease-[var(--ease-liquid)] hover:-translate-y-0.5')}
    >
      <Avatar staff={s} size={52} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold">{s.name}</p>
        <p className="truncate text-[13px] text-ink-2">
          {s.nickname && <span>{s.nickname} · </span>}
          {s.position || s.group}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-ink-3">
          <span className="rounded-full bg-[#eb6834]/14 px-2 py-0.5 font-medium text-[#b8501f]">ชั่วคราว</span>
          {tempPeriod(s)}
          {duty && (
            <span>
              · วันนี้ <span className="font-medium text-ink-2">{duty}</span>
            </span>
          )}
        </p>
      </div>
    </Tag>
  );
}

function PersonCard({ s, duty, onOpen }: { s: Staff; duty?: string; onOpen?: () => void }) {
  const Tag = onOpen ? 'button' : 'div';
  return (
    <Tag
      {...(onOpen ? { type: 'button' as const, onClick: onOpen } : {})}
      className={cx(
        'card group flex flex-col items-center p-5 text-center',
        onOpen && 'transition-transform duration-500 ease-[var(--ease-liquid)] hover:-translate-y-1',
      )}
    >
      <Avatar staff={s} size={96} className="shadow-[0_8px_24px_-12px_rgb(20_30_60/0.45)]" />
      <p className="mt-4 w-full truncate text-[15px] font-semibold">{s.name}</p>
      <p className="w-full truncate text-[13px] text-ink-2">
        {s.nickname && <span>{s.nickname} · </span>}
        {s.position || s.group}
      </p>
      {s.skills.length > 0 && (
        <ul className="mt-3 flex flex-wrap justify-center gap-1">
          {s.skills.slice(0, 3).map((k) => (
            <li key={k} className="well rounded-full px-2 py-0.5 text-[10px] text-ink-2">
              {k}
            </li>
          ))}
        </ul>
      )}
      {duty && (
        <p className="mt-auto pt-3 text-[11px] text-ink-3">
          วันนี้: <span className="font-medium text-ink-2">{duty}</span>
        </p>
      )}
    </Tag>
  );
}

/* ------------------------------------------------------------------ */
/* แก้ไข / เพิ่มบุคลากร                                                  */
/* ------------------------------------------------------------------ */

/** ตัดรูปเป็นสี่เหลี่ยมจัตุรัสตรงกลาง ย่อเหลือ 400×400 แล้วบีบอัดเป็น JPEG */
const toSquareJpeg = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 400;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 400, 400);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('อ่านไฟล์รูปไม่ได้'));
    };
    img.src = url;
  });

const blankStaff = (id: string, order: number): Staff => ({
  id,
  name: '',
  nickname: '',
  position: '',
  group: 'พยาบาล',
  reportsTo: '',
  photo: '',
  skills: [],
  order,
  active: true,
});

/** ตำแหน่งที่ใช้บ่อย — พิมพ์ตำแหน่งใหม่เองได้ */
const COMMON_POSITIONS = [
  'หัวหน้าหอผู้ป่วย',
  'รองหัวหน้าหอผู้ป่วย',
  'หัวหน้าทีม',
  'พยาบาลวิชาชีพชำนาญการพิเศษ',
  'พยาบาลวิชาชีพชำนาญการ',
  'พยาบาลวิชาชีพปฏิบัติการ',
  'พยาบาลวิชาชีพ',
  'ผู้ช่วยพยาบาล',
  'พนักงานช่วยเหลือคนไข้',
  'แพทย์',
];

export function StaffPanel({
  value,
  bossFor = '',
  preset,
  onClose,
  onDelete,
}: {
  value: Staff | 'new' | null;
  bossFor?: string;
  /** ค่าเริ่มต้นเมื่อเพิ่มใหม่ เช่น บุคลากรชั่วคราว */
  preset?: Partial<Staff>;
  onClose: () => void;
  onDelete: (s: Staff) => void;
}) {
  const { data, commit, toast } = useStore();
  const [form, setForm] = useState<Staff>(blankStaff('S01', 1));
  const [skills, setSkills] = useState('');
  const [parts, setParts] = useState<NameParts>({ prefix: '', first: '', last: '' });
  const [photo, setPhoto] = useState<string | undefined>();
  const fileRef = useRef<HTMLInputElement>(null);
  const isNew = value === 'new';

  useEffect(() => {
    if (!value) return;
    const s =
      value === 'new'
        ? { ...blankStaff(nextStaffId(data.staff), Math.max(0, ...data.staff.map((x) => x.order)) + 1), reportsTo: bossFor, ...preset }
        : value;
    setForm(s);
    setParts(splitName(s.name));
    setSkills(s.skills.join(', '));
    setPhoto(undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const set = <K extends keyof Staff>(k: K, v: Staff[K]) => setForm((f) => ({ ...f, [k]: v }));
  /** แก้คำนำหน้า / ชื่อจริง / นามสกุล → รวมเป็น “ชื่อ-สกุล” ช่องเดียวในชีต */
  const setPart = (k: keyof NameParts, v: string) => {
    const next = { ...parts, [k]: v };
    setParts(next);
    set('name', joinName(next));
  };

  const pick = async (file?: File) => {
    if (!file) return;
    try {
      setPhoto(await toSquareJpeg(file));
    } catch (e) {
      toast(e instanceof Error ? e.message : 'อ่านไฟล์รูปไม่ได้', 'error');
    }
  };

  const badRange = !!form.temp && !!form.from && !!form.until && form.until < form.from;
  const save = () => {
    if (!parts.first.trim() || badRange) return;
    const s: Staff = {
      ...form,
      ...(form.temp ? { reportsTo: '' } : { from: '', until: '' }),
      name: joinName(parts),
      skills: skills
        .split(/[,،;]/)
        .map((x) => x.trim())
        .filter(Boolean),
    };
    void commit((d) => saveStaff(d, s, photo), `บันทึกข้อมูล ${s.nickname || s.name} แล้ว`);
    onClose();
  };

  const bosses = data.staff.filter((s) => s.active && !s.temp && s.id !== form.id);
  const positions = [...new Set([...data.staff.map((x) => x.position.trim()).filter(Boolean), ...COMMON_POSITIONS])];
  const boss = data.staff.find((b) => b.id === form.reportsTo);
  const preview: Staff = { ...form, photo: photo ?? form.photo };

  return (
    <Modal
      open={!!value}
      onClose={onClose}
      title={isNew ? (form.temp ? 'เพิ่มบุคลากรชั่วคราว' : 'เพิ่มบุคลากร') : realName(form.name) || 'บุคลากร'}
      subtitle={
        isNew
          ? form.temp
            ? 'เช่น ยืมตัวจากหน่วยอื่น / อัตราจ้างชั่วคราว · แสดงในตารางเวรเฉพาะช่วงที่ปฏิบัติงาน ไม่อยู่ในผังองค์กร'
            : boss
              ? `ลูกทีมของ ${boss.nickname || realName(boss.name)} · ชื่อและรูปจะแสดงในผังองค์กรและตารางเวร`
              : 'ชื่อและรูปจะแสดงในผังองค์กรและตารางเวร'
          : `รหัส ${form.id}${form.temp ? ' · บุคลากรชั่วคราว' : ''}`
      }
      footer={
        <>
          {value && value !== 'new' && (
            <Button variant="danger" className="mr-auto" onClick={() => onDelete(value)}>
              <Trash2 className="size-4" strokeWidth={1.8} />
              ลบ
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button variant="primary" onClick={save} disabled={!parts.first.trim() || badRange}>
            บันทึก
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[13px] text-ink-2">ประเภท</span>
          <Segmented<'perm' | 'temp'>
            size="sm"
            value={form.temp ? 'temp' : 'perm'}
            onChange={(v) =>
              setForm((f) =>
                v === 'temp'
                  ? { ...f, temp: true, ...(f.from || f.until ? {} : tempPreset(todayKey().slice(0, 7))), position: f.position }
                  : { ...f, temp: false },
              )
            }
            label="ประเภทบุคลากร"
            options={[
              { value: 'perm', label: 'ประจำ' },
              { value: 'temp', label: 'ชั่วคราว' },
            ]}
          />
        </div>
        {form.temp && (
          <div className="well space-y-2 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="เริ่มปฏิบัติงาน">
                <input type="date" className="field" value={form.from ?? ''} onChange={(e) => set('from', e.target.value)} />
              </Field>
              <Field label="ถึงวันที่ (เว้นว่าง = ไม่กำหนด)">
                <input type="date" className="field" value={form.until ?? ''} min={form.from || undefined} onChange={(e) => set('until', e.target.value)} />
              </Field>
            </div>
            <p className={cx('text-[12px]', badRange ? 'text-critical' : 'text-ink-3')}>
              {badRange ? 'วันสิ้นสุดต้องไม่ก่อนวันเริ่ม' : 'แสดงในตารางเวรเฉพาะเดือนในช่วงนี้ · พ้นช่วงแล้วจะย้ายไปอยู่ “หมดช่วงแล้ว” อัตโนมัติ'}
            </p>
          </div>
        )}
        <div className="flex items-center gap-5">
          <Avatar staff={preview} size={96} />
          <div className="space-y-2">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
            <Button variant="secondary" onClick={() => fileRef.current?.click()}>
              <Camera className="size-4" strokeWidth={1.8} />
              {preview.photo ? 'เปลี่ยนรูป' : 'เพิ่มรูป'}
            </Button>
            <p className="text-[12px] text-ink-3">ถ่ายรูปหรือเลือกจากเครื่อง · ระบบตัดเป็นสี่เหลี่ยมให้อัตโนมัติ</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-[120px_1fr_1fr]">
          <Field label="คำนำหน้า">
            <input
              className="field"
              list="name-prefixes"
              value={parts.prefix}
              onChange={(e) => setPart('prefix', e.target.value)}
              placeholder="นางสาว"
              autoComplete="honorific-prefix"
            />
            <datalist id="name-prefixes">
              {NAME_PREFIXES.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </Field>
          <Field label="ชื่อจริง *">
            <input
              className="field"
              value={parts.first}
              onChange={(e) => setPart('first', e.target.value)}
              placeholder="เช่น กมลวรรณ"
              autoComplete="given-name"
            />
          </Field>
          <Field label="นามสกุล">
            <input className="field" value={parts.last} onChange={(e) => setPart('last', e.target.value)} placeholder="เช่น ใจดี" autoComplete="family-name" />
          </Field>
        </div>
        {form.name && <p className="-mt-3 text-[12px] text-ink-3">แสดงในผังและตารางเวรเป็น “{form.name}”</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ชื่อเล่น">
            <input className="field" value={form.nickname} onChange={(e) => set('nickname', e.target.value)} />
          </Field>
          <Field label="ตำแหน่ง">
            <input
              className="field"
              list="staff-positions"
              value={form.position}
              onChange={(e) => set('position', e.target.value)}
              placeholder="เลือก หรือพิมพ์ตำแหน่งใหม่"
            />
            <datalist id="staff-positions">
              {positions.map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
          </Field>
          <Field label="กลุ่มงาน">
            <select className="field" value={form.group} onChange={(e) => set('group', e.target.value as StaffGroup)}>
              {STAFF_GROUPS.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </Field>
          {!form.temp && (
            <Field label="หัวหน้า (ใช้สร้างผังองค์กร)">
              <select className="field" value={form.reportsTo} onChange={(e) => set('reportsTo', e.target.value)}>
                <option value="">— บนสุดของผัง —</option>
                {bosses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nickname ? `${b.nickname} · ` : ''}
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="ลำดับการแสดง">
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              className="field"
              value={String(form.order)}
              {...selectAll}
              onChange={(e) => set('order', toWhole(e.target.value))}
            />
          </Field>
        </div>
        <Field label="ความเชี่ยวชาญ / ใบรับรอง (คั่นด้วยจุลภาค)">
          <input className="field" value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="เช่น ACLS, Infection control, CRRT" />
        </Field>
        <div className="well px-4">
          <Switch
            label="ปฏิบัติงานอยู่"
            hint={form.temp ? 'ปิดเมื่อจบงานก่อนกำหนด — จะซ่อนจากตารางเวร แต่ข้อมูลเดิมยังอยู่' : 'ปิดเมื่อย้าย/ลาออก — จะซ่อนจากผังและตารางเวร แต่ข้อมูลเดิมยังอยู่'}
            checked={form.active}
            onChange={(v) => set('active', v)}
          />
        </div>
      </div>
    </Modal>
  );
}

/** ยืนยันลบบุคลากรถาวร */
export function DeleteStaff({ person, onClose, onDone }: { person: Staff | null; onClose: () => void; onDone: () => void }) {
  const { data, commit } = useStore();
  const p = person;
  const team = p ? data.staff.filter((s) => s.reportsTo === p.id) : [];
  const boss = p ? data.staff.find((s) => s.id === p.reportsTo) : undefined;
  const remove = () => {
    if (!p) return;
    void commit((d) => deleteStaff(d, p.id), `ลบ ${p.nickname || realName(p.name)} ออกแล้ว`);
    onClose();
    onDone();
  };
  return (
    <Modal
      open={!!p}
      onClose={onClose}
      title="ลบบุคลากร"
      subtitle="ลบออกจากผังบริหาร รายชื่อ และตารางเวรตั้งแต่เดือนนี้ · ย้อนกลับไม่ได้"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button variant="danger" onClick={remove}>
            <Trash2 className="size-4" strokeWidth={1.8} />
            ยืนยันลบ
          </Button>
        </>
      }
    >
      {p && (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar staff={p} size={64} />
            <div>
              <p className="text-[17px] font-semibold">{p.name}</p>
              <p className="text-[13px] text-ink-3">
                {p.nickname ? `(${p.nickname}) · ` : ''}
                {p.position || p.group}
              </p>
            </div>
          </div>
          {team.length > 0 && (
            <p className="well px-4 py-3 text-[14px] text-ink-2">
              ลูกทีม {team.length} คน ({team.map((t) => t.nickname || realName(t.name)).join(', ')}) จะย้ายไปขึ้นกับ{' '}
              <span className="font-medium text-ink">{boss ? boss.nickname || realName(boss.name) : 'บนสุดของผัง'}</span>
            </p>
          )}
          <p className="text-[13px] text-ink-3">ตารางเวรของเดือนก่อน ๆ ยังเก็บไว้เป็นประวัติ · ถ้าแค่ย้าย/ลาออกชั่วคราว ใช้สวิตช์ “ปฏิบัติงานอยู่” แทน</p>
        </div>
      )}
    </Modal>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] text-ink-2">{label}</span>
      {children}
    </label>
  );
}
