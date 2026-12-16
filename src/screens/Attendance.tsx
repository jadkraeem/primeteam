// حضوري: سجل الدوام شهراً بشهر، مع مجموع الساعات وأيام التأخير.
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { dateKey, fmtDay, fmtTime, minutesText, monthKey, rpc, type Work } from '../lib/api';

interface Row { id: number; in_at: string; out_at: string | null; late_min: number; minutes: number }
const mFmt = new Intl.DateTimeFormat('ar-SY-u-nu-latn', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const shift = (k: string, n: number) => { const [y, m] = k.split('-').map(Number); return monthKey(new Date(Date.UTC(y, m - 1 + n, 15))); };

export default function Attendance({ w }: { w: Work }) {
  const [month, setMonth] = useState(monthKey);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let live = true;
    setRows(null); setErr('');
    rpc<Row[]>('pt_my_attendance', { p_cafe: w.id, p_month: month }).then((r) => { if (live) setRows(r); }).catch((e) => { if (live) setErr((e as Error).message); });
    return () => { live = false; };
  }, [w.id, month]);
  const total = rows?.reduce((s, r) => s + r.minutes, 0) ?? 0;
  const days = new Set(rows?.map((r) => dateKey(new Date(r.in_at)))).size;
  const late = rows?.filter((r) => r.late_min > 15).length ?? 0;
  const isNow = month === monthKey();
  const [y, m] = month.split('-').map(Number);

  return (
    <div className="stack">
      <div className="month">
        <button className="icon-btn" onClick={() => setMonth(shift(month, -1))} aria-label="الشهر السابق"><ChevronRight size={20} /></button>
        <b>{mFmt.format(new Date(Date.UTC(y, m - 1, 15)))}</b>
        <button className="icon-btn" onClick={() => setMonth(shift(month, 1))} disabled={isNow} aria-label="الشهر التالي"><ChevronLeft size={20} /></button>
      </div>
      <div className="stats">
        <div><span className="num">{days}</span><small>أيام عمل</small></div>
        <div><span className="num">{minutesText(total)}</span><small>مجموع الدوام</small></div>
        <div className={late ? 'is-warn' : ''}><span className="num">{late}</span><small>مرات تأخير</small></div>
      </div>
      <section className="card">
        {err ? <p className="err">{err}</p> : rows === null ? <p className="muted">جارٍ التحميل…</p> : rows.length === 0 ? <p className="empty">لا دوام مسجّل في هذا الشهر.</p> : (
          <ul className="att">
            {rows.map((r) => (
              <li key={r.id}>
                <div><b>{fmtDay(r.in_at)}</b><span className="num">{fmtTime(r.in_at)} – {r.out_at ? fmtTime(r.out_at) : 'مستمر'}</span></div>
                <div className="att-end">
                  <span className="num">{minutesText(r.minutes)}</span>
                  {r.late_min > 15 && <span className="chip warn">تأخير {r.late_min} د</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="muted small center">التأخير حتى ربع ساعة مسموح ولا يُحسب. أي خصم يحتاج موافقة الإدارة.</p>
    </div>
  );
}
