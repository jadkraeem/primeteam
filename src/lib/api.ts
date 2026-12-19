// =========================================================
// برايم تيم — الاتصال بالخادم: الجلسة، الدخول بالرمز السري، أماكن العمل، الدوام، النداءات، الفريق، الإشعارات.
// الخادم مشترك بين كل مشاريع برايم فيو، وكل مشروع يظهر هنا بلونه وشعاره.
// =========================================================
import { createClient } from '@supabase/supabase-js';
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export const SUPABASE_URL = 'https://wsgpvqwapdpmpqsdjbks.supabase.co';
const KEY = 'sb_publishable_NRLTHP1jIdH_DYL7-jtOCw_XXe8s4Tf';   // مفتاح عام (ليس سراً)
const VAPID = 'BJkgyGnat5kLS6Y7TSGOqDEG2c7FNNylm2vHOeM8ycZV6KBmJPyN6pC38DBE06T-ifA_4O8R-kiBnPXySAfcXaM';
export const BASE = import.meta.env.BASE_URL;
export const APP_URL = 'https://jadkraeem.github.io/primeteam/';
export const PANEL_URL = 'https://jadkraeem.github.io/primecash/';
export const PRIMEVIEW_SITE = 'https://jadkraeem.github.io/primeview/';

// مفتاح الجلسة نفسه المستعمل سابقاً، كي يبقى الموظفون المسجّلون داخلين
export const sb = createClient(SUPABASE_URL, KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'pv-staff-auth' },
});

/** رسالة الخطأ بالعربية: رسالة الخادم إن كانت عربية، وإلا رسالة عامة واضحة */
export function errText(e: unknown): string {
  const m = (e as { message?: string } | null)?.message || '';
  if (/[؀-ۿ]/.test(m)) return m;
  if (/fetch|network|failed to|load failed/i.test(m)) return 'تعذّر الاتصال. تأكد من الإنترنت وحاول مرة أخرى.';
  return 'حدث خطأ، حاول مرة أخرى.';
}
export async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(errText(error));
  return data as T;
}

// ---------- الأدوار ----------
export const ROLE: Record<string, string> = {
  owner: 'المالك', manager: 'مدير', cashier: 'كاشير', kitchen: 'مطبخ', waiter: 'كرسون', captain: 'كابتن الصالة',
  charcoal: 'مسؤول الأراكيل', hall: 'كرسون وأراكيل', dish: 'مجلى', worker: 'عامل',
};
export const WORKER_ROLES = ['worker', 'waiter', 'captain', 'charcoal', 'hall', 'dish', 'kitchen'] as const;
export type WorkerRole = typeof WORKER_ROLES[number];
export const isPanel = (r: string) => r === 'owner' || r === 'manager' || r === 'cashier' || r === 'kitchen';
export type CallKind = 'waiter' | 'bill' | 'charcoal';
export const CALL_NAME: Record<CallKind, string> = { waiter: 'نداء الكرسون', bill: 'طلب الحساب', charcoal: 'تغيير الفحم' };
export const defaultCalls = (r: string): CallKind[] =>
  r === 'waiter' ? ['waiter', 'bill'] : r === 'charcoal' ? ['charcoal'] : r === 'captain' || r === 'hall' ? ['waiter', 'bill', 'charcoal'] : [];

// ---------- مكان العمل ----------
export type Schedule = Record<string, Array<[string, string]>>;
export interface Duty {
  on: boolean; enforce: boolean; suspended: boolean; override_until: string | null;
  schedule: Schedule; clocked_in: string | null; shift: { s: string; e: string } | null;
  /** سبب إغلاق الأدوات: خارج شبكة المحل، أو خارج الدوام. close = يُغلق التطبيق نفسه عند نهاية الدوام (+ grace دقيقة) */
  door?: 'network' | 'off' | null; close?: boolean; grace?: number;
}
export interface External { project: string; app_url: string; bridge_url: string }
export interface Work {
  id: string; name: string; logo_url: string | null; brand_color: string | null;
  role: string; job: string | null; boss: boolean; duty: Duty | null; calls: CallKind[];
  external: External | null; member_name: string | null;
}
export const myWork = () => rpc<Work[]>('pt_my_work');
export const logoSrc = (u: string | null) => (!u ? '' : u.startsWith('https://') ? u : `${SUPABASE_URL}/storage/v1/object/public/cafe-media/${u}`);

