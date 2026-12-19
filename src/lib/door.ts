// =========================================================
// برايم تيم — باب العمل (pv_0104): ما فرضته الإدارة (القفل بالرمز، الإشعارات، الصوت)، والراتب، والدخول بالبصمة.
// القفل الحقيقي في القاعدة (الشبكة والدوام)؛ هذه الشاشات تشرح السبب للعامل فقط.
// =========================================================
import { registerPlugin } from '@capacitor/core';
import { isNative, openToken, rpc, sb, teamPost } from './api';

export interface Pay {
  pay_period: 'daily' | 'weekly' | 'monthly'; pay_day: number; salary: number; period_start: string; today: string;
  paid_salary: number; advance: number; bonus: number; deduction: number; due: number; left: number;
  last: Array<{ kind: string; amount: number; at: string; note: string | null }>;
}
export interface Rules { bio: boolean; pin_lock: boolean; push_must: boolean; sound_must: boolean; remind_min: number | null; show_pay: boolean; pay: Pay | null }
export const myRules = (cafe: string) => rpc<Rules>('team_my_rules', { p_cafe: cafe });

// ---------- القفل بالرمز عند فتح التطبيق (مرة لكل فتح) ----------
const OPEN = 'pt-unlocked';
export const unlocked = (uid: string) => { try { return sessionStorage.getItem(OPEN) === uid; } catch { return true; } };
export const unlock = (uid: string) => { try { sessionStorage.setItem(OPEN, uid); } catch { /* بلا تخزين */ } };
export const myId = async () => (await sb.auth.getSession()).data.session?.user.id || '';

// ---------- موعد القبض (نفس حساب الخادم) ----------
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (ymd: string, n: number) => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
function dueIn(p: Pay, start: string): string {
  if (p.pay_period === 'daily') return start;
  if (p.pay_period === 'weekly') return addDays(start, Math.min(Math.max(p.pay_day, 1), 7) - 1);
  const [y, m] = start.split('-').map(Number);
  return `${start.slice(0, 7)}-${String(Math.min(Math.max(p.pay_day, 1), new Date(Date.UTC(y, m, 0)).getUTCDate())).padStart(2, '0')}`;
}
/** موعد القبض القادم: موعد هذه الفترة ما دام لك مبلغ باقٍ، وإلا موعد الفترة التالية */
export function payDate(p: Pay): { date: string; late: boolean } {
  const d = dueIn(p, p.period_start);
  if (p.left > 0) return { date: d, late: d < p.today };
  const next = p.pay_period === 'daily' ? addDays(p.period_start, 1) : p.pay_period === 'weekly' ? addDays(p.period_start, 7)
    : (() => { const [y, m] = p.period_start.split('-').map(Number); return iso(new Date(Date.UTC(y, m, 1, 12))); })();
  return { date: dueIn(p, next), late: false };
}

// ---------- البصمة: لا تغادر الجوال. يُحفظ على الخادم مفتاح عام فقط ----------
interface DoorPlugin {
  available(): Promise<{ ok: boolean }>;
  enroll(o: { challenge: string }): Promise<{ key: string; pub: string; sig: string }>;
  sign(o: { key: string; challenge: string }): Promise<{ sig: string }>;
  close(): Promise<void>;
}
const Door = registerPlugin<DoorPlugin>('Door');
/** إغلاق التطبيق بعد انتهاء الدوام (في تطبيق أندرويد؛ في المتصفح تبقى شاشة «انتهى دوامك») */
export const closeApp = () => { if (isNative()) Door.close().catch(() => undefined); };

interface Saved { id: string; user: string }
const BIO = 'pt-bio';
const saved = (): Saved[] => { try { return JSON.parse(localStorage.getItem(BIO) || '[]') as Saved[]; } catch { return []; } };
const store = (v: Saved[]) => { try { localStorage.setItem(BIO, JSON.stringify(v.slice(0, 5))); } catch { /* بلا تخزين */ } };
export const bioMine = (uid?: string) => saved().some((x) => !uid || x.user === uid);
export const bioForget = (uid: string) => store(saved().filter((x) => x.user !== uid));
export async function bioReady(): Promise<boolean> {
  try {
    if (isNative()) return (await Door.available()).ok;
    return 'PublicKeyCredential' in window && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch { return false; }
}
export const bioError = (e: unknown) => {
  const x = e as { name?: string; message?: string };
  if (/NotAllowed|cancel|Abort/i.test(`${x?.name} ${x?.message}`)) return 'أُلغيت البصمة.';
  return /[؀-ۿ]/.test(x?.message || '') ? x.message! : 'تعذّرت قراءة البصمة على هذا الجهاز.';
};
const toBuf = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0)).buffer as ArrayBuffer;
const toB64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const device = () => {
  const u = navigator.userAgent;
  return `${isNative() ? 'تطبيق ' : ''}${/iPhone|iPad/.test(u) ? 'آيفون' : /Android/.test(u) ? u.match(/Android [^;]+; ([^;)]+)/)?.[1] || 'أندرويد' : 'حاسوب'}`.slice(0, 80);
};
interface Start { id: string; options: { challenge: string } & Record<string, unknown> }

