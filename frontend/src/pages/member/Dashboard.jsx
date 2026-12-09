import { Link } from 'react-router-dom';
import {
  Apple, Beef, CalendarDays, Check, ChevronRight, Clock, Dumbbell, Flame, Layers, ListChecks, MessageCircle, Play, Plus, QrCode, Scale, TrendingUp,
} from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import { dayLabel, kcal, kg, MEAL_LABEL } from '../../lib/format.js';
import { DemoLabel, ErrorNote, Loading, Notice } from '../../components/ui.jsx';
import { COLORS, Ring, WeightChart } from '../../components/viz.jsx';
import { HostSays } from '../../components/Host.jsx';
import { HOST } from '../../assets/art.js';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Good evening';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function Card({ children, className = '' }) {
  return <section className={`panel ${className}`}>{children}</section>;
}

function CardHead({ icon: Icon, title, to, linkLabel }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-[17px] font-bold tracking-[-0.01em]">
        {Icon && <Icon className="h-[18px] w-[18px] text-brand-bright" aria-hidden="true" />}
        {title}
      </h2>
      {to && (
        <Link to={to} className="flex items-center gap-0.5 rounded-full px-2 py-1 text-[13.5px] font-semibold text-steel hover:bg-brand-soft hover:text-brand">
          {linkLabel}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

function hostLine(d) {
  const t = d.summary.targets;
  const w = d.workoutToday;
  if (!d.profileComplete) return 'Tell me your goal, body stats and food budget. I’ll send your plans to your coach. It takes about two minutes.';
  if (w && w.doneToday) {
    if (t && d.summary.totals.protein < t.protein * 0.9) return `Workout done, nice work! You still need about ${Math.round(t.protein - d.summary.totals.protein)} g of protein today.`;
    return 'Workout done and fuel on track. Rest up, you earned it.';
  }
  if (w && !d.checkedInToday) return `${w.name} day today. Show your QR code at the desk and let’s get it done.`;
  if (w) return `You’re checked in. ${w.name} day is ${w.exercises} exercises, about ${w.minutes} minutes.`;
  const goal = d.trainingDaysPerWeek || 3;
  if (d.checkinsThisWeek >= goal) return `Weekly goal done: ${d.checkinsThisWeek} gym days this week. Keep the streak alive.`;
  return `${d.checkinsThisWeek} of ${goal} gym days so far this week. Let’s keep it moving.`;
}

function Hero({ first, d }) {
  return (
    <section className="pt-1">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[16px] font-medium text-steel sm:text-[18px]">{greeting()}</p>
        <DemoLabel show={d.isDemo} />
        {d.membership && (
          <span className="inline-flex items-center rounded-full bg-chalk-2 px-2.5 py-1 text-[12px] font-semibold text-steel">
            {d.membership.planId?.name} until {dayLabel(d.membership.endDate, { day: 'numeric', month: 'short' })}
          </span>
        )}
      </div>
      <h1 className="mt-0.5 font-display text-[38px] font-extrabold leading-none tracking-[-0.04em] [overflow-wrap:anywhere] sm:text-[50px]">{first}</h1>
      <HostSays className="mt-4 max-w-[640px]" pose={!d.profileComplete ? 'clipboard' : d.workoutToday?.doneToday ? 'cheer' : 'avatar'}>
        {hostLine(d)}
      </HostSays>
      {!d.profileComplete && (
        <Link to="/app/start" className="btn-primary ml-[78px] mt-3 sm:ml-[90px]">
          Set up my plan <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}

function WeekStreak({ d }) {
  return (
    <Card className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:gap-5 sm:px-6">
      <div className="flex shrink-0 items-center gap-2.5 sm:pr-1">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft">
          <Flame className="h-7 w-7 fill-brand-bright text-brand-bright" aria-hidden="true" />
        </span>
        <div>
          <p className="num text-[30px] font-extrabold leading-none">{d.streak}</p>
          <p className="text-[12.5px] font-semibold text-steel">Day streak</p>
        </div>
        <p className="ml-auto text-right text-[13px] text-steel sm:hidden">
          <span className="num text-[16px] font-extrabold text-ink">{d.checkinsThisWeek}</span> of {d.trainingDaysPerWeek} days this week
        </p>
      </div>
      <span className="hidden h-12 w-px bg-rule sm:block" aria-hidden="true" />
      <ol className="grid flex-1 grid-cols-7 gap-1" aria-label="Check-ins this week">
        {d.week.map((w, i) => {
          const today = w.date === d.today;
          return (
            <li key={w.date} className="flex flex-col items-center gap-1.5">
              <span className={`text-[11px] font-semibold sm:text-[13px] ${today ? 'text-brand' : 'text-steel'}`}>{WEEKDAYS[i]}</span>
              <span
                title={`${dayLabel(w.date)}: ${w.present ? 'checked in' : w.future ? 'coming up' : 'no visit'}`}
                className={`flex h-9 w-9 items-center justify-center rounded-full sm:h-10 sm:w-10 ${
                  w.present ? 'pop-in bg-brand-soft-2 text-brand' : today ? 'border-2 border-dashed border-brand-bright' : w.future ? 'border-2 border-rule' : 'bg-chalk-2'
                }`}
                style={w.present ? { animationDelay: `${i * 70}ms` } : undefined}
              >
                {w.present && <Check className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={3} aria-label="Checked in" />}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function TodayWorkout({ d }) {
  const w = d.workoutToday;
  return (
    <section className="surface-brand relative min-h-[210px] overflow-hidden rounded-[var(--radius-panel)] p-5 sm:p-6">
      <span className="pointer-events-none absolute -bottom-16 -right-10 h-56 w-56 rounded-full bg-brand-bright/60" aria-hidden="true" />
      <img src={HOST.lift} alt="" className="pointer-events-none absolute bottom-0 right-0 h-[92%] max-h-[230px] select-none object-contain object-bottom" />
      <div className="relative max-w-[62%] xl:max-w-[60%]">
        <p className="flex items-center gap-2 text-[14px] font-semibold text-pop">
          <Dumbbell className="h-4 w-4" aria-hidden="true" /> Today's workout
        </p>
        {w ? (
          <>
            <h2 className="mt-1.5 text-[28px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[32px]">{w.name} day</h2>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-white/80">
              <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" aria-hidden="true" />~{w.minutes} min</span>
              <span className="flex items-center gap-1.5"><ListChecks className="h-4 w-4" aria-hidden="true" />{w.exercises} exercises</span>
              <span className="flex items-center gap-1.5"><Layers className="h-4 w-4" aria-hidden="true" />{w.sets} sets</span>
            </p>
            <Link to="/app/workout" className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[15px] font-bold text-brand shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98]">
              {w.doneToday ? <Check className="h-4 w-4" strokeWidth={3} /> : <Play className="h-4 w-4 fill-brand" />}
              {w.doneToday ? 'Done today' : 'Start workout'}
            </Link>
          </>
        ) : (
          <>
            <h2 className="mt-1.5 text-[26px] font-extrabold leading-tight tracking-[-0.03em]">{d.planStatus.workout === 'waiting' ? 'Plan waiting for your coach' : 'No workout plan yet'}</h2>
            <Link to="/app/workout" className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[15px] font-bold text-brand">
              Open workout <ChevronRight className="h-4 w-4" />
            </Link>
          </>
        )}
      </div>
    </section>
  );
}

function RingTile({ icon: Icon, label, value, unit, max, color, to }) {
  return (
    <Link to={to} className="panel flex flex-col justify-between gap-3 p-3.5 transition-transform hover:-translate-y-0.5 sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-full" style={{ background: `${color}1f`, color }}>
          <Icon className="h-[17px] w-[17px]" aria-hidden="true" />
        </span>
        <Ring value={value} max={max} size={46} stroke={6} color={color} label={`${label}: ${Math.round(value)} of ${max ? Math.round(max) : 'no target'}`} />
      </div>
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-steel">{label}</p>
        <p className="mt-0.5 leading-tight">
          <span className="num text-[22px] font-extrabold sm:text-[24px]">{kcal(value)}</span>
          <span className="block text-[12px] font-medium text-steel sm:inline">{max ? ` / ${kcal(max)} ${unit}` : ' no target yet'}</span>
        </p>
      </div>
    </Link>
  );
}

function Rings({ d }) {
  const t = d.summary.targets;
  const over = t && d.summary.totals.calories > t.calories * 1.05;
  return (
    <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
      <RingTile icon={Flame} label="Calories" value={d.summary.totals.calories} max={t?.calories} unit="kcal" color={over ? COLORS.red : COLORS.brand} to="/app/meals" />
      <RingTile icon={Beef} label="Protein" value={d.summary.totals.protein} max={t?.protein} unit="g" color={COLORS.protein} to="/app/meals" />
      <RingTile icon={CalendarDays} label="Gym days" value={d.checkinsThisWeek} max={d.trainingDaysPerWeek} unit="days" color={COLORS.carbs} to="/app/attendance" />
    </div>
  );
}

function ProgressCard({ d }) {
  const ws = (d.weights || []).slice(-10);
  return (
    <Card className="p-4 sm:p-5">
      <CardHead icon={TrendingUp} title="Your progress" to="/app/progress" linkLabel="Details" />
      {ws.length > 1 ? (
        <div className="-mx-1 mt-2">
          <WeightChart points={ws} height={150} compact />
        </div>
      ) : (
        <p className="mt-6 text-[14px] text-steel">Log your weight twice to see your trend line.</p>
      )}
    </Card>
  );
}

function BodyCard({ d }) {
  const ws = d.weights || [];
  const change = ws.length > 1 ? Math.round((ws[ws.length - 1].weightKg - ws[0].weightKg) * 10) / 10 : null;
  const good = change !== null && ((d.goal === 'lose' && change < 0) || (d.goal === 'gain' && change > 0));
  return (
    <Card className="p-4 sm:p-5">
      <CardHead icon={Scale} title="Body stats" to="/app/progress" linkLabel="Log" />
      <div className="mt-3 grid grid-cols-[1fr_auto] items-center gap-2">
        <dl className="space-y-3">
          <div className="flex flex-col-reverse">
            <dt className="mt-1 text-[13px] text-steel">Weight</dt>
            <dd className="num text-[28px] font-extrabold leading-none">{d.body.weightKg ? kg(d.body.weightKg) : '—'}</dd>
          </div>
          <div className="flex flex-col-reverse">
            <dt className="mt-1 text-[13px] text-steel">BMI</dt>
            <dd className="num text-[28px] font-extrabold leading-none">{d.body.bmi ?? '—'}</dd>
          </div>
        </dl>
        <div className="flex h-[104px] w-[104px] flex-col items-center justify-center rounded-full bg-brand-soft text-center">
          {change !== null ? (
            <>
              <span className={`num text-[22px] font-extrabold leading-none ${good ? 'text-brand' : 'text-ink'}`}>
                {change > 0 ? '+' : ''}
                {change}
              </span>
              <span className="mt-1 text-[11.5px] font-semibold text-steel">kg since start</span>
            </>
          ) : (
            <Scale className="h-9 w-9 text-brand" aria-hidden="true" />
          )}
        </div>
      </div>
    </Card>
  );
}

function MealsToday({ d }) {
  // How many meals of each type were logged today; each planned meal uses one up.
  const left = Object.fromEntries((d.summary.byMeal || []).map((m) => [m.mealType, m.count]));
  return (
    <Card className="relative overflow-hidden p-4 sm:p-5">
      <CardHead icon={Apple} title="Today's meals" to="/app/diet" linkLabel="Plan" />
      {d.todayPlan ? (
        <ul className="relative mt-4 space-y-2">
          {d.todayPlan.meals.map((m, i) => {
            const done = (left[m.mealType] || 0) > 0;
            if (done) left[m.mealType] -= 1;
            const cals = m.items.reduce((s, it) => s + it.calories, 0);
            return (
              <li key={i} className={`flex items-center gap-3 rounded-[16px] px-3 py-2.5 ${done ? 'bg-brand-soft/70' : 'bg-chalk'}`}>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${done ? 'bg-brand text-white' : 'border-2 border-rule bg-white'}`}>
                  {done && <Check className="h-4 w-4" strokeWidth={3} aria-label="Logged" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-bold">{MEAL_LABEL[m.mealType]}</p>
                  <p className="line-clamp-2 text-[13px] leading-snug text-steel">{m.items.map((it) => it.name).join(', ')}</p>
                </div>
                <span className="num shrink-0 text-[16px] font-bold">{kcal(cals)}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="relative mt-4 text-[14px] text-steel">
          {d.planStatus.diet === 'waiting' ? 'Your diet plan is waiting for your coach.' : 'No approved diet plan yet.'}{' '}
          <Link to="/app/diet" className="font-semibold text-brand underline underline-offset-4">Open diet plan</Link>
        </p>
      )}
      <Link to="/app/log" className="btn-primary mt-4 w-full">
        <Plus className="h-4 w-4" /> Log a meal
      </Link>
    </Card>
  );
}

function TargetsCard({ d }) {
  if (!d.nextTargets?.length) return null;
  return (
    <Card className="p-4 sm:p-5">
      <CardHead icon={Dumbbell} title="Next lift targets" to="/app/workout" linkLabel="Workout" />
      <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {d.nextTargets.map((t) => (
          <li key={t._id} className="flex items-center justify-between gap-3 rounded-[16px] bg-chalk px-3.5 py-2.5">
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold leading-snug">{t.exerciseId?.name}</span>
              {(t.source === 'coach' || t.flag === 'stalled') && (
                <span className={`text-[11.5px] font-bold ${t.flag === 'stalled' ? 'text-plate-red' : 'text-plate-blue'}`}>{t.flag === 'stalled' ? 'Stalled, ask your coach' : 'Set by your coach'}</span>
              )}
            </span>
            <span className="num shrink-0 text-[17px] font-extrabold">
              {t.weightKg} kg × {t.reps}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function PlanTiles({ d }) {
  const tiles = [
    { to: '/app/workout', icon: Dumbbell, title: 'Workout', sub: `${d.trainingDaysPerWeek} days a week` },
    { to: '/app/diet', icon: Apple, title: 'Nutrition', sub: d.summary.targets ? `${kcal(d.summary.targets.calories)} kcal a day` : 'Not approved yet' },
    { to: '/app/attendance', icon: QrCode, title: 'Check-in', sub: d.checkedInToday ? 'You are in today' : 'Show your QR code' },
    { to: '/app/chat', icon: MessageCircle, title: 'Food assistant', sub: 'What should I eat?' },
  ];
  return (
    <Card className="p-4 sm:p-5">
      <CardHead icon={CalendarDays} title="My plan" />
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {tiles.map((t, i) => (
          <Link key={t.to} to={t.to} className={`flex min-h-[64px] flex-col items-start gap-2 rounded-[18px] px-3 py-3 transition-colors min-[400px]:flex-row min-[400px]:items-center min-[400px]:gap-3 ${i === 0 ? 'bg-brand text-white hover:bg-brand-2' : 'bg-chalk hover:bg-brand-soft'}`}>
            <t.icon className={`h-6 w-6 shrink-0 ${i === 0 ? 'text-pop' : 'text-brand'}`} aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-[14px] font-bold leading-tight">{t.title}</span>
              <span className={`mt-0.5 block text-[12px] leading-snug ${i === 0 ? 'text-white/80' : 'text-steel'}`}>{t.sub}</span>
            </span>
          </Link>
        ))}
      </div>
    </Card>
  );
}

function Milestones({ d }) {
  const t = d.summary.targets;
  const list = [
    { key: 'first', label: 'First check-in', done: d.totalCheckins >= 1 },
    { key: 's3', label: '3-day streak', done: d.streak >= 3 },
    { key: 's7', label: '7-day streak', done: d.streak >= 7 },
    { key: 'v25', label: '25 gym visits', done: d.totalCheckins >= 25 },
    { key: 'plan', label: 'Plan approved', done: d.planStatus.diet === 'approved' },
    { key: 'prot', label: 'Protein goal today', done: !!t && d.summary.totals.protein >= t.protein * 0.9 },
  ];
  const earned = list.filter((m) => m.done).length;
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <img src={HOST.cheer} alt="" className="h-16 w-16 shrink-0 select-none rounded-full bg-brand-soft object-cover object-top" />
        <div>
          <h2 className="text-[17px] font-bold">Milestones</h2>
          <p className="text-[13px] text-steel">
            <span className="num text-[15px] font-extrabold text-brand">{earned}</span> of {list.length} earned
          </p>
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-2">
        {list.map((m) => (
          <li key={m.key} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-bold ${m.done ? 'bg-brand-soft text-brand' : 'bg-chalk text-steel'}`}>
            {m.done ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" /> : <span className="h-1.5 w-1.5 rounded-full bg-steel-2" aria-hidden="true" />}
            {m.label}
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function MemberDashboard() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi('/dashboard/member');
  if (loading && !data) return <Loading label="Loading your day" />;
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  const d = data;
  const first = user.name.split(' ')[0];

  return (
    <div className="space-y-4 sm:space-y-5">
      {d.membership && ['expired', 'frozen'].includes(d.membership.status) && (
        <Notice tone="warn">
          {d.membership.status === 'expired'
            ? `Your ${d.membership.planId?.name || ''} membership ended on ${dayLabel(d.membership.endDate)}. Renew at the front desk to check in again.`
            : 'Your membership is frozen. Ask the front desk to unfreeze it before you check in.'}
        </Notice>
      )}
      {!d.membership && (
        <Notice tone="info">You do not have a membership yet. Ask the front desk to add one so you can check in.</Notice>
      )}
      {d.planStatus.diet === 'rejected' && d.planStatus.dietRejection && (
        <Notice tone="warn">
          Your coach did not approve the last diet plan: “{d.planStatus.dietRejection}”. <Link to="/app/diet" className="font-semibold underline underline-offset-4">Request a new plan</Link>
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <Hero first={first} d={d} />
          <WeekStreak d={d} />
          <div className="xl:hidden">
            <TodayWorkout d={d} />
          </div>
          <Rings d={d} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
            <ProgressCard d={d} />
            <BodyCard d={d} />
          </div>
          <TargetsCard d={d} />
        </div>
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <div className="hidden xl:block">
            <TodayWorkout d={d} />
          </div>
          <MealsToday d={d} />
          <PlanTiles d={d} />
          <Milestones d={d} />
        </div>
      </div>
      <p className="px-4 text-center text-[12px] text-steel">{d.disclaimer}</p>
    </div>
  );
}