// ---------- الوقت ----------
const TZ = 'Asia/Damascus';
const tFmt = new Intl.DateTimeFormat('ar-SY-u-nu-latn', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
const dFmt = new Intl.DateTimeFormat('ar-SY-u-nu-latn', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
export const fmtTime = (t: string | number | Date) => tFmt.format(new Date(t));
export const fmtDay = (t: string | number | Date) => dFmt.format(new Date(t));
export const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const WEEK = [6, 0, 1, 2, 3, 4, 5];   // الأسبوع يبدأ بالسبت
export function fmtHM(hm: string) {
  const [h, m] = hm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'ص' : 'م'}`;
}
export function minutesText(m: number) {
  const h = Math.floor(m / 60), r = Math.round(m % 60);
  if (!h) return `${r} د`;
  return `${h} س${r ? ` ${r} د` : ''}`;
}
/** يوم الأسبوع الحالي بتوقيت دمشق (0 = الأحد) */
export const todayDow = () => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(new Date()));
export const monthKey = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit' }).format(d);
export const dateKey = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);

// ---------- الدخول والتسجيل (الدالة الطرفية team) ----------
/** طلب إلى الدالة الطرفية team. auth = بجلسة الموظف الحالية */
export async function teamPost<T>(body: Record<string, unknown>, auth = false): Promise<T> {
  const token = auth ? (await sb.auth.getSession()).data.session?.access_token : '';
  let res: Response;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/team`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  } catch { throw new Error('تعذّر الاتصال. تأكد من الإنترنت.'); }
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error || 'تعذّر التنفيذ. حاول بعد قليل.');
  return out as T;
}
/** فتح الجلسة برمز لمرة واحدة */
export async function openToken(hash: string) {
  const { error } = await sb.auth.verifyOtp({ token_hash: hash, type: 'email' });
  if (error) throw new Error('تعذّر الدخول. حاول مرة أخرى.');
}
export async function teamAuth(body: Record<string, string>) {
  const out = await teamPost<{ token_hash?: string; error?: string }>(body);
  if (!out.token_hash) throw new Error(out.error || 'تعذّر الدخول. حاول بعد قليل.');
  await openToken(out.token_hash);
}
const IDENT = 'pc-team-ident';
export const savedIdent = () => { try { return localStorage.getItem(IDENT) || ''; } catch { return ''; } };
export const saveIdent = (v: string) => { try { localStorage.setItem(IDENT, v); } catch { /* نكمل دونه */ } };

// ---------- المشاريع الخاصة: فتح المشروع بجلسة الموظف عبر جسره ----------
export async function openExternal(ext: External) {
  const token = (await sb.auth.getSession()).data.session?.access_token;
  if (!token) throw new Error('انتهت جلستك. ادخل من جديد.');
  let r: Response;
  try {
    r = await fetch(ext.bridge_url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'open', hub_token: token }) });
  } catch { throw new Error('تعذّر الاتصال. تحقق من الإنترنت ثم حاول مجدداً.'); }
  const out = await r.json().catch(() => null) as Record<string, unknown> | null;
  if (!r.ok || !out || out.error) throw new Error(typeof out?.error === 'string' ? out.error : 'تعذّر فتح المشروع. حاول بعد قليل.');
  const page = String(out.page || ''), store = String(out.store || '');
  if (!/^[a-z-]+\.html$/.test(page) || !/^[a-z-]+$/.test(store) || !out.session) throw new Error('ردّ غير متوقع من المشروع.');
  localStorage.setItem(store, JSON.stringify(out.session));
  location.href = new URL(page, ext.app_url).href;
}
export async function syncExternal(ext: External, userId: string) {
  const token = (await sb.auth.getSession()).data.session?.access_token;
  await fetch(ext.bridge_url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'sync', user_id: userId, hub_token: token }) }).catch(() => undefined);
}

