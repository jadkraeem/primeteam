// حسابي: بياناتي، أماكن عملي، الإشعارات، الرمز السري، المظهر، والخروج.
import { useEffect, useState, type FormEvent } from 'react';
import { Bell, BellOff, Building2, Download, Fingerprint, KeyRound, LogOut, Moon, Smartphone, Sun, SunMoon } from 'lucide-react';
import { APK_URL, isAndroid, isInstalled, isIOS, isNative, pushDisable, pushEnable, pushOn, pushSupported, pushTest, ROLE, rpc, signOut, type Work } from '../lib/api';
import { bioEnable, bioError, bioForget, bioMine, bioReady, setSound, soundOn, type Rules } from '../lib/door';
import { PlaceMark, Sheet, toast } from '../ui';

type Theme = 'auto' | 'light' | 'dark';
function setTheme(t: Theme) {
  try { if (t === 'auto') localStorage.removeItem('pt-theme'); else localStorage.setItem('pt-theme', t); } catch { /* نكمل */ }
  let v = t;
  if (t === 'auto') { const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Damascus', hour: 'numeric', hourCycle: 'h23' }).format(new Date())); v = h >= 6 && h < 18 ? 'light' : 'dark'; }
  document.documentElement.setAttribute('data-theme', v);
}
const getTheme = (): Theme => { try { const t = localStorage.getItem('pt-theme'); return t === 'light' || t === 'dark' ? t : 'auto'; } catch { return 'auto'; } };

function PinSheet({ onClose }: { onClose: () => void }) {
  const [a, setA] = useState(''); const [b, setB] = useState(''); const [c, setC] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(b)) { toast('الرمز الجديد من 4 إلى 6 أرقام.', true); return; }
    if (b !== c) { toast('الرمزان الجديدان غير متطابقين.', true); return; }
    setBusy(true);
    try { await rpc('team_pin_change', { p_old: a, p_new: b }); toast('تم تغيير الرمز السري.'); onClose(); } catch (x) { toast((x as Error).message, true); setBusy(false); }
  }
  const pin = (v: string, set: (s: string) => void, label: string, auto: string) => (
    <label className="field"><span>{label}</span><input className="input pin" type="password" inputMode="numeric" dir="ltr" maxLength={6} autoComplete={auto} value={v} onChange={(e) => set(e.target.value.replace(/\D/g, ''))} /></label>
  );
  return (
    <Sheet title="تغيير الرمز السري" onClose={onClose}>
      <form onSubmit={submit}>
        {pin(a, setA, 'الرمز الحالي', 'current-password')}
        {pin(b, setB, 'الرمز الجديد', 'new-password')}
        {pin(c, setC, 'أعد كتابة الرمز الجديد', 'new-password')}
        <button className="btn btn-brand btn-wide" disabled={busy}>{busy ? 'لحظة…' : 'حفظ'}</button>
      </form>
    </Sheet>
  );
}

