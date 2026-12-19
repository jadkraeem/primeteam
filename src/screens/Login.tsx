// الدخول: رقم الجوال أو البريد + الرمز السري. أو التسجيل أول مرة برمز الدعوة الذي يرسله المكان.
import { useState, type FormEvent } from 'react';
import { ArrowLeft, KeyRound, Ticket } from 'lucide-react';
import { savedIdent, saveIdent, teamAuth } from '../lib/api';
import { myId, unlock } from '../lib/door';
import { AppMark, Credit } from '../ui';
import { BioButton } from './Gate';

const readCode = () => {
  const q = new URLSearchParams(location.search).get('c') || '';
  return q.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
};
const showCode = (c: string) => (c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4)}` : c);

export default function Login({ onIn }: { onIn: () => void }) {
  const first = readCode();
  const [mode, setMode] = useState<'in' | 'join'>(first || /\/join\/?$/.test(location.pathname) ? 'join' : 'in');
  const [code, setCode] = useState(first);
  const [name, setName] = useState('');
  const [ident, setIdent] = useState(savedIdent);
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const join = mode === 'join';

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (join && code.length !== 8) { setErr('رمز الدعوة 8 خانات، كما وصلك من الإدارة.'); return; }
    if (join && name.trim().length < 2) { setErr('اكتب اسمك.'); return; }
    if (!ident.trim()) { setErr('اكتب رقم جوالك أو بريدك الإلكتروني.'); return; }
    if (!/^\d{4,6}$/.test(pin)) { setErr('الرمز السري من 4 إلى 6 أرقام.'); return; }
    if (join && pin !== pin2) { setErr('الرمزان السريان غير متطابقين.'); return; }
    setBusy(true); setErr('');
    try {
      await teamAuth(join ? { action: 'join', code, name: name.trim(), ident: ident.trim(), pin } : { action: 'login', ident: ident.trim(), pin });
      saveIdent(ident.trim());
      unlock(await myId());
      history.replaceState(null, '', import.meta.env.BASE_URL);
      onIn();
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }
  const swap = (m: 'in' | 'join') => { setMode(m); setErr(''); setPin(''); setPin2(''); };

  return (
    <div className="auth">
      <div className="auth-card">
        <AppMark />
        <h1>{join ? 'التسجيل أول مرة' : 'أهلاً بك'}</h1>
        <p className="muted">{join ? 'أرسل إليك مكان عملك رمز دعوة. اكتبه هنا مع بياناتك، وتدخل مباشرة.' : 'ادخل برقم جوالك أو بريدك والرمز السري. يظهر لك كل مكان تعمل فيه.'}</p>

        <div className="seg" role="tablist">
          <button role="tab" aria-selected={!join} className={!join ? 'is-on' : ''} onClick={() => swap('in')}><KeyRound size={16} aria-hidden /> دخول</button>
          <button role="tab" aria-selected={join} className={join ? 'is-on' : ''} onClick={() => swap('join')}><Ticket size={16} aria-hidden /> عندي رمز دعوة</button>
        </div>

        <form onSubmit={submit} noValidate>
          {join && <>
            <label className="field"><span>رمز الدعوة</span>
              <input className="input code" dir="ltr" autoCapitalize="characters" autoComplete="off" placeholder="K7M2-Q9TX" maxLength={9}
                value={showCode(code)} onChange={(e) => { setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)); setErr(''); }} /></label>
            <label className="field"><span>اسمك كما يعرفه زملاؤك</span>
              <input className="input" autoComplete="name" maxLength={40} value={name} onChange={(e) => { setName(e.target.value); setErr(''); }} /></label>
          </>}
          <label className="field"><span>رقم الجوال أو البريد الإلكتروني</span>
            <input className="input" dir="ltr" autoComplete="username" inputMode="email" placeholder="09xxxxxxxx" maxLength={254}
              value={ident} onChange={(e) => { setIdent(e.target.value); setErr(''); }} /></label>
          <label className="field"><span>{join ? 'اختر رمزاً سرياً (4 إلى 6 أرقام)' : 'الرمز السري'}</span>
            <input className="input pin" type="password" inputMode="numeric" dir="ltr" maxLength={6} autoComplete={join ? 'new-password' : 'current-password'}
              value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setErr(''); }} /></label>
          {join && <label className="field"><span>أعد كتابة الرمز السري</span>
            <input className="input pin" type="password" inputMode="numeric" dir="ltr" maxLength={6} autoComplete="new-password"
              value={pin2} onChange={(e) => { setPin2(e.target.value.replace(/\D/g, '')); setErr(''); }} /></label>}
          {join && <p className="hint">لديك حساب من قبل؟ اكتب رقمك ورمزك السري الحالي، فيُضاف مكان العمل الجديد إلى حسابك.</p>}
          {join && <p className="hint">تستطيع إدارة مكان عملك رؤية رقمك أو بريدك ورمزك السري، فلا تستعمل رمزاً تستعمله في مكان آخر.</p>}
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn btn-brand btn-wide" disabled={busy}>{busy ? 'لحظة…' : join ? 'تسجيل ودخول' : 'دخول'} {!busy && <ArrowLeft size={18} aria-hidden />}</button>
        </form>
        {!join && <BioButton label="الدخول بالبصمة" onDone={onIn} onErr={setErr} />}
        {!join && <p className="hint center">نسيت الرمز السري؟ اطلب من الإدارة إعادة دعوتك.</p>}
      </div>
      <Credit />
    </div>
  );
}