export async function bioEnable(uid: string) {
  const s = await teamPost<Start>({ action: 'bio-start' }, true);
  let out: Record<string, unknown>;
  if (isNative()) out = { app: await Door.enroll({ challenge: s.options.challenge }) };
  else {
    const o = s.options as unknown as PublicKeyCredentialCreationOptions & { challenge: string; user: { id: string; name: string; displayName: string } };
    const c = await navigator.credentials.create({ publicKey: { ...o, challenge: toBuf(s.options.challenge), user: { ...o.user, id: toBuf(o.user.id) }, excludeCredentials: [] } }) as PublicKeyCredential;
    const r = c.response as AuthenticatorAttestationResponse;
    out = { response: { id: c.id, rawId: toB64(c.rawId), type: c.type, clientExtensionResults: {}, response: { clientDataJSON: toB64(r.clientDataJSON), attestationObject: toB64(r.attestationObject), transports: r.getTransports?.() ?? ['internal'] } } };
  }
  const r = await teamPost<{ key: string }>({ action: 'bio-add', id: s.id, device: device(), ...out }, true);
  store([{ id: r.key, user: uid }, ...saved().filter((x) => x.user !== uid)]);
}
/** البصمة ثم فتح جلسة الحساب. uid: بصمة هذا الحساب وحده (لفتح الشاشة المقفلة) */
export async function bioLogin(uid?: string) {
  const mine = saved().filter((x) => !uid || x.user === uid);
  const s = await teamPost<Start>({ action: 'bio-login-start', ids: mine.map((x) => x.id) });
  let out: Record<string, unknown>;
  if (isNative()) { const key = mine[0].id; out = { app: { key, ...(await Door.sign({ key, challenge: s.options.challenge })) } }; }
  else {
    const o = s.options as unknown as { allowCredentials: Array<{ id: string; type: 'public-key' }> } & Record<string, unknown>;
    const c = await navigator.credentials.get({ publicKey: { ...o, challenge: toBuf(s.options.challenge), allowCredentials: o.allowCredentials.map((x) => ({ ...x, id: toBuf(x.id) })) } as PublicKeyCredentialRequestOptions }) as PublicKeyCredential;
    const r = c.response as AuthenticatorAssertionResponse;
    out = { response: { id: c.id, rawId: toB64(c.rawId), type: c.type, clientExtensionResults: {}, response: { clientDataJSON: toB64(r.clientDataJSON), authenticatorData: toB64(r.authenticatorData), signature: toB64(r.signature), userHandle: r.userHandle ? toB64(r.userHandle) : undefined } } };
  }
  const r = await teamPost<{ token_hash: string }>({ action: 'bio-login', id: s.id, ...out });
  await openToken(r.token_hash);
  unlock(await myId());
}

// ---------- صوت النداء ----------
const SOUND = 'pt-sound';
let must = false;
let ctx: AudioContext | null = null;
export const forceSound = (on: boolean) => { must = on; };
export const soundOn = () => { try { return must || localStorage.getItem(SOUND) !== 'off'; } catch { return true; } };
export const setSound = (on: boolean) => { try { localStorage.setItem(SOUND, on ? 'on' : 'off'); } catch { /* نكمل */ } if (on) beep(1); };
// المتصفح لا يسمح بالصوت قبل أول لمسة
document.addEventListener('pointerdown', () => { try { ctx ||= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); } catch { /* غير مدعوم */ } }, true);
export function beep(times = 2) {
  if (!soundOn() || !ctx || ctx.state !== 'running') return;
  for (let i = 0; i < times; i++) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.32;
    o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    o.start(t); o.stop(t + 0.28);
  }
}
