import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { dayLabel, kcal } from '../lib/format.js';

// Theme colours come from CSS variables, so charts follow light and dark mode.
export const COLORS = {
  brand: 'var(--color-brand)',
  bright: 'var(--color-brand-bright)',
  light: 'var(--color-brand-light)',
  soft: 'var(--color-brand-soft)',
  protein: '#E8336D',
  carbs: '#F5A524',
  fat: '#12A594',
  red: 'var(--color-plate-red)',
  grid: 'var(--color-chalk-2)',
  steel: 'var(--color-steel)',
  paper: 'var(--color-paper)',
};

/** A progress ring. Fills once on load (respects reduced motion via CSS). */
export function Ring({ value = 0, max, size = 64, stroke = 7, color = COLORS.brand, track = COLORS.soft, children, label }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ratio = max ? Math.max(0, Math.min(value / max, 1)) : 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          className="ring-anim"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - ratio)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ '--ring-c': c }}
        />
      </svg>
      {children && <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>}
    </div>
  );
}

/** Today's calories as a big ring with what is left in the middle. */
export function PlateRing({ eaten = 0, target, size = 210 }) {
  const remaining = target ? Math.round(target - eaten) : null;
  const over = target ? eaten > target * 1.05 : false;
  return (
    <div className="mx-auto">
      <Ring
        value={eaten}
        max={target || 1}
        size={size}
        stroke={Math.round(size / 9)}
        color={over ? COLORS.red : COLORS.brand}
        label={target ? `${kcal(eaten)} of ${kcal(target)} calories eaten today` : `${kcal(eaten)} calories eaten today`}
      >
        {target ? (
          <>
            <span className={`num text-[44px] font-extrabold leading-none ${remaining < 0 ? 'text-plate-red' : 'text-ink'}`}>{kcal(Math.abs(remaining))}</span>
            <span className="mt-1 text-[13px] font-semibold text-steel">{remaining < 0 ? 'kcal over' : 'kcal left'}</span>
          </>
        ) : (
          <>
            <span className="num text-[40px] font-extrabold leading-none">{kcal(eaten)}</span>
            <span className="mt-1 text-[13px] font-semibold text-steel">kcal eaten</span>
          </>
        )}
      </Ring>
    </div>
  );
}

export const MACROS = [
  { key: 'protein', label: 'Protein', color: COLORS.protein },
  { key: 'carbs', label: 'Carbs', color: COLORS.carbs },
  { key: 'fat', label: 'Fat', color: COLORS.fat },
];

