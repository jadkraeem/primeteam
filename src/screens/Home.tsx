// الرئيسية: الدوام (بدء وإنهاء مع عدّاد)، مهامي الآن (نداءات الطاولات أو فتح لوحة العمل)، وجدول أسبوعي.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, BellRing, CheckCheck, CalendarDays, Check, Clock, ExternalLink, Lock, LogIn, LogOut, ShieldAlert } from 'lucide-react';
import {
  CALL_NAME, DAYS, fmtHM, fmtTime, isPanel, openExternal, PANEL_URL, pushEnable, pushOn, pushSupported, rpc, todayDow, WEEK,
  type CallKind, type Work,
} from '../lib/api';
import { beep, type Rules } from '../lib/door';
import { toast } from '../ui';
import { PayCard } from './Gate';

const elapsed = (from: string, now: number) => {
  const s = Math.max(0, Math.floor((now - new Date(from).getTime()) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};
function useNow(ms: number) {
  const [n, setN] = useState(Date.now);
  useEffect(() => { const t = setInterval(() => setN(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return n;
}

// ---------- بطاقة الدوام ----------
function Shift({ w, reload }: { w: Work; reload: () => void }) {
  const d = w.duty!;
  const now = useNow(15000);
  const [busy, setBusy] = useState(false);
  const inShift = !!d.clocked_in;
  const shift = d.shift && new Date(d.shift.s).getTime() - now < 18 * 3600e3 ? d.shift : null;

  async function clock() {
    setBusy(true);
    try {
      const r = await rpc<{ in: boolean; late_min?: number }>('team_clock', { p_cafe: w.id, p_in: !inShift });
      if (r.in) toast(r.late_min && r.late_min > 15 ? `بدأ دوامك. تأخرت ${r.late_min} دقيقة.` : 'بدأ دوامك. يوماً موفقاً.');
      else toast('انتهى دوامك. شكراً لجهدك.');
      reload();
    } catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  }

  if (d.suspended) return (
    <section className="shift is-locked">
      <ShieldAlert size={28} aria-hidden />
      <div><b>حسابك موقوف في هذا المكان</b><p>تواصل مع الإدارة لإعادة تفعيله.</p></div>
    </section>
  );
  return (
    <section className={`shift${inShift ? ' is-on' : ''}`}>
      <div className="shift-top">
        <span className="shift-state"><span className="dot" />{inShift ? 'في الدوام' : 'خارج الدوام'}</span>
        {d.override_until && <span className="chip">سماح حتى {fmtTime(d.override_until)}</span>}
      </div>
      {inShift
        ? <><div className="timer num" aria-label="مدة الدوام">{elapsed(d.clocked_in!, now)}</div><p className="shift-sub">بدأت الساعة {fmtTime(d.clocked_in!)}</p></>
        : <><div className="shift-next">{shift ? `${fmtTime(shift.s)} – ${fmtTime(shift.e)}` : 'لا دوام قريب'}</div><p className="shift-sub">{shift ? (new Date(shift.s).getTime() <= now ? 'دوامك الآن' : 'دوامك القادم') : 'جدولك في الأسفل'}</p></>}
      <button className={`btn btn-wide ${inShift ? 'btn-ghost-on' : 'btn-on-brand'}`} onClick={clock} disabled={busy}>
        {inShift ? <LogOut size={20} aria-hidden /> : <LogIn size={20} aria-hidden />}
        {busy ? 'لحظة…' : inShift ? 'إنهاء الدوام' : 'بدء الدوام'}
      </button>
      {!inShift && <p className="shift-note">التأخير يُحسب بعد مرور ربع ساعة من بداية الدوام، ولا يُخصم شيء إلا بموافقة الإدارة.</p>}
    </section>
  );
}

// ---------- نداءات الطاولات ----------
interface Call { id: number; table_label: string; kind: CallKind; at: string; done_at: string | null; by: string | null; seen?: boolean; seen_by?: string | null }
function Calls({ w }: { w: Work }) {
  const [list, setList] = useState<Call[] | null>(null);
  const now = useNow(20000);
  const known = useRef<Set<number> | null>(null);
  const load = useCallback(() => rpc<{ calls: Call[] }>('calls_list', { p_cafe: w.id }).then((r) => {
    const ids = r.calls.filter((c) => !c.done_at).map((c) => c.id);
    if (known.current && ids.some((i) => !known.current!.has(i))) { beep(2); navigator.vibrate?.([200, 100, 200]); }
    known.current = new Set(ids);
    setList(r.calls);
  }).catch(() => undefined), [w.id]);
  useEffect(() => {
    load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 8000);
    const v = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', v);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); };
  }, [load]);
  async function done(c: Call) {
    setList((l) => l?.map((x) => (x.id === c.id ? { ...x, done_at: new Date().toISOString() } : x)) ?? null);
    try { await rpc('call_done', { p_cafe: w.id, p_id: c.id }); load(); } catch (e) { toast((e as Error).message, true); load(); }
  }
  /** «استلمت»: يتوقف التذكير عند الجميع، ويبقى النداء ظاهراً حتى «تمّ» */
  async function seen(c: Call) {
    setList((l) => l?.map((x) => (x.id === c.id ? { ...x, seen: true, seen_by: w.member_name } : x)) ?? null);
    try { await rpc('call_seen', { p_cafe: w.id, p_id: c.id }); } catch (e) { toast((e as Error).message, true); load(); }
  }
  const open = list?.filter((c) => !c.done_at) ?? [];
  const ago = (t: string) => { const m = Math.floor((now - new Date(t).getTime()) / 60000); return m < 1 ? 'الآن' : `منذ ${m} د`; };
  return (
    <section className="card">
      <h2 className="card-title"><BellRing size={18} aria-hidden /> نداءات الطاولات {open.length > 0 && <span className="count num">{open.length}</span>}</h2>
      <p className="muted small">يصلك: {w.calls.map((k) => CALL_NAME[k]).join('، ')}</p>
      {list === null ? <p className="muted">جارٍ التحميل…</p> : open.length === 0 ? <p className="empty">لا نداءات الآن.</p> : (
        <ul className="calls">
          {open.map((c) => (
            <li key={c.id} className={`call k-${c.kind}${c.seen ? ' is-seen' : ''}`}>
              <div><b>{c.table_label}</b><span>{CALL_NAME[c.kind]} · {ago(c.at)}{c.seen && c.seen_by ? ` · استلمه ${c.seen_by}` : ''}</span></div>
              {c.seen ? <button className="btn btn-brand btn-sm" onClick={() => done(c)}><Check size={16} aria-hidden /> تمّ</button>
                : <button className="btn btn-brand btn-sm" onClick={() => seen(c)}><CheckCheck size={16} aria-hidden /> استلمت</button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------- أداة العمل: مشروع خاص أو لوحة العمل ----------
function Tools({ w }: { w: Work }) {
  const [busy, setBusy] = useState(false);
  const locked = !!w.duty && w.duty.enforce && !w.duty.on && !w.boss;
  if (!w.external && !isPanel(w.role)) return null;
  async function go() {
    if (w.external) {
      setBusy(true);
      try { await openExternal(w.external); } catch (e) { toast((e as Error).message, true); setBusy(false); }
    } else location.href = PANEL_URL;
  }
  return (
    <section className="card tool">
      <div>
        <h2 className="card-title"><ExternalLink size={18} aria-hidden /> أدوات عملك</h2>
        <p className="muted small">{locked ? 'تُفتح أدوات العمل في وقت دوامك فقط، أو بسماح من الإدارة.' : `تفتح ${w.external ? w.name : 'لوحة العمل'} بحسابك مباشرة.`}</p>
      </div>
      <button className="btn btn-brand" onClick={go} disabled={busy || locked}>{locked ? <Lock size={18} aria-hidden /> : <ExternalLink size={18} aria-hidden />} {busy ? 'لحظة…' : w.external ? `فتح ${w.name}` : 'فتح لوحة العمل'}</button>
    </section>
  );
}

// ---------- جدول الأسبوع ----------
export function Week({ w }: { w: Work }) {
  const s = w.duty?.schedule || {};
  const today = todayDow();
  const any = Object.values(s).some((x) => x?.length);
  return (
    <section className="card">
      <h2 className="card-title"><CalendarDays size={18} aria-hidden /> جدول دوامي</h2>
      {!any ? <p className="empty">لم تحدد الإدارة جدول دوامك بعد.</p> : (
        <ul className="week">
          {WEEK.map((d) => (
            <li key={d} className={d === today ? 'is-today' : ''}>
              <span>{DAYS[d]}</span>
              <span className="num">{s[d]?.length ? s[d].map(([a, b]) => `${fmtHM(a)} – ${fmtHM(b)}`).join(' و ') : <em>عطلة</em>}</span>
            </li>
          ))}
        </ul>
      )}
      {w.duty?.enforce && <p className="muted small"><Clock size={14} aria-hidden /> يمكنك بدء الدوام قبل موعدك بساعة على الأكثر.</p>}
    </section>
  );
}

// ---------- تنبيه تفعيل الإشعارات ----------
function PushNudge({ boss }: { boss: boolean }) {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => { if (pushSupported()) pushOn().then(setOn).catch(() => setOn(false)); }, []);
  if (on !== false) return null;
  return (
    <section className="card nudge">
      <Bell size={22} aria-hidden />
      <div><b>فعّل الإشعارات</b><p className="muted small">تصلك النداءات وتذكير الدوام حتى والتطبيق مغلق.</p></div>
      <button className="btn btn-brand btn-sm" onClick={() => pushEnable(boss).then(() => { setOn(true); toast('تم تفعيل الإشعارات.'); }).catch((e) => toast((e as Error).message, true))}>تفعيل</button>
    </section>
  );
}

export default function Home({ w, rules, reload }: { w: Work; rules: Rules; reload: () => void }) {
  return (
    <div className="stack">
      {w.duty && <Shift w={w} reload={reload} />}
      {w.role === 'owner' && <section className="card"><p className="muted">أنت مالك هذا المكان. تابع فريقك من تبويب «الفريق».</p></section>}
      {w.calls.length > 0 && <Calls w={w} />}
      <Tools w={w} />
      <PushNudge boss={w.boss} />
      {w.duty && <Week w={w} />}
      {rules.pay && <PayCard p={rules.pay} />}
    </div>
  );
}