// ---------- الإشعارات (تصل والتطبيق مغلق) ----------
type Kind = 'team' | 'call' | 'order' | 'approval' | 'report';
const PUSH_KEY = 'pt-push';
/** داخل تطبيق برايم كاش لأندرويد (APK)؟ الإشعارات عندها عبر الاتصال الدائم، فتصل فوراً */
export const isNative = () => Capacitor.isNativePlatform();
export const isAndroid = () => /Android/i.test(navigator.userAgent);
// تطبيق واحد للجميع: «برايم كاش» الشامل (المالك والكاشير والعمال)، وشاشات العمال هذه تُفتح بداخله
export const APK_URL = 'https://github.com/jadkraeem/primecash/releases/latest/download/primecash.apk';
export const pushSupported = () => isNative() || ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);

// ---- داخل تطبيق برايم كاش لأندرويد: إشعارات دون Google (pv_0094) ----
// خدمة أصلية في التطبيق تبقى متصلة بقناة سرية لهذا الجهاز. السرّ مشترك مع شاشات برايم كاش (التطبيق نفسه).
interface LivePushPlugin {
  status(): Promise<{ granted: boolean; running: boolean; exempt: boolean }>;
  requestPermission(): Promise<{ granted: boolean }>;
  start(o: { url: string; key: string; secret: string }): Promise<void>;
  stop(): Promise<void>;
  batteryExempt(): Promise<{ exempt: boolean }>;
  addListener(e: 'tap', f: (d: { path?: string; cafe?: string }) => void): Promise<PluginListenerHandle>;
}
const LivePush = registerPlugin<LivePushPlugin>('LivePush');
const LIVE_KEY = 'pv-live';
function liveSecret(): string {
  try {
    let s = localStorage.getItem(LIVE_KEY);
    if (!s || !/^[A-Za-z0-9_-]{40,64}$/.test(s)) {
      s = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      localStorage.setItem(LIVE_KEY, s);
    }
    return s;
  } catch { return ''; }
}
const liveEndpoint = () => { try { const s = localStorage.getItem(LIVE_KEY); return s ? 'rt:' + s : ''; } catch { return ''; } };
const nativeGranted = async () => (await LivePush.status()).granted;
async function nativeRegister(kinds: Kind[], ask = false) {
  if (ask) {
    const p = await LivePush.requestPermission();
    if (!p.granted) throw new Error('الإشعارات محظورة لهذا التطبيق. افتح إعدادات الجوال ← التطبيقات ← برايم كاش ← الإشعارات، واسمح بها.');
  }
  const s = liveSecret();
  if (!s) throw new Error('تعذّر تجهيز الإشعارات على هذا الجهاز.');
  await rpc('push_on_live', { p_secret: s, p_kinds: kinds });
  await LivePush.start({ url: SUPABASE_URL, key: KEY, secret: s });
  if (ask) await LivePush.batteryExempt().catch(() => undefined);
  try { localStorage.setItem(PUSH_KEY, JSON.stringify({ uid: await uid(), kinds })); } catch { /* نكمل */ }
}
/** يُستدعى مرة عند فتح التطبيق: نقرة على تنبيه تفتح مكان العمل المعني */
export function nativePushListen(onOpen: (cafe: string) => void) {
  if (!isNative()) return;
  LivePush.addListener('tap', (d) => onOpen(String(d.cafe || '')));
}
export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

async function registration() {
  let r = await navigator.serviceWorker.getRegistration(BASE);
  if (!r || new URL(r.scope).pathname !== BASE) r = await navigator.serviceWorker.register(`${BASE}sw.js`, { scope: BASE }).catch(() => undefined);
  if (!r) return null;
  const reg = r;
  if (!reg.active) {
    await new Promise<void>((ok) => {
      const w = reg.installing || reg.waiting;
      if (!w) { ok(); return; }
      w.addEventListener('statechange', () => { if (w.state === 'activated') ok(); });
      setTimeout(ok, 8000);
    });
  }
  return reg.active ? reg : null;
}
const keyBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const b64u = (b: ArrayBuffer | null) => (b ? btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : '');
const current = async () => (pushSupported() ? (await registration())?.pushManager.getSubscription() ?? null : null);
const uid = async () => (await sb.auth.getSession()).data.session?.user.id || '';

