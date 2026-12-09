import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { HostSays } from '../../components/Host.jsx';
import { HOST } from '../../assets/art.js';

const NAV = [
  { label: 'Features', href: '#features' },
  { label: 'A typical day', href: '#day' },
  { label: 'For gyms', href: '#gym' },
  { label: 'How it works', href: '#how' },
  { label: 'FAQ', href: '#faq' },
];

/** True once the element has scrolled into view (and stays true). */
function useInView(options = { threshold: 0.35 }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return undefined;
    }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setSeen(true);
        io.disconnect();
      }
    }, options);
    io.observe(el);
    return () => io.disconnect();
  }, [seen]); // eslint-disable-line react-hooks/exhaustive-deps
  return [ref, seen];
}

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
      <div className="mx-auto flex h-[68px] max-w-[1240px] items-center justify-between gap-4 px-5 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5" aria-label="MyPrimeFit home">
          <BrandMark />
          <Wordmark className="text-[23px]" />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="rounded-full px-3.5 py-2 text-[15px] font-semibold text-ink-3 transition-colors hover:bg-chalk hover:text-ink">
              {n.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <Link to={homeFor(user.role)} className="btn-primary btn-sm">
              Open MyPrimeFit
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-sm hidden text-ink hover:bg-chalk sm:inline-flex">
                Sign in
              </Link>
              <Link to="/register" className="btn-primary btn-sm">
                Get started
              </Link>
            </>
          )}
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
            {!user && (
              <li>
                <Link to="/login" className="block py-3.5 text-[17px] font-semibold text-brand">
                  Sign in
                </Link>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}

/* -------------------------------------------------------------------- hero */

function Ring({ value, max, size = 92, stroke = 9 }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.min(1, value / max);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-brand-soft-2)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--color-brand)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        className="ring-anim"
        style={{ '--ring-c': c }}
      />
    </svg>
  );
}

function MacroBar({ label, value, max }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-[11px]">
        <span className="font-semibold text-steel">{label}</span>
        <span className="num font-bold text-ink">
          {value}
          <span className="font-semibold text-steel">/{max} g</span>
        </span>
      </div>
      <div className="mt-1 h-[6px] rounded-full bg-chalk-2">
        <div className="h-full rounded-full bg-brand" style={{ width: `${Math.round((value / max) * 100)}%` }} />
      </div>
    </div>
  );
}

