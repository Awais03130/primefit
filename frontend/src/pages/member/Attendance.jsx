import { QRCodeSVG } from 'qrcode.react';
import { Flame } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { todayKarachi } from '../../lib/format.js';
import { ErrorNote, Loading, PageHeader, Panel } from '../../components/ui.jsx';

function monthGrid(year, month) {
  const first = new Date(Date.UTC(year, month, 1));
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // Monday first
  const cells = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d += 1) cells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  return cells;
}

function Month({ year, month, present, today }) {
  const cells = monthGrid(year, month);
  const name = new Date(Date.UTC(year, month, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const count = cells.filter((c) => c && present.has(c)).length;
  return (
    <div>
      <p className="mb-2 flex items-baseline justify-between">
        <span className="font-display text-[20px] font-semibold">{name}</span>
        <span className="text-[13px] text-steel"><span className="num text-[17px] font-semibold text-ink">{count}</span> visits</span>
      </p>
      <div className="grid grid-cols-7 gap-1 text-center text-[12px] text-steel">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span key={i} className="pb-1 font-semibold">{d}</span>
        ))}
        {cells.map((c, i) =>
          c ? (
            <span
              key={c}
              title={c}
              className={`flex aspect-square items-center justify-center rounded-full text-[13px] ${present.has(c) ? 'bg-brand font-semibold text-white' : c > today ? 'text-steel' : 'bg-chalk-2 text-steel'} ${c === today ? 'ring-2 ring-plate-yellow' : ''}`}
            >
              {Number(c.slice(-2))}
            </span>
          ) : (
            <span key={`e${i}`} />
          ),
        )}
      </div>
    </div>
  );
}

export default function Attendance() {
  const qr = useApi('/members/me/qr');
  const att = useApi('/attendance/me');
  if ((qr.loading && !qr.data) || (att.loading && !att.data)) return <Loading label="Loading attendance" />;
  if (qr.error || att.error) return <ErrorNote message={qr.error || att.error} onRetry={() => { qr.reload(); att.reload(); }} />;
  const today = todayKarachi();
  const present = new Set(att.data.items.map((a) => a.date));
  const [y, m] = today.split('-').map(Number);
  const months = [2, 1, 0].map((back) => {
    const d = new Date(Date.UTC(y, m - 1 - back, 1));
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
  });
  return (
    <div>
      <PageHeader title="Check-in" pose="phone" say="Show this code at the front desk. It refreshes each time you open this page." />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="space-y-5">
          <div className="rounded-[var(--radius-panel)] surface-brand p-6 text-center text-white">
            <div className="mx-auto w-fit rounded-[18px] bg-white p-4">
              <QRCodeSVG value={qr.data.token} size={208} level="M" fgColor="#18211B" title="Your check-in QR code" role="img" aria-label="Your check-in QR code" />
            </div>
            <p className="mt-4 font-display text-[24px] font-semibold">{qr.data.name}</p>
            <p className="num text-[20px] text-pop">{qr.data.memberCode}</p>
            <p className="mt-2 text-[13px] text-white/80">Valid for {qr.data.expiresInDays} days. Keep your screen brightness up.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="panel px-4 py-3">
              <p className="flex items-center gap-1.5 text-[13px] font-semibold text-steel"><Flame className="h-4 w-4 text-pop" /> Streak</p>
              <p className="num text-[34px] font-bold leading-none">{att.data.streak}</p>
            </div>
            <div className="panel px-4 py-3">
              <p className="text-[13px] font-semibold text-steel">All visits</p>
              <p className="num text-[34px] font-bold leading-none">{att.data.total}</p>
            </div>
          </div>
        </div>
        <Panel title="Calendar">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {months.map((mm) => (
              <Month key={`${mm.year}-${mm.month}`} {...mm} present={present} today={today} />
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
