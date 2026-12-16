import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Armchair, Bike, Footprints, Hammer, Minus, Plus, Scale, TrendingDown, TrendingUp } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { ErrorNote, Field } from '../../components/ui.jsx';
import { Chip, Choice, FlowScreen, SuccessScreen } from '../../components/Flow.jsx';

const GOALS = [
  ['lose', 'Lose weight', 'A steady calorie deficit, high protein', TrendingDown],
  ['maintain', 'Stay where I am', 'Hold my weight and get stronger', Scale],
  ['gain', 'Build muscle', 'A small surplus and progressive lifting', TrendingUp],
];
const ACTIVITY = [
  ['sedentary', 'Mostly sitting', 'Desk job, little walking', Armchair],
  ['light', 'On my feet a bit', 'Some walking most days', Footprints],
  ['moderate', 'Moving a lot', 'Busy days, regular walking', Bike],
  ['active', 'Physical job', 'Lifting or on my feet all day', Hammer],
];
const RESTRICTIONS = [
  ['vegetarian', 'Vegetarian'],
  ['no beef', 'No beef'],
  ['dairy-free', 'Dairy-free'],
  ['nut allergy', 'Nut allergy'],
];
const TOTAL = 6;

function Stepper({ label, value, onChange, min, max, suffix }) {
  return (
    <div className="flex items-center justify-between rounded-[18px] bg-chalk-2 px-3 py-2.5">
      <span className="pl-1 font-display text-[16px] font-bold">{label}</span>
      <div className="flex items-center gap-1">
        <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-ink ring-1 ring-rule disabled:opacity-40" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`Fewer ${label.toLowerCase()}`}>
          <Minus className="h-4 w-4" />
        </button>
        <span className="w-16 text-center font-display text-[20px] font-extrabold tabular-nums" aria-live="polite">
          {value}
          <span className="ml-0.5 text-[13px] font-semibold text-steel">{suffix}</span>
        </span>
        <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-ink ring-1 ring-rule disabled:opacity-40" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`More ${label.toLowerCase()}`}>
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function ageFrom(dob) {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let a = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) a -= 1;
  return a;
}

export default function Onboarding() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const first = (user?.name || '').split(' ')[0];
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ goal: '', sex: '', dob: '', heightCm: '', weightKg: '', activity: '', trainingDaysPerWeek: 4, mealsPerDay: 3, weeklyBudgetPKR: '', restrictions: [] });
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);
  const [budgetNote, setBudgetNote] = useState(null);
  const [skipDiet, setSkipDiet] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  const age = ageFrom(f.dob);
  const h = Number(f.heightCm);
  const w = Number(f.weightKg);
  const budget = Number(f.weeklyBudgetPKR);
  const checks = {
    1: !!f.goal,
    2: !!f.sex && age !== null && age >= 16 && age <= 70,
    3: h >= 120 && h <= 230 && w >= 30 && w <= 250,
    4: !!f.activity,
    5: budget >= 500 && budget <= 200000,
    6: true,
  };

  const finish = async () => {
    setPending(true);
    setError(null);
    try {
      await api.put('/profile', {
        goal: f.goal,
        sex: f.sex,
        dob: f.dob,
        heightCm: h,
        weightKg: w,
        activity: f.activity,
        trainingDaysPerWeek: f.trainingDaysPerWeek,
        mealsPerDay: f.mealsPerDay,
        weeklyBudgetPKR: budget,
        restrictions: f.restrictions,
      });
      const out = { diet: 'requested', workout: 'requested', reason: null };
      if (skipDiet) out.diet = 'later';
      else try {
        await api.post('/diet-plans/generate', {});
      } catch (err) {
        const body = err?.response?.data || {};
        if (body.lowestFeasibleCostPKR) {
          // Rule-based check from the food database: the budget cannot cover the calories. Let the member fix it here.
          // The cheapest week varies a little between generated plans, so suggest some headroom.
          const suggested = Math.ceil((body.lowestFeasibleCostPKR * 1.12) / 500) * 500;
          setBudgetNote(`PKR ${budget.toLocaleString('en-US')} a week is too tight for your calories. The cheapest week I could build from the gym’s food list was about PKR ${body.lowestFeasibleCostPKR.toLocaleString('en-US')}, so I’ve suggested PKR ${suggested.toLocaleString('en-US')}.`);
          set('weeklyBudgetPKR', String(suggested));
          setStep(5);
          return;
        }
        out.diet = body.underAge ? 'coach' : 'later';
        out.reason = body.error || null;
      }
      try {
        await api.post('/workout-plans/generate', {});
      } catch {
        out.workout = 'later';
      }
      setResult(out);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  const next = (e) => {
    e?.preventDefault();
    if (!checks[step]) return;
    if (step < TOTAL) setStep(step + 1);
    else finish();
  };

  if (result) {
    const both = result.diet === 'requested' && result.workout === 'requested';
    return (
      <SuccessScreen
        say={both ? `You’re all set, ${first}! Your plans are with your coach now.` : `Profile saved, ${first}. Your coach will take it from here.`}
        card={
          <ol className="space-y-3.5">
            {[
              ['Profile saved', 'Your goal, body stats and budget', true],
              [
                both ? 'Diet and workout plans requested' : result.workout === 'requested' ? 'Workout plan requested' : 'Your coach will make your plans',
                result.diet === 'coach' ? 'Members under 18 get a diet plan made by hand' : result.diet === 'later' ? 'Your coach will build your diet plan with you' : 'Made from the gym’s food list and your training days',
                true,
              ],
              ['Coach reviews them', 'Usually within a day. You’ll get an email', false],
            ].map(([t, s, done], i) => (
              <li key={t} className="flex gap-3">
                <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${done ? 'bg-brand text-white' : 'bg-chalk-2 text-steel'}`}>{i + 1}</span>
                <span>
                  <span className="block font-display text-[16px] font-bold">{t}</span>
                  <span className="block text-[14px] text-steel">{s}</span>
                </span>
              </li>
            ))}
          </ol>
        }
        action={
          <button type="button" onClick={() => navigate('/app', { replace: true })} className="btn w-full bg-paper py-3.5 text-[16px] text-brand hover:bg-brand-soft">
            Go to my home
          </button>
        }
      />
    );
  }

  const say = {
    1: `Let’s set you up, ${first || 'friend'}. What are you here for?`,
    2: 'A couple of basics so your calories are right for you.',
    3: 'How tall are you, and what do you weigh today?',
    4: 'Outside the gym, how much do you move on a normal day?',
    5: budgetNote || 'How often can you train, and what can you spend on food each week?',
    6: 'Last one. Anything you don’t eat?',
  }[step];
  const pose = { 1: 'avatar', 2: 'avatar', 3: 'clipboard', 4: 'avatar', 5: 'meal', 6: 'meal' }[step];

  return (
    <FlowScreen
      step={step}
      total={TOTAL}
      onBack={step > 1 ? () => setStep(step - 1) : undefined}
      backTo={step === 1 ? '/app' : undefined}
      pose={pose}
      stagePose={step >= 5 ? 'meal' : 'welcome'}
      say={say}
      primary={
        <button type="submit" form="onb-form" className="btn-primary w-full py-3.5 text-[16px]" disabled={!checks[step] || pending}>
          {step < TOTAL ? 'Next' : pending ? 'Saving…' : 'Finish and request my plans'}
        </button>
      }
      secondary={
        step === 1 ? (
          <Link to="/app" className="font-semibold text-brand">
            I’ll do this later
          </Link>
        ) : step === 5 && budgetNote ? (
          <button type="button" className="font-semibold text-brand" disabled={pending} onClick={() => { setSkipDiet(true); setStep(6); }}>
            Keep my budget, my coach will help
          </button>
        ) : step === 6 && f.restrictions.length === 0 ? (
          <span className="text-steel">No restrictions? Just tap the button.</span>
        ) : null
      }
    >
      <h1 className="sr-only">Set up your plan, step {step} of {TOTAL}</h1>
      <form id="onb-form" onSubmit={next} className="space-y-3" noValidate>
        <ErrorNote message={error} />
        {step === 1 && GOALS.map(([v, t, s, I]) => <Choice key={v} selected={f.goal === v} onClick={() => set('goal', v)} title={t} sub={s} icon={I} />)}
        {step === 2 && (
          <>
            <p className="label">Sex</p>
            <div className="flex gap-2">
              {[
                ['male', 'Male'],
                ['female', 'Female'],
              ].map(([v, l]) => (
                <Chip key={v} selected={f.sex === v} onClick={() => set('sex', v)}>
                  {l}
                </Chip>
              ))}
            </div>
            <div className="pt-2">
              <Field label="Date of birth" error={f.dob && age !== null && (age < 16 || age > 70) ? 'Ages 16 to 70' : null} hint={age !== null && age >= 16 && age < 18 ? 'Under 18? Your coach will make your diet plan by hand.' : null}>
                {(p) => <input {...p} type="date" className="field" value={f.dob} onChange={(e) => set('dob', e.target.value)} />}
              </Field>
            </div>
          </>
        )}
        {step === 3 && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Height (cm)" error={f.heightCm && (h < 120 || h > 230) ? '120 to 230' : null}>
              {(p) => <input {...p} inputMode="numeric" className="field text-[20px] font-bold" value={f.heightCm} onChange={(e) => set('heightCm', e.target.value.replace(/[^\d]/g, ''))} placeholder="175" />}
            </Field>
            <Field label="Weight (kg)" error={f.weightKg && (w < 30 || w > 250) ? '30 to 250' : null}>
              {(p) => <input {...p} inputMode="decimal" className="field text-[20px] font-bold" value={f.weightKg} onChange={(e) => set('weightKg', e.target.value.replace(/[^\d.]/g, ''))} placeholder="72" />}
            </Field>
          </div>
        )}
        {step === 4 && ACTIVITY.map(([v, t, s, I]) => <Choice key={v} selected={f.activity === v} onClick={() => set('activity', v)} title={t} sub={s} icon={I} />)}
        {step === 5 && (
          <>
            <Stepper label="Training days" value={f.trainingDaysPerWeek} onChange={(v) => set('trainingDaysPerWeek', v)} min={3} max={6} suffix="/wk" />
            <Stepper label="Meals a day" value={f.mealsPerDay} onChange={(v) => set('mealsPerDay', v)} min={3} max={5} />
            <div className="pt-2">
              <Field label="Weekly food budget (PKR)" hint="Your diet plan stays inside this." error={f.weeklyBudgetPKR && (budget < 500 || budget > 200000) ? 'At least PKR 500' : null}>
                {(p) => <input {...p} inputMode="numeric" className="field text-[20px] font-bold" value={f.weeklyBudgetPKR} onChange={(e) => set('weeklyBudgetPKR', e.target.value.replace(/[^\d]/g, ''))} placeholder="6000" />}
              </Field>
            </div>
          </>
        )}
        {step === 6 && (
          <div className="flex flex-wrap gap-2">
            {RESTRICTIONS.map(([v, l]) => (
              <Chip key={v} selected={f.restrictions.includes(v)} onClick={() => set('restrictions', f.restrictions.includes(v) ? f.restrictions.filter((x) => x !== v) : [...f.restrictions, v])}>
                {l}
              </Chip>
            ))}
          </div>
        )}
      </form>
    </FlowScreen>
  );
}
