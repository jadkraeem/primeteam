// باب العمل: الشاشة المقفلة بالرمز أو البصمة، وتفعيل الإشعارات الإلزامي، وشاشة «خارج الشبكة أو الدوام»، وبطاقة الراتب.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { BellRing, CalendarClock, Fingerprint, LockKeyhole, LogOut, RefreshCw, Wallet, WifiOff } from 'lucide-react';
import { fmtDay, fmtTime, pushEnable, rpc, signOut, type Work } from '../lib/api';
import { bioError, bioLogin, bioMine, bioReady, closeApp, payDate, unlock, type Pay } from '../lib/door';
import { Credit, PlaceMark } from '../ui';

/** زر البصمة: يظهر فقط إن كانت مفعّلة على هذا الجهاز */
export function BioButton({ uid, label, auto, onDone, onErr }: { uid?: string; label: string; auto?: boolean; onDone: () => void; onErr: (m: string) => void }) {
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const once = useRef(false);
  async function go() {
    setBusy(true); onErr('');
    try { await bioLogin(uid); onDone(); } catch (e) { onErr(bioError(e)); setBusy(false); }
  }
  useEffect(() => {
    if (!bioMine(uid)) return;
    let live = true;
    bioReady().then((yes) => { if (!live || !yes) return; setOk(true); if (auto && !once.current) { once.current = true; void go(); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);
  return ok ? <button className="btn btn-ghost btn-wide bio-btn" type="button" onClick={go} disabled={busy}><Fingerprint size={20} aria-hidden /> {busy ? 'لحظة…' : label}</button> : null;
}

const Box = ({ w, children }: { w: Work; children: ReactNode }) => (
  <div className="auth"><div className="auth-card gate"><PlaceMark w={w} size={52} />{children}</div><Credit /></div>
);

/** فتح التطبيق بالرمز السري أو البصمة */
export function Locked({ w, uid, native, onOpen, onOut }: { w: Work; uid: string; native: boolean; onOpen: () => void; onOut: () => void }) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(pin)) { setErr('الرمز السري من 4 إلى 6 أرقام.'); return; }
    setBusy(true); setErr('');
    try {
      if (await rpc<boolean>('team_pin_ok', { p_pin: pin })) { unlock(uid); onOpen(); return; }
      setErr('الرمز السري غير صحيح.'); setPin('');
    } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  }
  return (
    <Box w={w}>
      <h1>أهلاً {w.member_name || ''}</h1>
      <p className="muted">اكتب رمزك السري لفتح التطبيق.</p>
      <form onSubmit={submit} noValidate>
        <label className="field"><span><LockKeyhole size={14} aria-hidden /> الرمز السري</span>
          <input className="input pin" type="password" inputMode="numeric" dir="ltr" maxLength={6} autoFocus autoComplete="current-password" value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setErr(''); }} /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn btn-brand btn-wide" disabled={busy}>{busy ? 'لحظة…' : 'فتح'}</button>
      </form>
      <BioButton uid={uid} label="فتح بالبصمة" auto={native} onDone={onOpen} onErr={setErr} />
      <button className="btn btn-ghost btn-sm" onClick={() => signOut().then(onOut)}><LogOut size={16} aria-hidden /> خروج</button>
    </Box>
  );
}

/** الإدارة تطلب تفعيل الإشعارات قبل المتابعة */
export function PushMust({ w, onOpen, onOut }: { w: Work; onOpen: () => void; onOut: () => void }) {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Box w={w}>
      <h1>فعّل الإشعارات للمتابعة</h1>
      <p className="muted">طلبت الإدارة تفعيل الإشعارات، حتى تصلك النداءات والطلبات ومواعيد الدوام.</p>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn btn-brand btn-wide" disabled={busy} onClick={() => { setBusy(true); setErr(''); pushEnable(w.boss).then(onOpen, (e) => { setErr((e as Error).message); setBusy(false); }); }}><BellRing size={18} aria-hidden /> {busy ? 'لحظة…' : 'تفعيل الإشعارات'}</button>
      <button className="btn btn-ghost btn-sm" onClick={() => signOut().then(onOut)}><LogOut size={16} aria-hidden /> خروج</button>
    </Box>
  );
}

