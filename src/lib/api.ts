// =========================================================
// برايم تيم — الاتصال بالخادم: الجلسة، الدخول بالرمز السري، أماكن العمل، الدوام، النداءات، الفريق، الإشعارات.
// الخادم مشترك بين كل مشاريع برايم فيو، وكل مشروع يظهر هنا بلونه وشعاره.
// =========================================================
import { createClient } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';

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
export async function teamAuth(body: Record<string, string>) {
  let res: Response;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/team`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY }, body: JSON.stringify(body) });
  } catch { throw new Error('تعذّر الاتصال. تأكد من الإنترنت.'); }
  const out = await res.json().catch(() => ({}));
  if (!res.ok || !out.token_hash) throw new Error(out.error || 'تعذّر الدخول. حاول بعد قليل.');
  const { error } = await sb.auth.verifyOtp({ token_hash: out.token_hash, type: 'email' });
  if (error) throw new Error('تعذّر الدخول. حاول مرة أخرى.');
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
const FCM_KEY = 'pt-fcm';
/** داخل تطبيق أندرويد (APK)؟ الإشعارات عندها عبر خدمة Google مباشرة، فتصل فوراً */
export const isNative = () => Capacitor.isNativePlatform();
export const isAndroid = () => /Android/i.test(navigator.userAgent);
// تطبيق واحد للجميع: «برايم كاش» الشامل (المالك والكاشير والعمال)، وشاشات العمال هذه تُفتح بداخله
export const APK_URL = 'https://github.com/jadkraeem/primecash/releases/latest/download/primecash.apk';
export const pushSupported = () => isNative() || ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);

// ---- تطبيق أندرويد: رمز الجهاز من Google ----
let tokenWait: Promise<string> | null = null;
function nativeToken(): Promise<string> {
  tokenWait ||= new Promise<string>((ok, no) => {
    const subs: Promise<{ remove: () => Promise<void> }>[] = [];
    const done = (fn: () => void) => { clearTimeout(timer); subs.forEach((s) => s.then((h) => h.remove())); fn(); };
    const fail = () => done(() => { tokenWait = null; no(new Error('تعذّر الاتصال بخدمة الإشعارات. تأكد من الإنترنت ومن تحديث «خدمات Google Play» ثم حاول مجدداً.')); });
    const timer = setTimeout(fail, 20000);
    subs.push(PushNotifications.addListener('registration', (r) => done(() => {
      try { localStorage.setItem(FCM_KEY, r.value); } catch { /* نكمل */ }
      ok(r.value);
    })));
    subs.push(PushNotifications.addListener('registrationError', fail));
    PushNotifications.register().catch(fail);
  });
  return tokenWait;
}
const savedToken = () => { try { return localStorage.getItem(FCM_KEY) || ''; } catch { return ''; } };
const nativeGranted = async () => (await PushNotifications.checkPermissions()).receive === 'granted';
async function nativeRegister(kinds: Kind[]) {
  const token = await nativeToken();
  await rpc('push_on_native', { p_token: token, p_kinds: kinds });
  try { localStorage.setItem(PUSH_KEY, JSON.stringify({ uid: await uid(), kinds })); } catch { /* نكمل */ }
}
/** يُستدعى مرة عند فتح التطبيق: نقرة على إشعار، أو إشعار وصل والتطبيق مفتوح */
export function nativePushListen(onOpen: (cafe: string) => void, onShow: (title: string, body: string) => void) {
  if (!isNative()) return;
  PushNotifications.addListener('pushNotificationActionPerformed', (a) => onOpen(String(a.notification.data?.cafe || '')));
  PushNotifications.addListener('pushNotificationReceived', (n) => onShow(String(n.title || n.data?.title || ''), String(n.body || n.data?.body || '')));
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
    const token = savedToken();
    if (!token || !(await nativeGranted())) return false;
    return !!(await rpc<Kind[] | null>('push_state', { p_endpoint: 'fcm:' + token }));
  }
  const sub = await current();
  if (!sub || Notification.permission !== 'granted') return false;
  return !!(await rpc<Kind[] | null>('push_state', { p_endpoint: sub.endpoint }));
}
export async function pushEnable(boss: boolean) {
  const kinds: Kind[] = boss ? ['team', 'call', 'approval'] : ['team', 'call'];
  if (isNative()) {
    const p = await PushNotifications.requestPermissions();
    if (p.receive !== 'granted') throw new Error('الإشعارات محظورة لهذا التطبيق. افتح إعدادات الجوال ← التطبيقات ← برايم تيم ← الإشعارات، واسمح بها.');
    // قناة عالية الأهمية: صوت واهتزاز وظهور فوق الشاشة
    await PushNotifications.createChannel({ id: 'alerts', name: 'التنبيهات', description: 'النداءات وتذكير الدوام والتنبيهات', importance: 5, visibility: 1, vibration: true, lights: true }).catch(() => undefined);
    await nativeRegister(kinds);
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
  if (isNative()) { const token = savedToken(); if (token) await sb.rpc('push_off', { p_endpoint: 'fcm:' + token }); return; }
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
      const before = savedToken(), token = await nativeToken();   // قد تجدّد Google الرمز
      if (token === before && await pushOn()) return;
      await nativeRegister(s.kinds);
      return;
    }
    if (!pushSupported() || Notification.permission !== 'granted') return;
    if (await pushOn()) return;
    const reg = await registration();
    if (reg) await register(await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) }), s.kinds);
  } catch { /* نحاول في المرة القادمة */ }
}
export async function pushTest() {
  const endpoint = isNative() ? (savedToken() ? 'fcm:' + savedToken() : '') : (await current())?.endpoint || '';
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
