// =========================================================
// إرسال الأخطاء إلى لوحة إدارة برايم فيو (pv_0088): يصل المدير إشعار بكل خطأ جديد.
// لا نرسل الضجيج المعتاد (انقطاع الإنترنت، تحميل نسخة جديدة، إضافات المتصفح)، ولا أكثر من 10 أخطاء في الجلسة.
// =========================================================
import { sb } from './api';

const NOISE = /ResizeObserver loop|^Script error|Non-Error promise rejection|AbortError|aborted|Failed to fetch|NetworkError|Load failed|fetch failed|TimeoutError|dynamically imported module|importing a module script|JWT expired|Refresh Token/i;
const sent = new Set<string>();
let count = 0;

export function reportError(e: unknown, source?: string) {
  try {
    if (!navigator.onLine || count >= 10) return;
    const err = (e ?? {}) as { message?: string; stack?: string; name?: string };
    const msg = (err.message ? `${err.name && err.name !== 'Error' ? `${err.name}: ` : ''}${err.message}` : String(e ?? '')).trim().slice(0, 500);
    if (!msg || msg === '[object Object]' || NOISE.test(msg)) return;
    const stack = String(err.stack || '').split('\n').slice(0, 8).join('\n').slice(0, 2000);
    const src = source || stack.match(/https?:\/\/[^\s)]+:\d+:\d+/)?.[0] || '';
    if (src && !src.startsWith(location.origin)) return;
    const key = `${msg}|${src}`;
    if (sent.has(key)) return;
    sent.add(key); count++;
    let cafe: string | null = null;
    try { cafe = localStorage.getItem('pt-place') || null; } catch { /* التخزين ممنوع */ }
    if (cafe && !/^[0-9a-f-]{36}$/i.test(cafe)) cafe = null;
    sb.rpc('pv_log_error', { p_app: 'team', p_message: msg, p_source: src || null, p_stack: stack || null, p_page: location.pathname, p_cafe: cafe })
      .then(() => undefined, () => undefined);
  } catch { /* الإبلاغ لا يكسر الصفحة أبداً */ }
}

export function watchErrors() {
  addEventListener('error', (e) => { if (e.error || e.message) reportError(e.error || e.message, e.filename ? `${e.filename}:${e.lineno}:${e.colno}` : undefined); });
  addEventListener('unhandledrejection', (e) => reportError(e.reason));
}