// ---------- الراتب ----------
const NUM = new Intl.NumberFormat('en-US');
const money = (n: number) => `${NUM.format(n)} ل.س`;
const LABEL = { monthly: 'الراتب الشهري', weekly: 'الأجر الأسبوعي', daily: 'الأجر اليومي' };
const KIND: Record<string, string> = { salary: 'راتب', advance: 'سلفة', bonus: 'مكافأة', deduction: 'خصم' };
const Line = ({ k, v, cls = '' }: { k: string; v: string; cls?: string }) => <li className={cls}><span>{k}</span><b className="num">{v}</b></li>;
export function PayCard({ p }: { p: Pay }) {
  const due = payDate(p);
  const day = due.date === p.today ? 'اليوم' : fmtDay(`${due.date}T12:00:00+03:00`);
  return (
    <section className="card">
      <h2 className="card-title"><Wallet size={18} aria-hidden /> راتبي</h2>
      <ul className="pay">
        <Line k={LABEL[p.pay_period]} v={money(p.salary)} />
        {p.bonus > 0 && <Line k="مكافآت" v={`+ ${money(p.bonus)}`} />}
        {p.deduction > 0 && <Line k="خصومات" v={`− ${money(p.deduction)}`} />}
        {p.advance > 0 && <Line k="سلف" v={`− ${money(p.advance)}`} />}
        {p.paid_salary > 0 && <Line k="المدفوع" v={`− ${money(p.paid_salary)}`} />}
        <Line k="الباقي لك" v={money(p.left)} cls="is-total" />
        <Line k={due.late ? 'مستحق منذ' : 'موعد القبض'} v={day} cls={due.late ? 'is-late' : ''} />
      </ul>
      {p.last.length > 0 && (
        <details className="more"><summary>آخر الحركات</summary>
          <ul className="pay">{p.last.map((x) => <Line key={x.at} k={`${KIND[x.kind] || x.kind} · ${fmtDay(x.at)}`} v={money(x.amount)} />)}</ul>
        </details>
      )}
    </section>
  );
}

// ---------- خارج الشبكة أو خارج الدوام ----------
export function Closed({ w, ended, reload, children }: { w: Work; ended: boolean; reload: () => Promise<unknown> | void; children?: ReactNode }) {
  const net = w.duty!.door === 'network', s = w.duty!.shift;
  const [busy, setBusy] = useState(false);
  // بعد نهاية الدوام يُغلق تطبيق أندرويد وحده بعد ربع دقيقة
  useEffect(() => { if (!ended || net) return; const t = setTimeout(closeApp, 15000); return () => clearTimeout(t); }, [ended, net]);
  return (
    <div className="stack">
      <section className="card closed">
        <span className="closed-ico">{net ? <WifiOff size={26} aria-hidden /> : <CalendarClock size={26} aria-hidden />}</span>
        <h1>{net ? 'اتصل بشبكة المحل' : ended ? 'انتهى دوامك' : 'خارج وقت الدوام'}</h1>
        <p className="muted">{net ? 'يعمل التطبيق من شبكة الواي فاي في المحل فقط. أوقف بيانات الجوال والـVPN، ثم أعد المحاولة.'
          : ended ? 'شكراً لجهدك. يفتح التطبيق من جديد قبل دوامك القادم بنصف ساعة.' : 'يفتح التطبيق قبل دوامك بنصف ساعة. للدخول الآن اطلب سماحاً من الإدارة.'}</p>
        {!net && s && <p><b>دوامك القادم: {fmtDay(s.s)}، {fmtTime(s.s)} – {fmtTime(s.e)}</b></p>}
        <button className="btn btn-brand" disabled={busy} onClick={async () => { setBusy(true); await reload(); setBusy(false); }}><RefreshCw size={18} aria-hidden /> {busy ? 'لحظة…' : 'إعادة المحاولة'}</button>
      </section>
      {children}
    </div>
  );
}