/** A phone showing a member's home screen. Purely illustrative, so it is hidden from screen readers. */
function PhonePreview({ className = '' }) {
  return (
    <div className={`w-[288px] shrink-0 rounded-[46px] bg-ink p-[9px] shadow-[0_40px_80px_-30px_rgba(10,14,60,0.75)] ${className}`} aria-hidden="true">
      <div className="relative h-[600px] overflow-hidden rounded-[38px] bg-chalk">
        <div className="absolute left-1/2 top-2.5 h-[22px] w-[86px] -translate-x-1/2 rounded-full bg-ink" />
        <div className="flex items-center justify-between px-6 pt-3.5 text-[11px] font-bold text-ink">
          <span>9:41</span>
          <span className="flex items-center gap-1">
            <span className="h-[7px] w-[14px] rounded-[2px] border border-ink" />
          </span>
        </div>

        <div className="px-4 pt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11.5px] font-semibold text-steel">Good evening</p>
              <p className="font-display text-[17px] font-extrabold leading-tight tracking-[-0.02em] text-ink">Muhammad Awais</p>
            </div>
            <span className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-paper px-2.5 py-1 text-[11px] font-bold text-ink ring-1 ring-rule">
              <Flame className="h-3.5 w-3.5 fill-brand-bright text-brand-bright" /> 8 days
            </span>
          </div>

          <div className="mt-3.5 rounded-[22px] bg-paper p-3.5 ring-1 ring-rule">
            <p className="text-[11.5px] font-bold text-ink">Today’s food</p>
            <div className="mt-2 flex items-center gap-3.5">
              <div className="relative">
                <Ring value={1640} max={2300} />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="num text-[17px] font-extrabold leading-none text-ink">1,640</span>
                  <span className="text-[9.5px] font-semibold text-steel">of 2,300 kcal</span>
                </div>
              </div>
              <div className="flex-1 space-y-2">
                <MacroBar label="Protein" value={96} max={140} />
                <MacroBar label="Carbs" value={182} max={260} />
                <MacroBar label="Fat" value={48} max={70} />
              </div>
            </div>
          </div>

          <div className="mt-2.5 rounded-[22px] bg-brand p-3.5 text-white">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-white/75">Today’s workout</p>
                <p className="font-display text-[17px] font-extrabold leading-tight">Push day</p>
                <p className="mt-0.5 text-[11px] text-white/80">5 exercises, about 50 minutes</p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
                <Dumbbell className="h-4.5 w-4.5" />
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-full bg-white px-3.5 py-2 text-[12px] font-bold text-brand">
              <span>Bench press, 62.5 kg × 8</span>
              <span className="text-steel">next</span>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <div className="rounded-[20px] bg-paper p-3 ring-1 ring-rule">
              <QrCode className="h-6 w-6 text-ink" />
              <p className="mt-2 text-[11.5px] font-bold leading-tight text-ink">Check-in code</p>
              <p className="text-[10.5px] text-steel">Show at the desk</p>
            </div>
            <div className="rounded-[20px] bg-paper p-3 ring-1 ring-rule">
              <p className="text-[11.5px] font-bold leading-tight text-ink">This week</p>
              <div className="mt-2 flex items-end gap-1">
                {[60, 85, 40, 100, 75, 20, 0].map((h, i) => (
                  <span key={i} className={`w-full rounded-[3px] ${h ? (i === 3 ? 'bg-brand' : 'bg-brand-soft-2') : 'bg-chalk-2'}`} style={{ height: `${Math.max(h, 12) * 0.34}px` }} />
                ))}
              </div>
              <p className="mt-1.5 text-[10.5px] text-steel">5 visits</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const PROOF = ['Nutrition from 240+ local foods, never guessed', 'Diet plans built around your weekly budget in rupees', 'Every plan checked by your coach'];

function Hero() {
  return (
    <section className="px-3 pt-2 sm:px-5">
      <div className="surface-brand relative mx-auto max-w-[1240px] overflow-hidden rounded-[32px] sm:rounded-[40px]">
        <span className="pointer-events-none absolute -right-28 -top-28 h-[460px] w-[460px] rounded-full bg-brand-bright/45" aria-hidden="true" />
        <span className="pointer-events-none absolute -bottom-40 left-[38%] h-[380px] w-[380px] rounded-full bg-brand-2/60" aria-hidden="true" />

        <div className="relative grid grid-cols-1 gap-12 px-6 pt-12 sm:px-12 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-4">
          <div className="lg:pb-24 lg:pt-4">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3.5 py-1.5 text-[13.5px] font-semibold ring-1 ring-white/25">
              <span className="h-2 w-2 rounded-full bg-pop" aria-hidden="true" />
              The member app for your gym
            </p>
            <h1 className="mt-6 font-display text-[42px] font-extrabold leading-[0.98] tracking-[-0.045em] sm:text-[56px] xl:text-[62px]">
              Check in, eat right and lift more, with your coach in the loop.
            </h1>
            <p className="mt-6 max-w-[50ch] text-[17px] leading-relaxed text-white/85 sm:text-[18.5px]">
              Show a QR code at the desk, type your meals in plain words, and follow diet and workout plans your coach approves. Gymly, your gym buddy, guides you through every step.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className="btn bg-paper px-7 py-3.5 text-[16px] text-brand hover:bg-brand-soft">
                Create your account
              </Link>
              <Link to="/login" className="btn px-7 py-3.5 text-[16px] text-white ring-2 ring-white/45 hover:bg-white/10">
                Sign in
              </Link>
            </div>
            <ul className="mt-9 space-y-2.5">
              {PROOF.map((p) => (
                <li key={p} className="flex items-start gap-2.5 text-[15px] text-white/90">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/15">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mx-auto flex h-[470px] w-full max-w-[520px] items-start justify-center sm:h-[540px] lg:mx-0 lg:h-auto lg:justify-end">
            <div className="relative lg:mr-6 lg:mt-2">
              <PhonePreview className="float-slow" />
            </div>
            <div className="absolute bottom-0 left-0 z-10 hidden w-[46%] max-w-[240px] sm:block lg:-left-6">
              <div className="bubble-in relative mb-2 ml-3 hidden rounded-[20px] bg-paper px-4 py-3 text-ink shadow-[0_18px_40px_-20px_rgba(0,0,0,0.5)] xl:block">
                <p className="text-[12px] font-semibold text-brand">Gymly, your gym buddy</p>
                <p className="font-display text-[15.5px] font-bold leading-snug">Tell me what you ate. I’ll do the maths.</p>
                <span className="absolute -bottom-[10px] left-12 h-0 w-0 border-x-[10px] border-t-[11px] border-x-transparent border-t-paper" aria-hidden="true" />
              </div>
              <img src={HOST.welcome} alt="" className="w-full select-none" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- features */

const FEATURES = [
  { icon: QrCode, title: 'QR check-in and streaks', text: 'Show your personal code at the front desk. Every visit adds to your streak and unlocks milestones.' },
  { icon: Utensils, title: 'Meals in plain words', text: 'Type “2 rotis and daal mash” and get calories and protein straight from the gym’s food database.' },
  { icon: Wallet, title: 'A diet plan that fits your budget', text: 'Seven days of local meals built around your goal and the weekly budget you set in rupees.' },
  { icon: Dumbbell, title: 'Workouts that move you forward', text: 'A split based on your training days. Hit the top of the rep range twice and the weight goes up.' },
  { icon: TrendingUp, title: 'Progress you can see', text: 'Weight, visits and meals in simple charts, so you and your coach can see what is working.' },
  { icon: MessageCircle, title: 'Ask Gymly about food', text: 'Quick answers in English or Roman Urdu, using the foods and numbers from your own plan.' },
];

function Features() {
  return (
    <section id="features" className="mx-auto max-w-[1240px] px-5 pt-20 sm:px-8 lg:pt-28">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr] lg:items-end">
        <h2 className="max-w-[16ch] font-display text-[36px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[50px]">Everything a member needs to stay on track.</h2>
        <p className="max-w-[52ch] text-[17px] leading-relaxed text-ink-3 lg:justify-self-end">
          One app for the whole routine, from the front desk to dinner. No spreadsheets, no guessing calories, no waiting for the next coaching session to know what to do.
        </p>
      </div>
      <ul className="mt-12 grid grid-cols-1 gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <li key={f.title} className="border-t border-rule py-7">
            <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-brand-soft text-brand">
              <f.icon className="h-5.5 w-5.5" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-[20px] font-bold tracking-[-0.02em] text-ink">{f.title}</h3>
            <p className="mt-1.5 text-[15.5px] leading-relaxed text-ink-3">{f.text}</p>
          </li>
        ))}
      </ul>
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
    [1, 60, 10],
    [2, 60, 10],
    [3, 60, 10],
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

function TypicalDay() {
  return (
    <section id="day" className="mt-20 bg-chalk py-20 lg:mt-28 lg:py-28">
      <div className="mx-auto max-w-[1100px] px-5 sm:px-8">
        <h2 className="max-w-[18ch] font-display text-[36px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[50px]">A typical day with MyPrimeFit.</h2>
        <p className="mt-4 max-w-[52ch] text-[17px] leading-relaxed text-ink-3">Gymly shows up at the moments that matter, with one clear next step each time.</p>
        <ol className="mt-12 space-y-10 sm:mt-14 sm:space-y-12">
          {DAY.map((s) => (
            <li key={s.time} className="grid grid-cols-1 items-center gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,420px)] md:gap-12">
              <div>
                <p className="mb-3 text-[14px] font-semibold text-brand">{s.time}</p>
                <HostSays pose={s.pose}>{s.say}</HostSays>
              </div>
              <s.demo />
            </li>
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
    <section id="gym" className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 lg:py-28">
      <div className="max-w-[720px]">
        <h2 className="font-display text-[36px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[50px]">Built for the whole gym, not just members.</h2>
        <p className="mt-4 max-w-[54ch] text-[17px] leading-relaxed text-ink-3">Members, coaches and the owner each get their own screens, all working from the same records.</p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <article className="flex flex-col rounded-[30px] bg-chalk p-7 sm:p-8">
          <p className="text-[14px] font-semibold text-brand">Members</p>
          <h3 className="mt-1 font-display text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-ink">A plan and a reason to come back.</h3>
          <Bullets items={['A personal QR code for check-in', 'Diet and workout plans made for them', 'Meal log and a food assistant', 'Streaks, milestones and progress charts']} />
          <div className="mt-8 flex items-center gap-3 rounded-[20px] bg-paper p-3.5 ring-1 ring-rule lg:mt-auto" aria-hidden="true">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-ink text-white">
              <QrCode className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="flex items-center gap-1 text-[12.5px] font-semibold text-steel">
                <Flame className="h-3.5 w-3.5 fill-brand-bright text-brand-bright" /> 8-day streak
              </p>
              <div className="mt-1 flex gap-1">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                  <span key={i} className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${i < 5 ? 'bg-brand-soft-2 text-brand' : 'bg-chalk-2 text-steel'}`}>
                    {d}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </article>

        <article className="surface-brand relative overflow-hidden rounded-[30px] p-7 pb-40 sm:p-8 sm:pb-44">
          <p className="text-[14px] font-semibold text-white/75">Coaches</p>
          <h3 className="mt-1 font-display text-[26px] font-extrabold leading-tight tracking-[-0.03em]">Stay in control of every plan.</h3>
          <Bullets tone="light" items={['Review, edit and approve every plan', 'See who is at risk of dropping off', 'Check-in messages that go out only after you approve', 'Scan members in at the front desk']} />
          <img src={HOST.clipboard} alt="" className="pointer-events-none absolute -bottom-1 right-2 h-[170px] select-none object-contain object-bottom sm:h-[190px]" />
        </article>

        <article className="relative overflow-hidden rounded-[30px] bg-ink p-7 text-white sm:p-8">
          <p className="text-[14px] font-semibold text-brand-light">Gym owners</p>
          <h3 className="mt-1 font-display text-[26px] font-extrabold leading-tight tracking-[-0.03em]">Know how the gym is really doing.</h3>
          <Bullets tone="light" items={['Active members, renewals and daily check-ins', 'Membership plans and memberships ending soon', 'Food database with local prices', 'Attendance records and 30-day retention']} />
          <div className="mt-8 flex h-[84px] items-end gap-1.5" aria-hidden="true">
            {[46, 62, 54, 78, 70, 92, 84, 100, 88, 74, 96, 82].map((v, i) => (
              <span key={i} className={`flex-1 rounded-t-[6px] ${i === 7 ? 'bg-pop' : 'bg-white/15'}`} style={{ height: `${v}%` }} />
            ))}
          </div>
        </article>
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
    <section id="how" className="bg-chalk py-20 lg:py-28">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <h2 className="max-w-[18ch] font-display text-[36px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[50px]">From sign-up to your first check-in.</h2>
        <ol className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative rounded-[26px] bg-paper p-6 ring-1 ring-rule">
              <span className="num flex h-10 w-10 items-center justify-center rounded-full bg-brand text-[17px] font-extrabold text-white">{i + 1}</span>
              <h3 className="mt-5 text-[19px] font-bold tracking-[-0.02em] text-ink">{s.title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-ink-3">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ trust */

const PROMISES = [
  { icon: Database, title: 'Food numbers come from a real database', text: 'Every calorie and gram of protein comes from the gym’s food list. The AI only reads what you typed. It never makes numbers up.' },
  { icon: ShieldCheck, title: 'Plans follow clear rules', text: 'Diet and workout plans are built by fixed rules from your profile, and a coach approves them before you see them.' },
  { icon: BadgeCheck, title: 'Nothing is sent without a coach', text: 'Check-in messages to members are drafted for the coach and only go out after the coach approves them.' },
];

function Promises() {
  return (
    <section id="trust" className="px-3 py-20 sm:px-5 lg:py-28">
      <div className="mx-auto max-w-[1240px] rounded-[32px] bg-ink px-6 py-14 text-white sm:rounded-[40px] sm:px-12 sm:py-16">
        <h2 className="max-w-[20ch] font-display text-[34px] font-extrabold leading-[1.04] tracking-[-0.035em] sm:text-[46px]">Advice you can trust, because the rules are clear.</h2>
        <ul className="mt-12 grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-8">
          {PROMISES.map((p) => (
            <li key={p.title}>
              <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-white/10 text-pop">
                <p.icon className="h-5.5 w-5.5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[19px] font-bold tracking-[-0.02em]">{p.title}</h3>
              <p className="mt-1.5 text-[15.5px] leading-relaxed text-white/70">{p.text}</p>
            </li>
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
    a: 'From the gym’s food database of local dishes and staples, with calories, protein, carbs, fat and price for a standard serving. When you type a meal, MyPrimeFit matches it to foods in that list. It never invents nutrition numbers.',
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
    <section id="faq" className="mx-auto max-w-[1240px] px-5 pb-20 sm:px-8 lg:pb-28">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div>
          <h2 className="font-display text-[36px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[50px]">Questions, answered.</h2>
          <p className="mt-4 max-w-[38ch] text-[17px] leading-relaxed text-ink-3">Something else on your mind? Ask your coach at the gym, or ask Gymly once you sign in.</p>
        </div>
        <div className="divide-y divide-rule border-y border-rule">
          {FAQ.map((f) => (
            <details key={f.q} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-[12px] py-4 text-[17.5px] font-bold text-ink [&::-webkit-details-marker]:hidden">
                {f.q}
                <ChevronDown className="h-5 w-5 shrink-0 text-steel transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="max-w-[62ch] pb-5 text-[16px] leading-relaxed text-ink-3">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* --------------------------------------------------------- closing call */

function ClosingCall() {
  return (
    <section className="px-3 pb-20 sm:px-5 lg:pb-28">
      <div className="surface-brand relative mx-auto max-w-[1240px] overflow-hidden rounded-[32px] sm:rounded-[40px]">
        <span className="pointer-events-none absolute -left-24 -top-24 h-[340px] w-[340px] rounded-full bg-brand-bright/45" aria-hidden="true" />
        <div className="relative grid grid-cols-1 items-end gap-6 px-6 pt-12 sm:px-12 md:grid-cols-[1.3fr_1fr]">
          <div className="pb-12 md:pb-16">
            <h2 className="max-w-[16ch] font-display text-[36px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[52px]">Ready for your first check-in?</h2>
            <p className="mt-4 max-w-[44ch] text-[17px] leading-relaxed text-white/85">Create your account in about two minutes. Gymly will set up your goals, and your coach takes it from there.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className="btn bg-paper px-7 py-3.5 text-[16px] text-brand hover:bg-brand-soft">
                Create your account
              </Link>
              <Link to="/login" className="btn px-7 py-3.5 text-[16px] text-white ring-2 ring-white/45 hover:bg-white/10">
                Sign in
              </Link>
            </div>
          </div>
          <img src={HOST.cheer} alt="" className="mx-auto w-[70%] max-w-[300px] select-none md:mx-0 md:ml-auto md:w-full" />
        </div>
      </div>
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
    <footer className="bg-ink text-white">
      <div className="mx-auto max-w-[1240px] px-5 pb-8 pt-16 sm:px-8">
        <div className="grid grid-cols-2 gap-10 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div className="col-span-2 lg:col-span-1">
            <Link to="/" className="inline-flex items-center gap-2.5" aria-label="MyPrimeFit home">
              <BrandMark inverse />
              <Wordmark className="text-[23px]" tone="text-white" />
            </Link>
            <p className="mt-4 max-w-[36ch] text-[15px] leading-relaxed text-white/65">
              The member app for your gym: QR check-ins, meal logging and diet and workout plans your coach approves.
            </p>
            <Link to="/register" className="btn-primary mt-6 px-5 py-2.5 text-[14.5px]">
              Get started
            </Link>
          </div>
          {FOOTER.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="text-[14px] font-bold text-white">{col.title}</p>
              <ul className="mt-4 space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.to ? (
                      <Link to={l.to} className="text-[15px] text-white/65 transition-colors hover:text-white">
                        {l.label}
                      </Link>
                    ) : (
                      <a href={l.href} className="text-[15px] text-white/65 transition-colors hover:text-white">
                        {l.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-white/10 pt-6 text-[13.5px] text-white/50 md:flex-row md:items-center md:justify-between">
          <p>© {year} MyPrimeFit. All rights reserved.</p>
          <p className="max-w-[60ch] md:text-right">Plans are general fitness guidance approved by a coach. They are not medical advice.</p>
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
