import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import {
  BadgeCheck,
  Check,
  ChevronDown,
  Database,
  Dumbbell,
  Flame,
  Menu,
  MessageCircle,
  QrCode,
  ShieldCheck,
  TrendingUp,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth, homeFor } from '../../lib/auth.jsx';
import { BrandMark, Wordmark } from '../../components/AppShell.jsx';
import { HostSays, HostStage } from '../../components/Host.jsx';
import { Reveal, useInView } from '../../components/Reveal.jsx';
import { HOST } from '../../assets/art.js';

const NAV = [
  { label: 'Features', href: '#features' },
  { label: 'A typical day', href: '#day' },
  { label: 'For gyms', href: '#gym' },
  { label: 'How it works', href: '#how' },
  { label: 'FAQ', href: '#faq' },
];

/* ------------------------------------------------------------------ header */

function SiteHeader() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`sticky top-0 z-40 bg-paper/90 backdrop-blur-md transition-shadow ${scrolled || open ? 'shadow-[0_1px_0_var(--color-rule)]' : ''}`}>
      <div className="mx-auto flex h-[68px] max-w-[1240px] items-center justify-between gap-3 px-4 sm:px-8">
        <Link to="/" className="flex min-w-0 items-center gap-2 overflow-hidden" aria-label="MyPrimeFit home">
          <BrandMark className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
          <Wordmark className="text-[20px] sm:text-[23px]" />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="rounded-full px-3.5 py-2 text-[15px] font-semibold text-ink-3 transition-colors hover:bg-chalk hover:text-ink">
              {n.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {user ? (
            <Link to={homeFor(user.role)} className="btn-primary btn-sm hidden whitespace-nowrap min-[360px]:inline-flex">
              <span className="sm:hidden">Open app</span>
              <span className="hidden sm:inline">Open MyPrimeFit</span>
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-sm hidden text-ink hover:bg-chalk sm:inline-flex">
                Sign in
              </Link>
              <Link to="/register" className="btn-primary btn-sm hidden whitespace-nowrap min-[360px]:inline-flex">
                Get started
              </Link>
            </>
          )}
          <ThemeToggle className="hidden h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-chalk sm:flex" />
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-chalk lg:hidden"
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="site-menu" aria-label="Main" className="mx-auto max-w-[1240px] px-5 pb-5 sm:px-8 lg:hidden">
          <ul className="divide-y divide-chalk-2">
            {NAV.map((n) => (
              <li key={n.href}>
                <a href={n.href} onClick={() => setOpen(false)} className="block py-3.5 text-[17px] font-semibold text-ink">
                  {n.label}
                </a>
              </li>
            ))}
            {user && (
              <li>
                <Link to={homeFor(user.role)} className="block py-3.5 text-[17px] font-semibold text-brand">
                  Open MyPrimeFit
                </Link>
              </li>
            )}
            <li className="sm:hidden">
              <ThemeToggle withLabel className="flex w-full items-center gap-2.5 py-3.5 text-[17px] font-semibold text-ink" />
            </li>
            {!user && (
              <>
                <li>
                  <Link to="/login" className="block py-3.5 text-[17px] font-semibold text-brand">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="block py-3.5 text-[17px] font-semibold text-brand">
                    Create account
                  </Link>
                </li>
              </>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}

/* -------------------------------------------------------------------- hero */

function Hero() {
  return (
    <section className="px-3 pt-2 sm:px-5">
      <div className="surface-brand relative mx-auto max-w-[1240px] overflow-hidden rounded-[32px] sm:rounded-[40px]">
        <div className="relative grid grid-cols-1 items-end gap-6 px-6 pt-10 sm:px-12 sm:pt-14 lg:grid-cols-[1.05fr_1fr] lg:gap-4">
          <div className="pb-2 lg:pb-20">
            <h1 className="rise font-display text-[44px] font-extrabold leading-[0.98] tracking-[-0.045em] sm:text-[68px]">Your gym, your food and your lifts in one place.</h1>
            <p className="rise mt-5 max-w-[46ch] text-[17px] leading-relaxed text-white/85 sm:text-[18px]" style={{ '--d': '140ms' }}>
              Check in with a QR code, type your meals in plain words and follow plans your coach approves. Gymly guides you through every step.
            </p>
            <div className="rise mt-8 flex flex-wrap gap-3" style={{ '--d': '260ms' }}>
              <Link to="/register" className="btn w-full bg-paper px-7 py-3.5 text-[16px] text-brand hover:bg-brand-soft min-[420px]:w-auto">
                Create member account
              </Link>
              <Link to="/login" className="btn w-full px-7 py-3.5 text-[16px] text-white ring-2 ring-white/50 hover:bg-white/10 min-[420px]:w-auto">
                Sign in
              </Link>
            </div>
          </div>
          <HostStage pose="welcome" className="rise mx-auto w-full max-w-[460px]" imgClass="float-slow w-[74%] max-w-[340px]" style={{ '--d': '200ms' }}>
            Hi, I’m Gymly! Tell me what you ate and I’ll do the maths from your gym’s food list.
          </HostStage>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- features */

const FEATURES = [
  { icon: QrCode, title: 'QR check-in and streaks', text: 'Show your personal code at the front desk. Every visit adds to your streak and unlocks milestones.' },
  { icon: Utensils, title: 'Meals in plain words', text: 'Type “2 rotis and daal mash” and get calories and protein straight from the gym’s food list.' },
  { icon: Wallet, title: 'A diet plan that fits your budget', text: 'Seven days of local meals built around your goal and the weekly budget you set in rupees.' },
  { icon: Dumbbell, title: 'Workouts that move you forward', text: 'A split based on your training days. Hit the top of the rep range twice and the weight goes up.' },
  { icon: TrendingUp, title: 'Progress you can see', text: 'Weight, visits and meals in simple charts, so you and your coach can see what is working.' },
  { icon: MessageCircle, title: 'Ask Gymly about food', text: 'Quick answers in English or Roman Urdu, using the foods and numbers from your own plan.' },
];

function Features() {
  return (
    <section id="features" className="mt-16 bg-chalk py-20 lg:mt-24 lg:py-28">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-end">
          <Reveal as="h2" className="max-w-[16ch] font-display text-[36px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[50px]">Everything a member needs to stay on track.</Reveal>
          <Reveal delay={120} className="lg:max-w-[480px] lg:justify-self-end">
            <HostSays pose="avatar">One app for the whole routine, from the front desk to dinner. I’ll be there at every step.</HostSays>
          </Reveal>
        </div>
        <ul className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal as="li" key={f.title} delay={(i % 3) * 90} className="panel lift p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-brand-soft text-brand">
                <f.icon className="h-5.5 w-5.5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[19px] font-bold tracking-[-0.02em] text-ink">{f.title}</h3>
              <p className="mt-1.5 text-[15.5px] leading-relaxed text-ink-3">{f.text}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* --------------------------------------------------------- a typical day */

const SENTENCE = 'Grilled chicken, a cup of brown rice and a green salad';
const ITEMS = [
  { name: 'Grilled chicken breast', qty: '1 breast', kcal: 250 },
  { name: 'Brown rice', qty: '1 cup cooked', kcal: 215 },
  { name: 'Green salad', qty: '1 plate', kcal: 20 },
];

function MealDemo() {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [ref, seen] = useInView();
  const [typed, setTyped] = useState(reduce ? SENTENCE.length : 0);
  useEffect(() => {
    if (!seen || reduce || typed >= SENTENCE.length) return undefined;
    const t = setTimeout(() => setTyped((n) => n + 1), typed === 0 ? 500 : 34);
    return () => clearTimeout(t);
  }, [typed, reduce, seen]);
  const done = typed >= SENTENCE.length;
  return (
    <div ref={ref} className="w-full rounded-[26px] bg-paper p-4 ring-1 ring-rule sm:p-5">
      <p className="text-[13px] font-semibold text-steel">What did you eat for lunch?</p>
      <div className="mt-2 min-h-[56px] rounded-[16px] border-2 border-brand bg-paper px-3.5 py-2.5 text-[15.5px] font-medium leading-snug">
        {SENTENCE.slice(0, typed)}
        {!done && <span className="demo-caret ml-0.5 inline-block h-[18px] w-[2px] translate-y-[3px] bg-brand" />}
      </div>
      <ul className="mt-2">
        {ITEMS.map((it, i) => (
          <li
            key={it.name}
            className={`flex items-center justify-between border-b border-chalk-2 py-2.5 last:border-0 ${done ? 'demo-item' : 'opacity-0'}`}
            style={{ animationDelay: `${150 + i * 200}ms` }}
          >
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
      <div className={`surface-brand mt-1 flex items-center justify-between rounded-full px-4 py-2.5 ${done ? 'demo-item' : 'opacity-0'}`} style={{ animationDelay: '800ms' }}>
        <span className="text-[13px] text-white/85">Lunch total</span>
        <span className="num text-[16px] font-extrabold text-pop">485 kcal, 52 g protein</span>
      </div>
    </div>
  );
}

function CheckInDemo() {
  const [ref, seen] = useInView({ threshold: 0.4 });
  return (
    <div ref={ref} className="flex w-full items-center gap-4 rounded-[26px] bg-paper p-4 ring-1 ring-rule sm:p-5">
      <span className="flex h-[92px] w-[92px] shrink-0 items-center justify-center rounded-[20px] bg-ink text-paper">
        <QrCode className="h-14 w-14" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-[13px] font-semibold text-steel">
          <Flame className="h-4 w-4 fill-brand-bright text-brand-bright" aria-hidden="true" /> Day streak
        </p>
        <p className="num text-[34px] font-extrabold leading-none">8</p>
        <div className="mt-2 flex gap-1.5" aria-hidden="true">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <span
              key={i}
              className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold transition-colors duration-300 ${i < 5 && seen ? 'bg-brand-soft-2 text-brand' : 'bg-chalk-2 text-steel'}`}
              style={{ transitionDelay: `${200 + i * 140}ms` }}
            >
              {d}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function SetsDemo() {
  const [ref, seen] = useInView({ threshold: 0.4 });
  const rows = [
    [1, 60, 10],
    [2, 60, 10],
    [3, 60, 10],
  ];
  return (
    <div ref={ref} className="w-full rounded-[26px] bg-paper p-4 ring-1 ring-rule sm:p-5">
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
            <Check className={`h-5 w-5 text-plate-green ${seen ? 'pop-in' : 'opacity-0'}`} style={{ animationDelay: `${250 + n * 260}ms` }} strokeWidth={3} aria-hidden="true" />
          </li>
        ))}
      </ul>
      <p className={`mt-3 rounded-full bg-brand-soft px-3.5 py-2 text-[13.5px] font-semibold text-brand ${seen ? 'demo-item' : 'opacity-0'}`} style={{ animationDelay: '1150ms' }}>
        Next time: 62.5 kg × 8
      </p>
    </div>
  );
}

function MilestoneDemo() {
  const [ref, seen] = useInView({ threshold: 0.4 });
  const list = [
    ['First check-in', true],
    ['3-day streak', true],
    ['7-day streak', true],
    ['Protein goal today', true],
    ['25 gym visits', false],
  ];
  return (
    <div ref={ref} className="w-full rounded-[26px] bg-paper p-4 ring-1 ring-rule sm:p-5">
      <p className="font-display text-[17px] font-bold">Milestones</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {list.map(([l, done], i) => (
          <li
            key={l}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold ${done ? 'bg-brand-soft text-brand' : 'bg-chalk text-steel'} ${seen ? 'pop-in' : 'opacity-0'}`}
            style={{ animationDelay: `${150 + i * 160}ms` }}
          >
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
  { time: 'After lunch', pose: 'meal', say: 'Just type what you ate. The numbers come from the gym’s food list, never a guess.', demo: MealDemo },
  { time: 'On the gym floor', pose: 'lift', say: 'Log your sets. Hit the top of the rep range twice and I’ll add weight next time.', demo: SetsDemo },
  { time: 'End of the week', pose: 'cheer', say: 'Eight days in a row. That’s a new milestone, well done!', demo: MilestoneDemo },
];

function TypicalDay() {
  return (
    <section id="day" className="py-20 lg:py-28">
      <div className="mx-auto max-w-[1100px] px-5 sm:px-8">
        <Reveal as="h2" className="max-w-[18ch] font-display text-[36px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[50px]">A typical day with MyPrimeFit.</Reveal>
        <p className="mt-4 max-w-[52ch] text-[17px] leading-relaxed text-ink-3">Gymly shows up at the moments that matter, with one clear next step each time.</p>
        <ol className="mt-12 space-y-10 sm:mt-14 sm:space-y-12">
          {DAY.map((s) => (
            <Reveal as="li" key={s.time} className="grid grid-cols-1 items-center gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:gap-12">
              <div>
                <p className="mb-3 text-[14px] font-semibold text-brand">{s.time}</p>
                <HostSays pose={s.pose}>{s.say}</HostSays>
              </div>
              <s.demo />
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- for gyms */

function Bullets({ items, tone = 'dark' }) {
  return (
    <ul className="mt-6 space-y-3">
      {items.map((t) => (
        <li key={t} className={`flex items-start gap-2.5 text-[15.5px] leading-snug ${tone === 'light' ? 'text-white/90' : 'text-ink-3'}`}>
          <Check className={`mt-0.5 h-4.5 w-4.5 shrink-0 ${tone === 'light' ? 'text-pop' : 'text-brand'}`} strokeWidth={3} aria-hidden="true" />
          {t}
        </li>
      ))}
    </ul>
  );
}

function ForGyms() {
  return (
    <section id="gym" className="bg-chalk py-20 lg:py-28">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <div className="max-w-[720px]">
          <Reveal as="h2" className="font-display text-[36px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[50px]">Built for the whole gym, not just members.</Reveal>
          <p className="mt-4 max-w-[54ch] text-[17px] leading-relaxed text-ink-3">Members, coaches and the owner each get their own screens, all working from the same records.</p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Reveal as="article" className="panel lift flex flex-col p-7 sm:p-8">
            <p className="text-[14px] font-semibold text-brand">Members</p>
            <h3 className="mt-1 font-display text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-ink">A plan and a reason to come back.</h3>
            <Bullets items={['A personal QR code for check-in', 'Diet and workout plans made for them', 'Meal log and a food assistant', 'Streaks, milestones and progress charts']} />
            <div className="mt-8 flex items-center gap-3 rounded-[18px] bg-chalk p-3.5 lg:mt-auto" aria-hidden="true">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-ink text-paper">
                <QrCode className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-1 text-[12.5px] font-semibold text-steel">
                  <Flame className="h-3.5 w-3.5 fill-brand-bright text-brand-bright" /> 8-day streak
                </p>
                <div className="mt-1 flex gap-1">
                  {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                    <span key={i} className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${i < 5 ? 'bg-brand-soft-2 text-brand' : 'bg-paper text-steel'}`}>
                      {d}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal as="article" delay={110} className="surface-brand lift relative overflow-hidden rounded-[var(--radius-panel)] p-7 pb-44 sm:p-8 sm:pb-48">
            <p className="text-[14px] font-semibold text-white/75">Coaches</p>
            <h3 className="mt-1 font-display text-[26px] font-extrabold leading-tight tracking-[-0.03em]">Stay in control of every plan.</h3>
            <Bullets tone="light" items={['Review, edit and approve every plan', 'See who is at risk of dropping off', 'Check-in messages that go out only after you approve', 'Scan members in at the front desk']} />
            <img src={HOST.clipboard} alt="" className="pointer-events-none absolute -bottom-1 right-2 h-[170px] select-none object-contain object-bottom sm:h-[190px]" />
          </Reveal>

          <Reveal as="article" delay={220} className="panel lift flex flex-col p-7 sm:p-8">
            <p className="text-[14px] font-semibold text-brand">Gym owners</p>
            <h3 className="mt-1 font-display text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-ink">Know how the gym is really doing.</h3>
            <Bullets items={['Active members, renewals and daily check-ins', 'Membership plans and memberships ending soon', 'Food list with local prices', 'Attendance records and 30-day retention']} />
            <div className="mt-8 flex h-[84px] items-end gap-1.5 lg:mt-auto" aria-hidden="true">
              {[46, 62, 54, 78, 70, 92, 84, 100, 88, 74, 96, 82].map((v, i) => (
                <span key={i} className={`grow-bar flex-1 rounded-t-[6px] ${i === 7 ? 'bg-brand' : 'bg-brand-soft-2'}`} style={{ height: `${v}%`, '--d': `${300 + i * 45}ms` }} />
              ))}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ how it works */

const STEPS = [
  { title: 'Create your account', text: 'Sign up with your name and email. It takes about two minutes.' },
  { title: 'Tell Gymly about you', text: 'Your goal, weight, training days and weekly food budget.' },
  { title: 'Your coach approves your plan', text: 'MyPrimeFit drafts a diet and workout plan. Your coach checks it before you see it.' },
  { title: 'Check in and keep going', text: 'Scan in at the desk, log meals and sets, and watch your progress add up.' },
];

function HowItWorks() {
  return (
    <section id="how" className="py-20 lg:py-28">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-end">
          <Reveal as="h2" className="max-w-[18ch] font-display text-[36px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[50px]">From sign-up to your first check-in.</Reveal>
          <Reveal delay={120} className="lg:max-w-[480px] lg:justify-self-end">
            <HostSays pose="phone">Four steps and you’re in. I’ll walk you through each one.</HostSays>
          </Reveal>
        </div>
        <ol className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 110} className="panel lift p-6">
              <span className="num flex h-10 w-10 items-center justify-center rounded-full bg-brand text-[17px] font-extrabold text-white">{i + 1}</span>
              <h3 className="mt-5 text-[19px] font-bold tracking-[-0.02em] text-ink">{s.title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-ink-3">{s.text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ trust */

const PROMISES = [
  { icon: Database, title: 'Food numbers come from a real food list', text: 'Every calorie and gram of protein comes from the gym’s food list. The AI only reads what you typed. It never makes numbers up.' },
  { icon: ShieldCheck, title: 'Plans follow clear rules', text: 'Diet and workout plans are built by fixed rules from your profile, and a coach approves them before you see them.' },
  { icon: BadgeCheck, title: 'Nothing is sent without a coach', text: 'Check-in messages to members are drafted for the coach and only go out after the coach approves them.' },
];

function Promises() {
  return (
    <section id="trust" className="px-3 pb-20 sm:px-5 lg:pb-28">
      <div className="mx-auto max-w-[1240px] rounded-[32px] bg-brand-soft px-6 py-14 sm:rounded-[40px] sm:px-12 sm:py-16">
        <Reveal as="h2" className="max-w-[20ch] font-display text-[34px] font-extrabold leading-[1.04] tracking-[-0.035em] text-ink sm:text-[46px]">Advice you can trust, because the rules are clear.</Reveal>
        <ul className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {PROMISES.map((p, i) => (
            <Reveal as="li" key={p.title} delay={i * 110} className="lift rounded-[var(--radius-panel)] bg-paper p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-brand text-white">
                <p.icon className="h-5.5 w-5.5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[19px] font-bold tracking-[-0.02em] text-ink">{p.title}</h3>
              <p className="mt-1.5 text-[15.5px] leading-relaxed text-ink-3">{p.text}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------- FAQ */

const FAQ = [
  {
    q: 'Where do the calorie numbers come from?',
    a: 'From the gym’s food list of local dishes and staples, with calories, protein, carbs, fat and price for a standard serving. When you type a meal, MyPrimeFit matches it to foods in that list. It never invents nutrition numbers.',
  },
  {
    q: 'Who makes my diet and workout plan?',
    a: 'MyPrimeFit drafts both from your goal, weight, training days and food budget, using fixed rules. Your coach then reviews, edits if needed and approves them. You only see a plan after it is approved.',
  },
  {
    q: 'What if my food budget is too low?',
    a: 'If a healthy week of meals cannot fit your budget, MyPrimeFit tells you the lowest budget that works. You can raise it, or keep your budget and let your coach help you plan.',
  },
  {
    q: 'How does check-in work?',
    a: 'Your account has a personal QR code. Show it at the front desk, the staff scan it, and the visit is added to your attendance and streak.',
  },
  {
    q: 'Do I need to install anything?',
    a: 'No. Open myprimefit.online in the browser on your phone or computer and sign in. It is designed for phones first.',
  },
  {
    q: 'Who can see my information?',
    a: 'Your coach and the gym owner can see your profile, plans, logs and progress so they can help you. Other members cannot.',
  },
  {
    q: 'Is this medical advice?',
    a: 'No. Plans are general fitness guidance approved by a coach. If you have a medical condition, talk to your doctor before changing your diet or training.',
  },
];

function Faq() {
  return (
    <section id="faq" className="bg-chalk py-20 lg:py-28">
      <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-10 px-5 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14">
        <div>
          <Reveal as="h2" className="font-display text-[36px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[50px]">Questions, answered.</Reveal>
          <Reveal delay={120} className="mt-8 max-w-[440px]">
            <HostSays pose="cheer">Still not sure? Ask your coach at the gym, or ask me once you sign in.</HostSays>
          </Reveal>
        </div>
        <Reveal delay={160} className="panel divide-y divide-chalk-2 px-5 sm:px-7">
          {FAQ.map((f) => (
            <details key={f.q} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[17px] font-bold text-ink [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-chalk text-steel transition-colors group-open:bg-brand-soft group-open:text-brand">
                  <ChevronDown className="h-4.5 w-4.5 transition-transform group-open:rotate-180" aria-hidden="true" />
                </span>
              </summary>
              <p className="faq-a max-w-[62ch] pb-5 text-[16px] leading-relaxed text-ink-3">{f.a}</p>
            </details>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

/* --------------------------------------------------------- closing call */

function ClosingCall() {
  return (
    <section className="px-3 py-20 sm:px-5 lg:py-28">
      <Reveal className="surface-brand relative mx-auto max-w-[1240px] overflow-hidden rounded-[32px] sm:rounded-[40px]">
        <div className="relative grid grid-cols-1 items-end gap-6 px-6 pt-12 sm:px-12 md:grid-cols-[1.3fr_1fr]">
          <div className="pb-12 md:pb-16">
            <h2 className="max-w-[16ch] font-display text-[36px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[52px]">Ready for your first check-in?</h2>
            <p className="mt-4 max-w-[44ch] text-[17px] leading-relaxed text-white/85">Create your account in about two minutes. Gymly will set up your goals, and your coach takes it from there.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className="btn w-full bg-paper px-7 py-3.5 text-[16px] text-brand hover:bg-brand-soft min-[420px]:w-auto">
                Create your account
              </Link>
              <Link to="/login" className="btn w-full px-7 py-3.5 text-[16px] text-white ring-2 ring-white/45 hover:bg-white/10 min-[420px]:w-auto">
                Sign in
              </Link>
            </div>
          </div>
          <img src={HOST.cheer} alt="" className="float-slow mx-auto w-[70%] max-w-[300px] select-none md:mx-0 md:ml-auto md:w-full" />
        </div>
      </Reveal>
    </section>
  );
}

/* ------------------------------------------------------------------ footer */

const FOOTER = [
  {
    title: 'Product',
    links: [
      { label: 'Features', href: '#features' },
      { label: 'A typical day', href: '#day' },
      { label: 'How it works', href: '#how' },
      { label: 'FAQ', href: '#faq' },
    ],
  },
  {
    title: 'For gyms',
    links: [
      { label: 'For coaches', href: '#gym' },
      { label: 'For gym owners', href: '#gym' },
      { label: 'Why trust the numbers', href: '#trust' },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Sign in', to: '/login' },
      { label: 'Create account', to: '/register' },
      { label: 'Reset password', to: '/forgot-password' },
    ],
  },
];

function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-rule bg-paper">
      <div className="mx-auto max-w-[1240px] px-5 pb-8 pt-14 sm:px-8">
        <div className="grid grid-cols-2 gap-10 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div className="col-span-2 lg:col-span-1">
            <Link to="/" className="inline-flex items-center gap-2.5" aria-label="MyPrimeFit home">
              <BrandMark />
              <Wordmark className="text-[23px]" />
            </Link>
            <p className="mt-4 max-w-[36ch] text-[15px] leading-relaxed text-ink-3">
              The member app for your gym: QR check-ins, meal logging and diet and workout plans your coach approves.
            </p>
            <Link to="/register" className="btn-primary mt-6 px-5 py-2.5 text-[14.5px]">
              Get started
            </Link>
          </div>
          {FOOTER.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="text-[14px] font-bold text-ink">{col.title}</p>
              <ul className="mt-4 space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.to ? (
                      <Link to={l.to} className="text-[15px] text-ink-3 transition-colors hover:text-brand">
                        {l.label}
                      </Link>
                    ) : (
                      <a href={l.href} className="text-[15px] text-ink-3 transition-colors hover:text-brand">
                        {l.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-rule pt-6 text-[13.5px] text-steel md:flex-row md:items-center md:justify-between">
          <p>© {year} MyPrimeFit. All rights reserved.</p>
          <p className="max-w-[60ch] md:text-right">Plans are general fitness guidance approved by a coach.</p>
        </div>
      </div>
    </footer>
  );
}

export default function Landing() {
  return (
    <div className="min-h-dvh overflow-x-clip bg-paper">
      <SiteHeader />
      <main>
        <Hero />
        <Features />
        <TypicalDay />
        <ForGyms />
        <HowItWorks />
        <Promises />
        <Faq />
        <ClosingCall />
      </main>
      <SiteFooter />
    </div>
  );
}
