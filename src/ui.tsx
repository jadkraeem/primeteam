// عناصر مشتركة: لون المشروع، الرسائل القصيرة، النافذة السفلية، شعار المشروع، توقيع برايم فيو.
import { useEffect, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { BASE, logoSrc, PRIMEVIEW_SITE, type Work } from './lib/api';

// ---------- لون المشروع: كل مكان عمل يظهر بلونه، ودرجتان تحفظان وضوح الكتابة في الوضعين ----------
function hsl(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = (max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100) };
}
const DEFAULT_BRAND = '#2bb3a3';   // لون برايم فيو حين لا يكون للمشروع لون
export function applyBrand(hex?: string | null) {
  const c = hex && /^#[0-9a-f]{6}$/i.test(hex) ? hex : DEFAULT_BRAND;
  const { h, s } = hsl(c);
  const S = Math.min(80, Math.max(26, s));
  let el = document.getElementById('pt-brand') as HTMLStyleElement | null;
  if (!el) { el = document.createElement('style'); el.id = 'pt-brand'; document.head.appendChild(el); }
  el.textContent = `:root{--brand:hsl(${h} ${S}% 32%);--brand-strong:hsl(${h} ${S}% 24%);--brand-soft:hsl(${h} ${S}% 42% / .11);--brand-line:hsl(${h} ${S}% 40% / .28);--on-brand:#fff;--brand-tint:hsl(${h} ${Math.min(S, 40)}% 96%);}
:root[data-theme='dark']{--brand:hsl(${h} ${S}% 64%);--brand-strong:hsl(${h} ${S}% 72%);--brand-soft:hsl(${h} ${S}% 60% / .14);--brand-line:hsl(${h} ${S}% 60% / .3);--on-brand:hsl(${h} ${S}% 10%);--brand-tint:hsl(${h} ${Math.min(S, 30)}% 12%);}`;
}

// ---------- رسائل قصيرة (اثنتان على الأكثر) ----------
type Msg = { id: number; text: string; bad?: boolean };
let push: ((m: Msg) => void) | null = null;
let seq = 0;
export const toast = (text: string, bad = false) => push?.({ id: ++seq, text, bad });
export function Toasts() {
  const [list, setList] = useState<Msg[]>([]);
  useEffect(() => {
    push = (m) => { setList((l) => [...l.slice(-1), m]); setTimeout(() => setList((l) => l.filter((x) => x.id !== m.id)), m.bad ? 5000 : 3000); };
    return () => { push = null; };
  }, []);
  return <div className="toasts" role="status" aria-live="polite">{list.map((m) => <div key={m.id} className={`toast${m.bad ? ' is-bad' : ''}`}>{m.text}</div>)}</div>;
}

// ---------- نافذة سفلية ----------
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k);
    document.body.classList.add('no-scroll');
    return () => { removeEventListener('keydown', k); document.body.classList.remove('no-scroll'); };
  }, [onClose]);
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="إغلاق"><X size={20} /></button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

// ---------- شعار المشروع (أو أول حرف من اسمه) ----------
export function PlaceMark({ w, size = 44 }: { w: Pick<Work, 'name' | 'logo_url'>; size?: number }) {
  const [bad, setBad] = useState(false);
  const src = logoSrc(w.logo_url);
  return (
    <span className="place-mark" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {src && !bad ? <img src={src} alt="" onError={() => setBad(true)} /> : <span>{w.name.trim().charAt(0)}</span>}
    </span>
  );
}

// ---------- شعار التطبيق ----------
export function AppMark() {
  return (
    <span className="app-mark">
      <img src={`${BASE}icons/icon-192.png`} alt="" />
      <span><b>برايم تيم</b><small>فريق العمل · من برايم فيو</small></span>
    </span>
  );
}

// ---------- توقيع الشركة المصنّعة (على كل صفحة) ----------
export function Credit() {
  return (
    <a className="pv-credit" href={PRIMEVIEW_SITE} target="_blank" rel="noopener" aria-label="تصميم وتطوير برايم فيو PrimeView">
      <img src={`${BASE}primeview-mark.svg`} alt="" />
      <span dir="ltr">Powered by <b>jad_kraeem</b> · Prime<span className="pv-view">View</span></span>
      <span>برايم فيو</span>
    </a>
  );
}

export function Spinner({ label = 'جارٍ التحميل' }: { label?: string }) {
  return <div className="spin-wrap" role="status"><span className="spin" /><span className="sr">{label}</span></div>;
}