export default function Account({ work, current, uid, rules, onPick, onOut }: { work: Work[]; current: Work; uid: string; rules: Rules; onPick: (id: string) => void; onOut: () => void }) {
  const [me, setMe] = useState<{ name: string; phone: string | null; email: string | null } | null>(null);
  const [push, setPush] = useState<boolean | null>(null);
  const [theme, setT] = useState<Theme>(getTheme);
  const [pinOpen, setPinOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const boss = work.some((w) => w.boss);
  const [bioOk, setBioOk] = useState(false);
  const [bio, setBio] = useState(() => bioMine(uid));
  const [sound, setSnd] = useState(soundOn);
  useEffect(() => { bioReady().then(setBioOk); }, []);
  useEffect(() => {
    rpc<typeof me>('team_me').then(setMe).catch(() => undefined);
    if (pushSupported()) pushOn().then(setPush).catch(() => setPush(false)); else setPush(false);
  }, []);
  const needInstall = isIOS() && !isInstalled() && !isNative();
  const offerApk = isAndroid() && !isNative();

  async function togglePush() {
    setBusy(true);
    try { if (push) { await pushDisable(); setPush(false); toast('أُوقفت الإشعارات على هذا الجهاز.'); } else { await pushEnable(boss); setPush(true); toast('تم تفعيل الإشعارات.'); } }
    catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  }

  async function toggleBio() {
    if (bio) { bioForget(uid); setBio(false); toast('أُوقفت البصمة على هذا الجهاز.'); return; }
    setBusy(true);
    try { await bioEnable(uid); setBio(true); toast('فُعّلت البصمة على هذا الجهاز.'); } catch (e) { toast(bioError(e), true); }
    setBusy(false);
  }

  return (
    <div className="stack">
      <section className="card me">
        <span className="avatar lg">{(me?.name || current.member_name || '؟').trim().charAt(0)}</span>
        <div><b>{me?.name || current.member_name || '…'}</b><small className="num" dir="ltr">{me?.phone || me?.email || ''}</small></div>
      </section>

      <section className="card">
        <h2 className="card-title"><Building2 size={18} aria-hidden /> أماكن عملي</h2>
        <ul className="places">
          {work.map((w) => (
            <li key={w.id}>
              <button className={`place${w.id === current.id ? ' is-on' : ''}`} onClick={() => onPick(w.id)}>
                <PlaceMark w={w} size={40} />
                <span className="person-main"><b>{w.name}</b><small>{ROLE[w.role] || w.role}{w.job ? ` · ${w.job}` : ''}</small></span>
                {w.id === current.id && <span className="chip ok">الحالي</span>}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2 className="card-title">{push ? <Bell size={18} aria-hidden /> : <BellOff size={18} aria-hidden />} الإشعارات</h2>
        {needInstall ? <p className="muted small">على الآيفون: اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»، وافتح التطبيق من أيقونته لتفعيل الإشعارات.</p>
          : !pushSupported() ? <p className="muted small">هذا المتصفح لا يدعم الإشعارات. جرّب Chrome أو Safari بعد تحديثه.</p>
          : <>
            <p className="muted small">{push ? 'مفعّلة على هذا الجهاز: تصلك النداءات وتذكير الدوام والتنبيهات حتى والتطبيق مغلق.' : 'متوقفة على هذا الجهاز.'}</p>
            <div className="row">
              {push && rules.push_must ? <span className="chip ok">إلزامية من الإدارة</span> : <button className={`btn ${push ? 'btn-ghost' : 'btn-brand'} btn-sm`} onClick={togglePush} disabled={busy || push === null}>{push ? 'إيقاف' : 'تفعيل'}</button>}
              {push && <button className="btn btn-ghost btn-sm" onClick={() => pushTest().then(() => toast('أُرسل إشعار تجريبي.'), (e) => toast((e as Error).message, true))}>إشعار تجريبي</button>}
            </div>
          </>}
        <div className="set-row"><span>صوت النداءات</span>
          {rules.sound_must ? <span className="chip ok">إلزامي من الإدارة</span> : <button className={`btn btn-sm ${sound ? 'btn-ghost' : 'btn-brand'}`} onClick={() => { setSound(!sound); setSnd(!sound); }}>{sound ? 'إيقاف' : 'تشغيل'}</button>}</div>
        {offerApk && (
          <div className="apk-offer">
            <Smartphone size={20} aria-hidden />
            <p className="small"><b>تطبيق برايم كاش لأندرويد</b> تصل فيه الإشعارات فوراً ودون تأخير. بعد التنزيل افتح الملف واختر «تثبيت».</p>
            <a className="btn btn-brand btn-sm" href={APK_URL} rel="noopener"><Download size={16} aria-hidden /> تنزيل</a>
          </div>
        )}
      </section>

      {rules.bio && (bioOk || bio) && (
        <section className="card">
          <div className="set-row"><span className="card-title"><Fingerprint size={18} aria-hidden /> الدخول بالبصمة</span>
            <button className={`btn btn-sm ${bio ? 'btn-ghost' : 'btn-brand'}`} onClick={toggleBio} disabled={busy}>{bio ? 'إيقاف' : 'تفعيل'}</button></div>
          <p className="muted small">بصمتك لا تغادر جوالك. تفتح التطبيق وتدخل إلى حسابك بلمسة واحدة على هذا الجهاز.</p>
        </section>
      )}

      <section className="card">
        <h2 className="card-title"><SunMoon size={18} aria-hidden /> المظهر</h2>
        <div className="seg">
          {([['auto', 'تلقائي', SunMoon], ['light', 'نهاري', Sun], ['dark', 'ليلي', Moon]] as const).map(([k, l, I]) => (
            <button key={k} className={theme === k ? 'is-on' : ''} aria-pressed={theme === k} onClick={() => { setT(k); setTheme(k); }}><I size={16} aria-hidden /> {l}</button>
          ))}
        </div>
        <p className="muted small">التلقائي: نهاري من 6 صباحاً حتى 6 مساءً.</p>
      </section>

      <div className="row">
        <button className="btn btn-ghost" onClick={() => setPinOpen(true)}><KeyRound size={18} aria-hidden /> تغيير الرمز السري</button>
        <button className="btn btn-ghost" onClick={() => signOut().then(onOut)}><LogOut size={18} aria-hidden /> خروج</button>
      </div>
      {pinOpen && <PinSheet onClose={() => setPinOpen(false)} />}
    </div>
  );
}
