// هيكل برايم تيم: الدخول، ثم مكان العمل الحالي بلونه وشعاره، وأربعة تبويبات في الأسفل.
import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, ChevronDown, House, UserRound, Users } from 'lucide-react';
import { myWork, nativePushListen, pushSync, ROLE, sb, signOut, type Work } from './lib/api';
import { applyBrand, Credit, PlaceMark, Sheet, Spinner, toast, Toasts } from './ui';
import Login from './screens/Login';
import Home from './screens/Home';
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
    // تطبيق أندرويد: نقرة على إشعار، أو إشعار وصل والتطبيق مفتوح أمامك
    nativePushListen((cafe) => { if (cafe) setPlaceId(cafe); setTab('home'); load(); }, (title, body) => { toast(body ? `${title}: ${body}` : title); load(); });
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); navigator.serviceWorker?.removeEventListener('message', m); };
  }, [auth, load]);

  const w = work?.find((x) => x.id === placeId) || work?.[0] || null;
  useEffect(() => { applyBrand(w?.brand_color); if (w) { try { localStorage.setItem(PLACE, w.id); } catch { /* نكمل */ } document.title = `${w.name} · برايم تيم`; } }, [w]);
  useEffect(() => { if (tab === 'att' && w && !w.duty) setTab('home'); if (tab === 'team' && w && !w.boss) setTab('home'); }, [w, tab]);

  if (auth === 'wait') return <Spinner />;
  if (auth === 'out') return <><Login onIn={() => { setWork(null); setAuth('in'); }} /><Toasts /></>;
  if (!work) return <div className="auth">{err ? <div className="auth-card"><p className="err">{err}</p><button className="btn btn-brand" onClick={load}>إعادة المحاولة</button></div> : <Spinner />}<Credit /></div>;
  if (!w) return (
    <div className="auth"><div className="auth-card">
      <h1>لا يوجد مكان عمل</h1>
      <p className="muted">حسابك غير مرتبط بأي مكان حالياً. اطلب من الإدارة دعوة جديدة، ثم سجّل بها من شاشة «عندي رمز دعوة».</p>
      <button className="btn btn-ghost" onClick={() => signOut().then(() => setAuth('out'))}>خروج</button>
    </div><Credit /></div>
  );

  const tabs: Array<[Tab, string, typeof House]> = [['home', 'الرئيسية', House]];
  if (w.duty) tabs.push(['att', 'حضوري', CalendarCheck]);
  if (w.boss) tabs.push(['team', 'الفريق', Users]);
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
        {tab === 'home' && <Home w={w} reload={load} />}
        {tab === 'att' && <Attendance w={w} />}
        {tab === 'team' && <Team w={w} />}
        {tab === 'me' && <Account work={work} current={w} onPick={(id) => { setPlaceId(id); setTab('home'); }} onOut={() => setAuth('out')} />}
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
