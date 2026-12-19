// هيكل برايم تيم: الدخول، ثم مكان العمل الحالي بلونه وشعاره، وأربعة تبويبات في الأسفل.
import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarCheck, ChevronDown, House, UserRound, Users } from 'lucide-react';
import { isNative, myWork, nativePushListen, pushOn, pushSupported, pushSync, ROLE, sb, signOut, type Work } from './lib/api';
import { beep, forceSound, myId, myRules, unlocked, type Rules } from './lib/door';
import { applyBrand, Credit, PlaceMark, Sheet, Spinner, toast, Toasts } from './ui';
import Login from './screens/Login';
import Home, { Week } from './screens/Home';
import { Closed, Locked, PayCard, PushMust } from './screens/Gate';
import Attendance from './screens/Attendance';
import Team from './screens/Team';
import Account from './screens/Account';

type Tab = 'home' | 'att' | 'team' | 'me';
const PLACE = 'pt-place';
const remembered = () => { try { return new URLSearchParams(location.search).get('p') || localStorage.getItem(PLACE) || ''; } catch { return ''; } };

export default function App() {
  const [auth, setAuth] = useState<'wait' | 'out' | 'in'>('wait');
  const [work, setWork] = useState<Work[] | null>(null);
  const [err, setErr] = useState('');
  const [placeId, setPlaceId] = useState(remembered);
  const [tab, setTab] = useState<Tab>('home');
  const [picker, setPicker] = useState(false);
  const [uid, setUid] = useState('');
  const [rules, setRules] = useState<{ cafe: string; r: Rules } | null>(null);
  const [open, setOpen] = useState(false);       // فُتح القفل في هذه الجلسة
  const [pushBad, setPushBad] = useState(false); // الإشعارات إلزامية وغير مفعّلة على هذا الجهاز

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setAuth(data.session ? 'in' : 'out'));
    const { data } = sb.auth.onAuthStateChange((e, s) => { if (e === 'SIGNED_OUT' || !s) setAuth('out'); });
    return () => data.subscription.unsubscribe();
  }, []);

  const load = useCallback(() => myWork().then((w) => { setWork(w); setErr(''); }).catch((e) => setErr((e as Error).message)), []);
  useEffect(() => {
    if (auth !== 'in') return;
    load(); pushSync();
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 60000);
    const v = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', v);
    // نقرة على إشعار والتطبيق مفتوح: ننتقل إلى مكان العمل المعني
    const m = (e: MessageEvent) => { if (e.data?.type === 'pt-open') { if (e.data.cafe) setPlaceId(e.data.cafe); setTab('home'); load(); } };
    navigator.serviceWorker?.addEventListener('message', m);
    // داخل تطبيق برايم كاش لأندرويد: نقرة على تنبيه
    nativePushListen((cafe) => { if (cafe) setPlaceId(cafe); setTab('home'); load(); });
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); navigator.serviceWorker?.removeEventListener('message', m); };
  }, [auth, load]);

  const w = work?.find((x) => x.id === placeId) || work?.[0] || null;
  useEffect(() => { applyBrand(w?.brand_color); if (w) { try { localStorage.setItem(PLACE, w.id); } catch { /* نكمل */ } document.title = `${w.name} · برايم تيم`; } }, [w]);

  // ---------- ما فرضته الإدارة في مكان العمل الحالي ----------
  const wid = w?.id;
  const loadRules = useCallback(async () => {
    if (!wid) return;
    const me = await myId();
    const r = await myRules(wid).catch(() => null);   // بلا إنترنت: الخادم نفسه يرفض أي عملية مغلقة
    if (!r) { setRules((x) => x?.cafe === wid ? x : { cafe: wid, r: { bio: false, pin_lock: false, push_must: false, sound_must: false, remind_min: null, show_pay: false, pay: null } }); return; }
    setUid(me); setOpen((o) => o || !r.pin_lock || unlocked(me));
    forceSound(r.sound_must);
    setPushBad(r.push_must && pushSupported() && !(await pushOn().catch(() => true)));
    setRules({ cafe: wid, r });
  }, [wid]);
  useEffect(() => { void loadRules(); const t = setInterval(() => { if (document.visibilityState === 'visible') void loadRules(); }, 300000); return () => clearInterval(t); }, [loadRules]);

  // ---------- الإغلاق عند نهاية الدوام: تنبيه قبل خمس دقائق، ثم إعادة قراءة الحالة لحظة النهاية ----------
  const d = w?.duty;
  const endAt = rules?.cafe === wid && d?.close && d.on && d.shift && !d.override_until ? new Date(d.shift.e).getTime() + (d.grace || 0) * 60000 : 0;
  const worked = useRef('');   // كان داخل دوامه في هذه الجلسة: الرسالة «انتهى دوامك»
  if (endAt && wid) worked.current = wid;
  useEffect(() => {
    if (!endAt) return;
    const left = endAt - Date.now();
    const warn = () => { const m = Math.ceil((endAt - Date.now()) / 60000); if (m > 0) { beep(2); toast(`يُغلق التطبيق بعد ${m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : `${m} دقائق`} لانتهاء دوامك.`, true); } };
    const a = setTimeout(warn, Math.max(0, Math.min(left - 300000, 2 ** 31 - 1)));
    const b = setTimeout(load, Math.max(1000, Math.min(left + 1500, 2 ** 31 - 1)));
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [endAt, load]);
  useEffect(() => { if (tab === 'att' && w && !w.duty) setTab('home'); if (tab === 'team' && w && !w.boss) setTab('home'); }, [w, tab]);

  if (auth === 'wait') return <Spinner />;
  if (auth === 'out') return <><Login onIn={() => { setWork(null); setRules(null); setOpen(true); setAuth('in'); }} /><Toasts /></>;
  if (!work) return <div className="auth">{err ? <div className="auth-card"><p className="err">{err}</p><button className="btn btn-brand" onClick={load}>إعادة المحاولة</button></div> : <Spinner />}<Credit /></div>;
  if (!w) return (
    <div className="auth"><div className="auth-card">
      <h1>لا يوجد مكان عمل</h1>
      <p className="muted">حسابك غير مرتبط بأي مكان حالياً. اطلب من الإدارة دعوة جديدة، ثم سجّل بها من شاشة «عندي رمز دعوة».</p>
      <button className="btn btn-ghost" onClick={() => signOut().then(() => setAuth('out'))}>خروج</button>
    </div><Credit /></div>
  );

  if (!rules || rules.cafe !== w.id) return <Spinner />;
  const r = rules.r, out = () => setAuth('out');
  if (r.pin_lock && !open) return <><Locked w={w} uid={uid} native={isNative()} onOpen={() => setOpen(true)} onOut={out} /><Toasts /></>;
  if (pushBad) return <><PushMust w={w} onOpen={() => { setPushBad(false); toast('تم تفعيل الإشعارات.'); }} onOut={out} /><Toasts /></>;
  // خارج الشبكة، أو خارج الدوام حين تطلب الإدارة إغلاق التطبيق: تبقى «حسابي» والراتب والجدول فقط
  const shut = !!w.duty && !w.duty.on && !w.duty.suspended && (w.duty.door === 'network' || !!w.duty.close);

  const tabs: Array<[Tab, string, typeof House]> = [['home', 'الرئيسية', House]];
  if (w.duty && !shut) tabs.push(['att', 'حضوري', CalendarCheck]);
  if (w.boss && !shut) tabs.push(['team', 'الفريق', Users]);
  tabs.push(['me', 'حسابي', UserRound]);

  return (
    <div className="app">
      <header className="top">
        <button className="place-btn" onClick={() => work.length > 1 && setPicker(true)} aria-label={work.length > 1 ? 'تبديل مكان العمل' : undefined} disabled={work.length < 2}>
          <PlaceMark w={w} />
          <span className="place-txt"><b>{w.name}</b><small>{w.member_name ? `${w.member_name} · ` : ''}{ROLE[w.role] || w.role}{w.job ? ` · ${w.job}` : ''}</small></span>
          {work.length > 1 && <ChevronDown size={18} aria-hidden />}
        </button>
      </header>
      <main className="main" key={`${w.id}-${tab}`}>
        {shut && tab !== 'me' && <Closed w={w} ended={worked.current === w.id} reload={load}>{r.pay && <PayCard p={r.pay} />}<Week w={w} /></Closed>}
        {!shut && tab === 'home' && <Home w={w} rules={r} reload={load} />}
        {!shut && tab === 'att' && <Attendance w={w} />}
        {!shut && tab === 'team' && <Team w={w} />}
        {tab === 'me' && <Account work={work} current={w} uid={uid} rules={r} onPick={(id) => { setPlaceId(id); setTab('home'); }} onOut={() => setAuth('out')} />}
        <Credit />
      </main>
      <nav className="tabs" aria-label="التنقل">
        {tabs.map(([k, l, I]) => (
          <button key={k} className={tab === k ? 'is-on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)}><I size={22} aria-hidden /><span>{l}</span></button>
        ))}
      </nav>
      {picker && (
        <Sheet title="أماكن عملي" onClose={() => setPicker(false)}>
          <ul className="places">
            {work.map((x) => (
              <li key={x.id}><button className={`place${x.id === w.id ? ' is-on' : ''}`} onClick={() => { setPlaceId(x.id); setTab('home'); setPicker(false); }}>
                <PlaceMark w={x} size={40} /><span className="person-main"><b>{x.name}</b><small>{ROLE[x.role] || x.role}</small></span>
              </button></li>
            ))}
          </ul>
        </Sheet>
      )}
      <Toasts />
    </div>
  );
}