async function register(sub: PushSubscription, kinds: Kind[]) {
  await rpc('push_on', { p_app: 'cash', p_endpoint: sub.endpoint, p_p256dh: b64u(sub.getKey('p256dh')), p_auth: b64u(sub.getKey('auth')), p_kinds: kinds });
  try { localStorage.setItem(PUSH_KEY, JSON.stringify({ uid: await uid(), kinds })); } catch { /* نكمل */ }
}
/** هل الإشعارات مفعّلة على هذا الجهاز؟ */
export async function pushOn(): Promise<boolean> {
  if (isNative()) {
    const end = liveEndpoint();
    if (!end || !(await nativeGranted())) return false;
    return !!(await rpc<Kind[] | null>('push_state', { p_endpoint: end }));
  }
  const sub = await current();
  if (!sub || Notification.permission !== 'granted') return false;
  return !!(await rpc<Kind[] | null>('push_state', { p_endpoint: sub.endpoint }));
}
export async function pushEnable(boss: boolean) {
  const kinds: Kind[] = boss ? ['team', 'call', 'approval'] : ['team', 'call'];
  if (isNative()) {
    await nativeRegister(kinds, true);
    return;
  }
  const ok = await Notification.requestPermission();   // أولاً ومن نقرة المستخدم مباشرة
  if (ok !== 'granted') throw new Error(ok === 'denied' ? 'الإشعارات محظورة في إعدادات المتصفح لهذا الموقع. اسمح بها من إعدادات الموقع ثم حاول مرة أخرى.' : 'لم يكتمل السماح بالإشعارات. اضغط «تفعيل» واختر «سماح».');
  const reg = await registration();
  if (!reg) throw new Error('لم يجهز التطبيق بعد. أعد تحميل الصفحة ثم حاول مرة أخرى.');
  let sub = await reg.pushManager.getSubscription();
  try { sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) }); } catch { throw new Error('تعذّر الاشتراك في الإشعارات. تأكد من الإنترنت ومن تحديث المتصفح.'); }
  await register(sub, kinds);
}
export async function pushDisable() {
  try { localStorage.removeItem(PUSH_KEY); } catch { /* نكمل */ }
  if (isNative()) { await LivePush.stop().catch(() => undefined); const end = liveEndpoint(); if (end) await sb.rpc('push_off', { p_endpoint: end }); return; }
  const sub = await current();
  if (!sub) return;
  await sb.rpc('push_off', { p_endpoint: sub.endpoint });
  await sub.unsubscribe().catch(() => false);
}
/** عند الفتح: إن ضاع اشتراك الجهاز (جدّده المتصفح) نعيده بهدوء */
export async function pushSync() {
  try {
    const s = JSON.parse(localStorage.getItem(PUSH_KEY) || 'null') as { uid: string; kinds: Kind[] } | null;
    if (!s || s.uid !== await uid()) return;
    if (isNative()) {
      if (!(await nativeGranted())) return;
      await nativeRegister(s.kinds);   // نعيد التسجيل ونتأكد أن الاتصال يعمل
      return;
    }
    if (!pushSupported() || Notification.permission !== 'granted') return;
    if (await pushOn()) return;
    const reg = await registration();
    if (reg) await register(await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) }), s.kinds);
  } catch { /* نحاول في المرة القادمة */ }
}
export async function pushTest() {
  const endpoint = isNative() ? liveEndpoint() : (await current())?.endpoint || '';
  const token = (await sb.auth.getSession()).data.session?.access_token || '';
  let res: Response;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/push-send`, {
      method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'test', endpoint }),
    });
  } catch { throw new Error('تعذّر الاتصال. تأكد من الإنترنت.'); }
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error || 'تعذّر إرسال التجربة.');
}
export const signOut = async () => {
  await Promise.race([pushDisable().catch(() => undefined), new Promise((r) => setTimeout(r, 3000))]);
  await sb.auth.signOut();
  // داخل تطبيق برايم كاش: بعد الخروج نعود إلى شاشة دخوله (المالك والكاشير والعمال)
  if (isNative()) location.replace(PANEL_URL);
};
