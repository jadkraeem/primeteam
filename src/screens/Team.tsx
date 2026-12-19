// الفريق (للمالك والمدير): من في الدوام الآن، دعوة عامل جديد برمز ورابط، وضبط كل عامل (عمله، نداءاته، دوامه، إيقافه).
import { useCallback, useEffect, useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { BellRing, Copy, MessageCircle, Plus, Send, Timer, Trash2, UserCog, UserPlus, Users } from 'lucide-react';
import {
  APP_URL, CALL_NAME, DAYS, defaultCalls, fmtTime, ROLE, rpc, syncExternal, WEEK, WORKER_ROLES,
  type CallKind, type Schedule, type Work,
} from '../lib/api';
import { Sheet, toast } from '../ui';

interface Person {
  user_id: string; name: string; role: string; phone: string | null; email: string | null; job: string | null;
  tools: string[] | null; calls: CallKind[] | null; schedule: Schedule; enforce: boolean; override_until: string | null;
  suspended: boolean; on_duty: boolean; clocked_in: string | null; devices: number; mine: boolean; can_edit: boolean;
}
interface Invite { id: number; name: string; role: string; job: string | null; expires_at: string }
const ALL_CALLS: CallKind[] = ['waiter', 'bill', 'charcoal'];
// المشاريع الخاصة (مثل ديلي دوز) لا تعرف دوري «مجلى» و«عامل»
const rolesFor = (w: Work) => WORKER_ROLES.filter((r) => !w.external || (r !== 'dish' && r !== 'worker'));

// ---------- رمز QR ----------
function Qr({ text }: { text: string }) {
  const { n, d } = useMemo(() => {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return { n, d };
  }, [text]);
  return <svg className="qr" viewBox={`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label="رمز QR لرابط الدعوة"><rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" /><path d={d} fill="#111" /></svg>;
}

// ---------- اختيار النداءات ----------
function CallsPick({ value, onChange }: { value: CallKind[]; onChange: (v: CallKind[]) => void }) {
  return (
    <div className="checks">
      {ALL_CALLS.map((k) => (
        <label key={k} className={`check${value.includes(k) ? ' is-on' : ''}`}>
          <input type="checkbox" checked={value.includes(k)} onChange={() => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k])} />
          {CALL_NAME[k]}
        </label>
      ))}
    </div>
  );
}

// ---------- دعوة عامل جديد ----------
function InviteSheet({ w, onClose, onDone }: { w: Work; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState<string>(w.external ? 'waiter' : 'worker');
  const [job, setJob] = useState('');
  const [calls, setCalls] = useState<CallKind[]>(defaultCalls(w.external ? 'waiter' : 'worker'));
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ code: string; expires_at: string } | null>(null);
  const hasCalls = role !== 'kitchen';

  async function create() {
    if (name.trim().length < 2) { toast('اكتب اسم العامل.', true); return; }
    setBusy(true);
    try {
      const r = await rpc<{ id: number; code: string; expires_at: string }>('team_invite_create', { p_cafe: w.id, p_name: name.trim(), p_role: role, p_job: job.trim(), p_tools: null, p_schedule: {}, p_enforce: false });
      if (hasCalls) await rpc('team_invite_calls', { p_cafe: w.id, p_id: r.id, p_calls: calls }).catch(() => undefined);
      setMade(r); onDone();
    } catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  }
  if (made) {
    const code = `${made.code.slice(0, 4)}-${made.code.slice(4)}`;
    const url = `${APP_URL}join?c=${made.code}`;
    const msg = `أهلاً ${name.trim()}، هذه دعوتك للانضمام إلى فريق ${w.name} عبر تطبيق برايم تيم.\nافتح الرابط وسجّل برقمك ورمز سري تختاره:\n${url}\nرمز الدعوة: ${code} (صالح 48 ساعة ولمرة واحدة)`;
    return (
      <Sheet title="الدعوة جاهزة" onClose={onClose}>
        <div className="invite-done">
          <Qr text={url} />
          <div className="code-big num" dir="ltr">{code}</div>
          <p className="muted small center">صالحة 48 ساعة حتى {fmtTime(made.expires_at)}، ولمرة واحدة. يمسح العامل الرمز أو يفتح الرابط.</p>
          <div className="row">
            <a className="btn btn-brand" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener"><MessageCircle size={18} aria-hidden /> إرسال واتساب</a>
            <button className="btn btn-ghost" onClick={() => navigator.clipboard.writeText(msg).then(() => toast('نُسخت الدعوة.'), () => toast('تعذّر النسخ.', true))}><Copy size={18} aria-hidden /> نسخ</button>
          </div>
        </div>
      </Sheet>
    );
  }
  return (
    <Sheet title="دعوة عامل جديد" onClose={onClose}>
      <label className="field"><span>اسم العامل</span><input className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <div className="field"><span>عمله</span>
        <div className="roles">
          {rolesFor(w).map((r) => (
            <button key={r} type="button" className={`role${role === r ? ' is-on' : ''}`} aria-pressed={role === r} onClick={() => { setRole(r); setCalls(defaultCalls(r)); }}>{ROLE[r]}</button>
          ))}
        </div>
      </div>
      <label className="field"><span>وصف إضافي (اختياري)</span><input className="input" maxLength={40} placeholder="مثل: الوردية المسائية" value={job} onChange={(e) => setJob(e.target.value)} /></label>
      {hasCalls && <div className="field"><span>النداءات التي تصله من الطاولات</span><CallsPick value={calls} onChange={setCalls} /></div>}
      <p className="hint">يُضبط جدول الدوام بعد انضمامه، من بطاقته في هذه الصفحة.</p>
      <button className="btn btn-brand btn-wide" onClick={create} disabled={busy}><Send size={18} aria-hidden /> {busy ? 'لحظة…' : 'إنشاء الدعوة'}</button>
    </Sheet>
  );
}

// ---------- جدول الدوام ----------
function ScheduleEdit({ value, onChange }: { value: Schedule; onChange: (s: Schedule) => void }) {
  const set = (d: number, r: [string, string] | null) => { const s = { ...value }; if (r) s[d] = [r]; else delete s[d]; onChange(s); };
  return (
    <ul className="sched">
      {WEEK.map((d) => {
        const r = value[d]?.[0];
        return (
          <li key={d}>
            <label className="check-inline"><input type="checkbox" checked={!!r} onChange={() => set(d, r ? null : ['09:00', '17:00'])} /> {DAYS[d]}</label>
            {r ? <span className="times">
              <input type="time" className="input num" value={r[0]} aria-label={`بداية دوام ${DAYS[d]}`} onChange={(e) => set(d, [e.target.value, r[1]])} />
              <span>إلى</span>
              <input type="time" className="input num" value={r[1]} aria-label={`نهاية دوام ${DAYS[d]}`} onChange={(e) => set(d, [r[0], e.target.value])} />
            </span> : <em className="muted">عطلة</em>}
          </li>
        );
      })}
    </ul>
  );
}

// ---------- بطاقة عامل ----------
function PersonSheet({ w, p, onClose, onDone }: { w: Work; p: Person; onClose: () => void; onDone: () => void }) {
  const worker = (WORKER_ROLES as readonly string[]).includes(p.role);
  const [role, setRole] = useState(p.role);
  const [job, setJob] = useState(p.job || '');
  const [calls, setCalls] = useState<CallKind[]>(p.calls ?? defaultCalls(p.role));
  const [sched, setSched] = useState<Schedule>(p.schedule || {});
  const [enforce, setEnforce] = useState(p.enforce);
  const [busy, setBusy] = useState(false);
  // بيانات الحساب والرمز: للمالك وحده (الخادم يرفض غيره)
  const [acc, setAcc] = useState<{ phone: string | null; email: string | null; pin: string | null; elsewhere: boolean } | null>(null);
  useEffect(() => {
    if (w.role !== 'owner') return;
    rpc<{ people: Array<{ user_id: string; phone: string | null; email: string | null; pin: string | null; elsewhere: boolean }> }>('team_door_info', { p_cafe: w.id })
      .then((d) => setAcc(d.people.find((x) => x.user_id === p.user_id) || null)).catch(() => undefined);
  }, [w.id, w.role, p.user_id]);
  const act = async (fn: () => Promise<unknown>, ok: string, close = false) => {
    setBusy(true);
    try { await fn(); toast(ok); onDone(); if (close) onClose(); } catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  };
  const save = () => act(async () => {
    await rpc('team_save', { p_cafe: w.id, p_user: p.user_id, p_role: role, p_job: job.trim(), p_tools: p.tools, p_schedule: sched, p_enforce: enforce && Object.keys(sched).length > 0 });
    if (worker && role !== 'kitchen') await rpc('team_calls_set', { p_cafe: w.id, p_user: p.user_id, p_calls: calls });
  }, 'تم الحفظ.', true);
  const suspend = () => act(async () => { await rpc('team_suspend', { p_cafe: w.id, p_user: p.user_id, p_on: !p.suspended }); if (w.external) await syncExternal(w.external, p.user_id); }, p.suspended ? 'أُعيد تفعيل الحساب.' : 'أُوقف الحساب.', true);
  const remove = () => { if (confirm(`إزالة ${p.name} من فريق ${w.name}؟ لن يستطيع الدخول إلى هذا المكان بعدها.`)) act(async () => { await rpc('team_remove', { p_cafe: w.id, p_user: p.user_id }); if (w.external) await syncExternal(w.external, p.user_id); }, 'أُزيل من الفريق.', true); };

  return (
    <Sheet title={p.name} onClose={onClose}>
      <p className="muted small">{ROLE[p.role] || p.role}{p.job ? ` · ${p.job}` : ''}{p.phone ? ` · ${p.phone}` : p.email ? ` · ${p.email}` : ''}</p>
      {acc && (acc.phone || acc.email) && (
        <ul className="pay acc">
          <li><span>{acc.phone ? 'رقم الجوال' : 'البريد'}</span><b className="num"><bdi dir="ltr">{acc.phone ? `+${acc.phone}` : acc.email}</bdi></b></li>
          <li><span>الرمز السري</span><b className="num"><bdi dir="ltr">{acc.pin || (acc.elsewhere ? 'مخفي: يعمل في مكان آخر' : 'يظهر بعد دخوله القادم')}</bdi></b></li>
        </ul>
      )}
      <div className="row">
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act(() => rpc('team_override', { p_cafe: w.id, p_user: p.user_id, p_hours: 2 }), 'سُمح له بالعمل ساعتين خارج الدوام.')}><Timer size={16} aria-hidden /> سماح ساعتين</button>
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act(async () => { const r = await rpc<{ devices?: number }>('team_push_test', { p_cafe: w.id, p_user: p.user_id }); if (!r?.devices) throw new Error('لا جهاز مفعّل لديه. اطلب منه تفعيل الإشعارات من التطبيق.'); }, 'أُرسل تنبيه تجريبي.')}><BellRing size={16} aria-hidden /> تنبيه تجريبي</button>
      </div>
      {worker && <>
        <div className="field"><span>عمله</span>
          <div className="roles">{rolesFor(w).map((r) => <button key={r} type="button" className={`role${role === r ? ' is-on' : ''}`} aria-pressed={role === r} onClick={() => { setRole(r); setCalls(defaultCalls(r)); }}>{ROLE[r]}</button>)}</div>
        </div>
        <label className="field"><span>وصف إضافي</span><input className="input" maxLength={40} value={job} onChange={(e) => setJob(e.target.value)} /></label>
        {role !== 'kitchen' && <div className="field"><span>النداءات التي تصله</span><CallsPick value={calls} onChange={setCalls} /></div>}
      </>}
      <div className="field"><span>جدول الدوام</span><ScheduleEdit value={sched} onChange={setSched} /></div>
      <label className="check-inline"><input type="checkbox" checked={enforce} onChange={(e) => setEnforce(e.target.checked)} disabled={!Object.keys(sched).length} /> قفل أدوات العمل خارج الدوام</label>
      <button className="btn btn-brand btn-wide" onClick={save} disabled={busy}>{busy ? 'لحظة…' : 'حفظ'}</button>
      <div className="row danger-row">
        <button className="btn btn-ghost btn-sm" onClick={suspend} disabled={busy}>{p.suspended ? 'إعادة التفعيل' : 'إيقاف مؤقت'}</button>
        <button className="btn btn-danger btn-sm" onClick={remove} disabled={busy}><Trash2 size={16} aria-hidden /> إزالة من الفريق</button>
      </div>
    </Sheet>
  );
}

export default function Team({ w }: { w: Work }) {
  const [data, setData] = useState<{ people: Person[]; invites: Invite[] } | null>(null);
  const [err, setErr] = useState('');
  const [inv, setInv] = useState(false);
  const [sel, setSel] = useState<Person | null>(null);
  const load = useCallback(() => rpc<{ people: Person[]; invites: Invite[] }>('team_list', { p_cafe: w.id }).then((d) => { setData(d); setErr(''); }).catch((e) => setErr((e as Error).message)), [w.id]);
  useEffect(() => { load(); }, [load]);

  const people = data?.people.filter((p) => !p.mine) ?? [];
  const onNow = people.filter((p) => p.clocked_in);
  const revoke = (i: Invite) => rpc('team_invite_revoke', { p_cafe: w.id, p_id: i.id }).then(() => { toast('أُلغيت الدعوة.'); load(); }, (e) => toast((e as Error).message, true));

  return (
    <div className="stack">
      <div className="stats">
        <div><span className="num">{people.length}</span><small>في الفريق</small></div>
        <div className="is-ok"><span className="num">{onNow.length}</span><small>في الدوام الآن</small></div>
        <div><span className="num">{data?.invites.length ?? 0}</span><small>دعوات قائمة</small></div>
      </div>
      <button className="btn btn-brand btn-wide" onClick={() => setInv(true)}><UserPlus size={20} aria-hidden /> دعوة عامل جديد</button>
      {err && <p className="err">{err}</p>}
      <section className="card">
        <h2 className="card-title"><Users size={18} aria-hidden /> الفريق</h2>
        {!data ? <p className="muted">جارٍ التحميل…</p> : people.length === 0 ? <p className="empty">لا أحد بعد. ابدأ بدعوة أول عامل.</p> : (
          <ul className="people">
            {people.map((p) => (
              <li key={p.user_id}>
                <button className="person" onClick={() => p.can_edit ? setSel(p) : toast('لا يمكنك تعديل هذا الحساب.')}>
                  <span className="avatar">{p.name.trim().charAt(0)}</span>
                  <span className="person-main"><b>{p.name}</b><small>{ROLE[p.role] || p.role}{p.job ? ` · ${p.job}` : ''}</small></span>
                  <span className={`chip ${p.suspended ? 'bad' : p.clocked_in ? 'ok' : ''}`}>{p.suspended ? 'موقوف' : p.clocked_in ? `منذ ${fmtTime(p.clocked_in)}` : 'خارج الدوام'}</span>
                  {p.can_edit && <UserCog size={18} className="muted" aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {!!data?.invites.length && (
        <section className="card">
          <h2 className="card-title"><Plus size={18} aria-hidden /> دعوات لم تُستعمل</h2>
          <ul className="people">
            {data.invites.map((i) => (
              <li key={i.id} className="invite-row">
                <span className="person-main"><b>{i.name}</b><small>{ROLE[i.role] || i.role} · تنتهي {fmtTime(i.expires_at)}</small></span>
                <button className="btn btn-ghost btn-sm" onClick={() => revoke(i)}>إلغاء</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {inv && <InviteSheet w={w} onClose={() => setInv(false)} onDone={load} />}
      {sel && <PersonSheet w={w} p={sel} onClose={() => setSel(null)} onDone={load} />}
    </div>
  );
}

