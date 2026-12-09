import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Flame, QrCode } from 'lucide-react';
import { useAuth, homeFor } from '../../lib/auth.jsx';
import { BrandMark, Wordmark } from '../../components/AppShell.jsx';
import { HostSays, HostStage } from '../../components/Host.jsx';
import { HOST } from '../../assets/art.js';

const SENTENCE = 'Grilled chicken, a cup of brown rice and a green salad';
const ITEMS = [
  { name: 'Grilled chicken breast', qty: '1 breast', kcal: 250 },
  { name: 'Brown rice', qty: '1 cup cooked', kcal: 215 },
  { name: 'Green salad', qty: '1 plate', kcal: 20 },
];

function MealDemo() {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [typed, setTyped] = useState(reduce ? SENTENCE.length : 0);
  useEffect(() => {
    if (reduce || typed >= SENTENCE.length) return undefined;
    const t = setTimeout(() => setTyped((n) => n + 1), typed === 0 ? 900 : 38);
    return () => clearTimeout(t);
  }, [typed, reduce]);
  const done = typed >= SENTENCE.length;
  return (
    <div className="w-full rounded-[26px] bg-paper p-4 ring-1 ring-rule sm:p-5">
      <p className="text-[13px] font-semibold text-steel">What did you eat for lunch?</p>
      <div className="mt-2 min-h-[56px] rounded-[16px] border-2 border-brand bg-paper px-3.5 py-2.5 text-[15.5px] font-medium leading-snug">
        {SENTENCE.slice(0, typed)}
        {!done && <span className="demo-caret ml-0.5 inline-block h-[18px] w-[2px] translate-y-[3px] bg-brand" />}
      </div>
      <ul className="mt-2 min-h-[150px]">
        {done &&
          ITEMS.map((it, i) => (
            <li key={it.name} className="demo-item flex items-center justify-between border-b border-chalk-2 py-2.5 last:border-0" style={{ animationDelay: `${150 + i * 200}ms` }}>
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
                <div>
                  <p className="text-[14.5px] font-bold leading-tight">{it.name}</p>
                  <p className="text-[12px] text-steel">{it.qty}</p>
                </div>
              </div>
              <p className="num text-[20px] font-extrabold">
                {it.kcal}
                <span className="ml-1 text-[12px] font-semibold text-steel">kcal</span>
              </p>
            </li>
          ))}
      </ul>
      <div className={`surface-brand flex items-center justify-between rounded-full px-4 py-2.5 ${done ? 'demo-item' : 'opacity-0'}`} style={{ animationDelay: '800ms' }}>
        <span className="text-[13px] text-white/85">Lunch total</span>
        <span className="num text-[16px] font-extrabold text-pop">485 kcal, 52 g protein</span>
      </div>
    </div>
  );
}

function CheckInDemo() {
  return (
    <div className="flex w-full items-center gap-4 rounded-[26px] bg-paper p-4 ring-1 ring-rule sm:p-5">
      <span className="flex h-[92px] w-[92px] shrink-0 items-center justify-center rounded-[20px] bg-ink text-white">
        <QrCode className="h-14 w-14" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-[13px] font-semibold text-steel">
          <Flame className="h-4 w-4 fill-brand-bright text-brand-bright" aria-hidden="true" /> Day streak
        </p>
        <p className="num text-[34px] font-extrabold leading-none">8</p>
        <div className="mt-2 flex gap-1.5" aria-hidden="true">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <span key={i} className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold ${i < 5 ? 'bg-brand-soft-2 text-brand' : 'bg-chalk-2 text-steel'}`}>
              {d}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function SetsDemo() {
  const rows = [
    [1, 60, 10, true],
    [2, 60, 10, true],
    [3, 60, 10, true],
  ];
  return (
    <div className="w-full rounded-[26px] bg-paper p-4 ring-1 ring-rule sm:p-5">
      <div className="flex items-baseline justify-between">
        <p className="font-display text-[17px] font-bold">Bench press</p>
        <p className="text-[13px] font-semibold text-steel">3 × 8–10</p>
      </div>
      <ul className="mt-3 space-y-1.5">
        {rows.map(([n, w, r]) => (
          <li key={n} className="grid grid-cols-[28px_1fr_1fr_28px] items-center gap-2 rounded-[14px] bg-chalk px-2.5 py-2 text-[15px]">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-paper text-[12px] font-bold text-steel ring-1 ring-rule">{n}</span>
            <span className="num font-bold">{w} kg</span>
            <span className="num font-bold">{r} reps</span>
            <Check className="h-5 w-5 text-plate-green" strokeWidth={3} aria-hidden="true" />
          </li>
        ))}
      </ul>
      <p className="mt-3 rounded-full bg-brand-soft px-3.5 py-2 text-[13.5px] font-semibold text-brand">Next time: 62.5 kg × 8</p>
    </div>
  );
}

function MilestoneDemo() {
  const list = [
    ['First check-in', true],
    ['3-day streak', true],
    ['7-day streak', true],
    ['Protein goal today', true],
    ['25 gym visits', false],
  ];
  return (
    <div className="w-full rounded-[26px] bg-paper p-4 ring-1 ring-rule sm:p-5">
      <p className="font-display text-[17px] font-bold">Milestones</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {list.map(([l, done]) => (
          <li key={l} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold ${done ? 'bg-brand-soft text-brand' : 'bg-chalk text-steel'}`}>
            {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" /> : <span className="h-1.5 w-1.5 rounded-full bg-steel-2" aria-hidden="true" />}
            {l}
          </li>
        ))}
      </ul>
    </div>
  );
}