export function MacroBars({ totals, targets }) {
  return (
    <div className="space-y-3.5">
      {MACROS.map((m) => {
        const eaten = totals?.[m.key] || 0;
        const target = targets?.[m.key];
        const pct = target ? Math.min(100, (eaten / target) * 100) : 0;
        return (
          <div key={m.key}>
            <div className="mb-1.5 flex items-baseline justify-between text-[14px]">
              <span className="flex items-center gap-2 font-semibold">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: m.color }} aria-hidden="true" />
                {m.label}
              </span>
              <span className="text-steel">
                <span className="num text-[16px] font-bold text-ink">{Math.round(eaten)}</span>
                {target ? ` / ${Math.round(target)} g` : ' g'}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-chalk-2">
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: m.color, transition: 'width 700ms cubic-bezier(0.22,1,0.36,1)' }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

const axis = { fontSize: 12, fill: COLORS.steel, fontFamily: 'DM Sans Variable' };
const tooltipStyle = { borderRadius: 14, border: 'none', boxShadow: '0 12px 30px -12px rgba(24,33,27,.35)', fontFamily: 'DM Sans Variable', fontSize: 14, background: 'var(--color-paper)', color: 'var(--color-ink)' };

export function WeightChart({ points, height = 220, compact = false }) {
  if (!points?.length) return null;
  const data = points.map((p) => ({ date: p.date, weight: p.weightKg }));
  const ws = data.map((d) => d.weight);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: compact ? -30 : -12 }}>
        <defs>
          <linearGradient id="wfill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={COLORS.brand} stopOpacity={0.28} />
            <stop offset="100%" stopColor={COLORS.brand} stopOpacity={0} />
          </linearGradient>
        </defs>
        {!compact && <CartesianGrid stroke={COLORS.grid} vertical={false} />}
        <XAxis dataKey="date" tick={axis} tickFormatter={(d) => dayLabel(d, { day: 'numeric', month: 'short' })} axisLine={false} tickLine={false} minTickGap={28} />
        <YAxis tick={compact ? false : axis} domain={[Math.floor(Math.min(...ws) - 1), Math.ceil(Math.max(...ws) + 1)]} axisLine={false} tickLine={false} width={44} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => dayLabel(d)} formatter={(v) => [`${v} kg`, 'Weight']} />
        <Area type="monotone" dataKey="weight" stroke={COLORS.brand} strokeWidth={2.75} fill="url(#wfill)" dot={{ r: 3.5, fill: COLORS.paper, stroke: COLORS.brand, strokeWidth: 2 }} activeDot={{ r: 5, fill: COLORS.brand }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function CheckinsChart({ data, height = 220 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
        <CartesianGrid stroke={COLORS.grid} vertical={false} />
        <XAxis dataKey="date" tick={axis} tickFormatter={(d) => dayLabel(d, { day: 'numeric', month: 'short' })} axisLine={false} tickLine={false} minTickGap={18} />
        <YAxis tick={axis} allowDecimals={false} axisLine={false} tickLine={false} width={40} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => dayLabel(d)} formatter={(v) => [v, 'Check-ins']} cursor={{ fill: COLORS.soft }} />
        <Bar dataKey="count" fill={COLORS.brand} radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ExerciseChart({ data, height = 200 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
        <CartesianGrid stroke={COLORS.grid} vertical={false} />
        <XAxis dataKey="date" tick={axis} tickFormatter={(d) => dayLabel(d, { day: 'numeric', month: 'short' })} axisLine={false} tickLine={false} />
        <YAxis tick={axis} axisLine={false} tickLine={false} width={44} domain={[(m) => Math.max(0, Math.floor(m - 5)), (m) => Math.ceil(m + 5)]} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => dayLabel(d)} formatter={(v) => [`${v} kg`, 'Top set']} />
        <Line type="stepAfter" dataKey="weight" stroke={COLORS.brand} strokeWidth={2.75} dot={{ r: 3.5, fill: COLORS.paper, stroke: COLORS.brand, strokeWidth: 2 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

// Risk levels as a single stacked bar with counts.
export function RiskStack({ levels }) {
  const parts = [
    { key: 'high', label: 'High', color: COLORS.red },
    { key: 'medium', label: 'Medium', color: '#F5A524' },
    { key: 'low', label: 'Low', color: COLORS.brand },
    { key: 'not_scored', label: 'New, not scored', color: 'var(--color-steel-2)' },
  ];
  const total = parts.reduce((s, p) => s + (levels?.[p.key] || 0), 0) || 1;
  return (
    <div>
      <div className="flex h-4 gap-1 overflow-hidden rounded-full">
        {parts.map((p) => (levels?.[p.key] ? <div key={p.key} className="rounded-full" style={{ width: `${(levels[p.key] / total) * 100}%`, background: p.color }} title={`${p.label}: ${levels[p.key]}`} /> : null))}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-2.5">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center justify-between rounded-[16px] bg-chalk px-3.5 py-2.5">
            <span className="flex items-center gap-2 text-[14px] font-semibold">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
              {p.label}
            </span>
            <span className="num text-[22px] font-extrabold">{levels?.[p.key] || 0}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AttendanceStrip({ days }) {
  return (
    <div className="flex gap-[3px]" role="img" aria-label={`${days.filter((d) => d.present).length} visits in the last ${days.length} days`}>
      {days.map((d) => (
        <span key={d.date} title={`${dayLabel(d.date)}: ${d.present ? 'checked in' : 'no visit'}`} className={`h-7 flex-1 rounded-full ${d.present ? 'bg-brand-bright' : 'bg-chalk-2'}`} />
      ))}
    </div>
  );
}