const DAY = [
  { time: 'At the front desk', pose: 'phone', say: 'Morning! Show this code at the desk. Every visit adds to your streak.', demo: CheckInDemo },
  { time: 'After lunch', pose: 'meal', say: 'Just type what you ate. The numbers come from the gym’s food database, never a guess.', demo: MealDemo },
  { time: 'On the gym floor', pose: 'lift', say: 'Log your sets. Hit the top of the rep range twice and I’ll add weight next time.', demo: SetsDemo },
  { time: 'End of the week', pose: 'cheer', say: 'Eight days in a row. That’s a new milestone, well done!', demo: MilestoneDemo },
];

export default function Landing() {
  const { user } = useAuth();
  return (
    <div className="min-h-dvh overflow-x-hidden bg-paper">
      <header className="mx-auto flex max-w-[1240px] items-center justify-between px-5 py-4 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <BrandMark />
          <Wordmark className="text-[26px]" />
        </Link>
        <nav className="flex items-center gap-2">
          {user ? (
            <Link to={homeFor(user.role)} className="btn-primary btn-sm">
              Open PrimeFit
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn-ghost btn-sm">
                Sign in
              </Link>
              <Link to="/register" className="btn-primary btn-sm hidden sm:inline-flex">
                Join your gym
              </Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="px-3 sm:px-5">
          <div className="surface-brand relative mx-auto max-w-[1240px] overflow-hidden rounded-[32px] sm:rounded-[40px]">
            <span className="pointer-events-none absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full bg-brand-bright/50" aria-hidden="true" />
            <div className="relative grid grid-cols-1 items-end gap-6 px-6 pt-10 sm:px-12 sm:pt-14 lg:grid-cols-[1.05fr_1fr] lg:gap-4">
              <div className="pb-2 lg:pb-20">
                <h1 className="font-display text-[44px] font-extrabold leading-[0.98] tracking-[-0.045em] sm:text-[68px]">Your gym, your food and your lifts in one place.</h1>
                <p className="mt-5 max-w-[46ch] text-[17px] leading-relaxed text-white/85 sm:text-[18px]">
                  Check in with a QR code, type your meals in plain words and follow plans your coach approves. Gymly guides you through every step.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link to="/register" className="btn bg-paper px-7 py-3.5 text-[16px] text-brand hover:bg-brand-soft">
                    Create member account
                  </Link>
                  <Link to="/login" className="btn px-7 py-3.5 text-[16px] text-white ring-2 ring-white/50 hover:bg-white/10">
                    Sign in
                  </Link>
                </div>
              </div>
              <HostStage pose="welcome" className="mx-auto w-full max-w-[460px]" imgClass="w-[74%] max-w-[340px]">
                Hi, I’m Gymly! Tell me what you ate and I’ll do the maths from your gym’s food database.
              </HostStage>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1100px] px-5 py-16 sm:px-8 lg:py-24">
          <h2 className="max-w-[20ch] font-display text-[34px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[46px]">A day with PrimeFit, from the front desk to dinner.</h2>
          <ol className="mt-10 space-y-10 sm:mt-14 sm:space-y-14">
            {DAY.map((s) => (
              <li key={s.time} className="grid grid-cols-1 items-center gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,420px)] md:gap-10">
                <div>
                  <p className="mb-3 text-[14px] font-semibold text-brand">{s.time}</p>
                  <HostSays pose={s.pose}>{s.say}</HostSays>
                </div>
                <s.demo />
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-[1240px] px-3 pb-16 sm:px-5 lg:pb-24">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <article className="surface-brand relative min-h-[300px] overflow-hidden rounded-[32px] p-7 sm:p-9">
              <img src={HOST.clipboard} alt="" className="pointer-events-none absolute bottom-0 right-0 h-[78%] max-h-[260px] select-none object-contain object-bottom" />
              <h2 className="font-display text-[30px] font-extrabold tracking-[-0.03em]">For coaches</h2>
              <p className="mt-3 max-w-[30ch] text-[16px] leading-relaxed text-white/85">Approve every diet and workout plan before members see it, spot who is slipping, and send check-in messages you have read first.</p>
            </article>
            <article className="relative min-h-[300px] overflow-hidden rounded-[32px] bg-chalk p-7 sm:p-9">
              <h2 className="font-display text-[30px] font-extrabold tracking-[-0.03em] text-ink">For owners</h2>
              <p className="mt-3 max-w-[36ch] text-[16px] leading-relaxed text-ink-3">Watch active members, renewals, daily check-ins and 30-day retention, and keep the food database and prices correct.</p>
              <div className="mt-8 flex h-[96px] items-end gap-2" aria-hidden="true">
                {[46, 62, 54, 78, 70, 92, 84, 100, 88, 74, 96, 82].map((v, i) => (
                  <span key={i} className={`flex-1 rounded-t-[8px] ${i === 7 ? 'bg-brand' : 'bg-brand-soft-2'}`} style={{ height: `${v}%` }} />
                ))}
              </div>
            </article>
          </div>
        </section>

        <section className="px-5 pb-16 sm:px-8 lg:pb-24">
          <div className="mx-auto flex max-w-[720px] flex-col items-center text-center">
            <img src={HOST.avatar} alt="" className="h-24 w-24 select-none object-contain" />
            <p className="mt-3 font-display text-[28px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[36px]">Ready when you are. Setup takes about two minutes.</p>
            <Link to="/register" className="btn-primary mt-6 px-8 py-3.5 text-[16px]">
              Create member account
            </Link>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1240px] flex-col gap-2 border-t border-rule px-5 py-8 text-[14px] text-steel sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <span className="flex items-center gap-2">
          <BrandMark className="h-6 w-6" /> <Wordmark className="text-[17px]" />
        </span>
        <span>Diet plans are general guidance approved by a coach. They are not medical advice.</span>
      </footer>
    </div>
  );
}
