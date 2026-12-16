import { useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { dayLabel, dateTime } from '../../lib/format.js';
import { DemoLabel, Empty, ErrorNote, Loading, Notice, PageHeader, Panel, useToast } from '../../components/ui.jsx';
import { ExerciseChart } from '../../components/viz.jsx';

function SessionLogger({ plan, targets, onSaved }) {
  const toast = useToast();
  const [dayIdx, setDayIdx] = useState(0);
  const [sets, setSets] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const day = plan.days[dayIdx];
  const tBy = useMemo(() => new Map(targets.map((t) => [String(t.exerciseId?._id || t.exerciseId), t])), [targets]);

  useEffect(() => {
    const init = {};
    for (const ex of day.exercises) {
      const t = tBy.get(String(ex.exerciseId));
      init[ex.exerciseId] = Array.from({ length: ex.sets }, () => ({ reps: t?.reps ?? ex.repMin, weightKg: t?.weightKg ?? 0 }));
    }
    setSets(init);
    setResult(null);
  }, [dayIdx, day, tBy]);

  const setVal = (exId, i, key, v) => setSets((s) => ({ ...s, [exId]: s[exId].map((x, j) => (j === i ? { ...x, [key]: v } : x)) }));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const entries = day.exercises
        .map((ex) => ({ exerciseId: ex.exerciseId, sets: (sets[ex.exerciseId] || []).filter((x) => x.reps !== '' && Number(x.reps) > 0).map((x) => ({ reps: Number(x.reps), weightKg: Number(x.weightKg) || 0 })) }))
        .filter((e) => e.sets.length);
      const r = await api.post('/workout-logs', { dayName: day.name, entries });
      setResult(r.data.targets);
      toast('Session saved');
      onSaved();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="Log today’s session">
      <div className="mb-4 flex flex-wrap gap-1.5">
        {plan.days.map((d, i) => (
          <button key={d.name + i} type="button" onClick={() => setDayIdx(i)} className={`rounded-[16px] border px-3 py-1.5 text-[14px] font-semibold ${i === dayIdx ? 'border-brand bg-brand text-white' : 'border-rule bg-paper hover:border-brand-bright'}`}>
            {d.name}
          </button>
        ))}
      </div>
      {error && <div className="mb-3"><ErrorNote message={error} /></div>}
      <div className="space-y-4">
        {day.exercises.map((ex) => {
          const t = tBy.get(String(ex.exerciseId));
          return (
            <div key={ex.exerciseId} className="rounded-[18px] border border-chalk-2 bg-paper p-3 sm:p-3.5">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold">{ex.name}</p>
                <p className="text-[13px] text-steel">
                  {ex.repMin}–{ex.repMax} reps{t && <> · target <span className="num text-[15px] font-semibold text-ink">{t.weightKg} kg × {t.reps}</span></>}
                  {t?.source === 'coach' && <span className="ml-1.5 rounded-full bg-plate-blue/10 px-2 py-0.5 text-[11px] font-semibold text-plate-blue">Set by coach</span>}
                </p>
              </div>
              {t?.source === 'coach' && t.note && <p className="mb-2 text-[13px] italic text-steel">Coach: {t.note}</p>}
              <div className="grid gap-2">
                <div className="grid grid-cols-[34px_minmax(0,1fr)_10px_minmax(0,1fr)_40px] gap-1.5 text-center text-[12px] font-semibold text-steel sm:max-w-[420px] sm:gap-2" aria-hidden="true">
                  <span className="text-left">Set</span>
                  <span>Weight (kg)</span>
                  <span />
                  <span>Reps</span>
                  <span />
                </div>
                {(sets[ex.exerciseId] || []).map((s, i) => (
                  <div key={i} className="grid grid-cols-[34px_minmax(0,1fr)_10px_minmax(0,1fr)_40px] items-center gap-1.5 sm:max-w-[420px] sm:gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-[13px] font-bold text-brand">{i + 1}</span>
                    <div>
                      <label className="sr-only" htmlFor={`w-${ex.exerciseId}-${i}`}>Weight in kg, set {i + 1}</label>
                      <input id={`w-${ex.exerciseId}-${i}`} className="field px-2 text-center font-semibold" inputMode="decimal" value={s.weightKg} onChange={(e) => setVal(ex.exerciseId, i, 'weightKg', e.target.value)} />
                    </div>
                    <span className="text-center text-[13px] text-steel" aria-hidden="true">×</span>
                    <div>
                      <label className="sr-only" htmlFor={`r-${ex.exerciseId}-${i}`}>Reps, set {i + 1}</label>
                      <input id={`r-${ex.exerciseId}-${i}`} className="field px-2 text-center font-semibold" inputMode="numeric" value={s.reps} onChange={(e) => setVal(ex.exerciseId, i, 'reps', e.target.value)} />
                    </div>
                    {sets[ex.exerciseId].length > 1 ? (
                      <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full text-steel hover:bg-plate-red/10 hover:text-plate-red" aria-label={`Remove set ${i + 1}`} onClick={() => setSets((x) => ({ ...x, [ex.exerciseId]: x[ex.exerciseId].filter((_, j) => j !== i) }))}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>
                ))}
                <button type="button" className="btn-ghost btn-sm mt-1 w-fit" onClick={() => setSets((x) => ({ ...x, [ex.exerciseId]: [...(x[ex.exerciseId] || []), { ...(x[ex.exerciseId]?.slice(-1)[0] || { reps: ex.repMin, weightKg: 0 }) }] }))}>
                  <Plus className="h-3.5 w-3.5" /> Add set
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <button type="button" className="btn-primary mt-4 w-full py-3 sm:w-auto" disabled={busy} onClick={save}>
        {busy ? 'Saving…' : 'Save session'}
      </button>
      {result && (
        <div className="mt-4 rounded-[20px] surface-brand p-4">
          <p className="mb-2 text-[14px] text-white/80">Next time</p>
          <ul className="space-y-1.5">
            {result.map((t) => {
              const ex = day.exercises.find((e) => String(e.exerciseId) === String(t.exerciseId));
              return (
                <li key={t._id} className="flex flex-wrap items-center justify-between gap-x-3">
                  <span className="min-w-0">{ex?.name}</span>
                  <span className="num whitespace-nowrap text-[18px] font-bold text-pop">
                    Next: {t.weightKg} kg × {t.reps}
                    {t.flag === 'stalled' && <span className="ml-2 font-sans text-[12px] text-plate-red">flagged for coach</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Panel>
  );
}

function History({ plan }) {
  const exercises = plan.days.flatMap((d) => d.exercises).filter((e, i, a) => a.findIndex((x) => String(x.exerciseId) === String(e.exerciseId)) === i);
  const [exId, setExId] = useState(exercises[0]?.exerciseId);
  const { data } = useApi(exId ? `/workout-logs?exerciseId=${exId}&limit=30` : null, [exId]);
  const points = (data?.items || [])
    .map((l) => {
      const e = l.entries.find((x) => String(x.exerciseId) === String(exId));
      return { date: l.date, weight: Math.max(...e.sets.map((s) => s.weightKg)) };
    })
    .reverse();
  return (
    <Panel title="Progress per exercise">
      <select className="field mb-3" value={exId} onChange={(e) => setExId(e.target.value)} aria-label="Exercise">
        {exercises.map((e) => (
          <option key={e.exerciseId} value={e.exerciseId}>{e.name}</option>
        ))}
      </select>
      {points.length > 1 ? <ExerciseChart data={points} /> : <p className="py-6 text-[14px] text-steel">Log this exercise twice to see a chart.</p>}
      {data?.items?.length > 0 && (
        <ul className="mt-3 divide-y divide-chalk-2 text-[14px]">
          {data.items.slice(0, 5).map((l) => {
            const e = l.entries.find((x) => String(x.exerciseId) === String(exId));
            return (
              <li key={l._id} className="flex justify-between py-2">
                <span className="text-steel">{dayLabel(l.date)}</span>
                <span>{e.sets.map((s) => `${s.weightKg}×${s.reps}`).join(', ')}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

export default function Workout() {
  const toast = useToast();
  const planReq = useApi('/workout-plans/me');
  const targetsReq = useApi('/targets/me');
  const [busy, setBusy] = useState(false);
  const [genError, setGenError] = useState(null);

  if ((planReq.loading && !planReq.data) || (targetsReq.loading && !targetsReq.data)) return <Loading label="Loading your workout" />;
  if (planReq.error) return <ErrorNote message={planReq.error} onRetry={planReq.reload} />;
  const { plan, pending } = planReq.data;

  const request = async () => {
    setBusy(true);
    setGenError(null);
    try {
      const r = await api.post('/workout-plans/generate', {});
      toast(r.data.message);
      planReq.reload();
    } catch (e) {
      setGenError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Workout"
        pose="lift"
        say="Log every set. Hit the top of the rep range twice and I’ll add weight for you next time."
        actions={
          <>
            <DemoLabel show={plan?.isDemo} />
            <button type="button" className="btn-ghost" disabled={busy || pending?.status === 'draft'} onClick={request}>
              <RefreshCw className="h-4 w-4" /> {plan ? 'Request a new plan' : 'Request a plan'}
            </button>
          </>
        }
      />
      {genError && <div className="mb-4"><ErrorNote message={genError} /></div>}
      {pending?.status === 'draft' && <Notice tone="warn" className="mb-4">A new workout plan is waiting for your coach’s approval (requested {dateTime(pending.createdAt)}).</Notice>}
      {pending?.status === 'rejected' && !plan && <Notice tone="warn" className="mb-4">Your coach did not approve the last workout plan: “{pending.rejectionReason}”.</Notice>}
      {!plan ? (
        pending?.status === 'draft' ? (
          <Empty title="Your coach is checking your plan">
            MyPrimeFit picked a template from your training days. You will see it here, and get an email, as soon as your coach approves it.
          </Empty>
        ) : (
          !pending && (
          <Empty title="No workout plan yet" action={<button type="button" className="btn-primary" disabled={busy} onClick={request}>Request a plan</button>}>
            MyPrimeFit picks a template from your training days per week (3 full body, 4 upper and lower, 5–6 push, pull, legs) and your coach approves it.
          </Empty>
          )
        )
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <SessionLogger plan={plan} targets={targetsReq.data?.items || []} onSaved={targetsReq.reload} />
          <div className="space-y-5">
            <Panel title={plan.template}>
              <ul className="space-y-3">
                {plan.days.map((d, i) => (
                  <li key={i}>
                    <p className="font-display text-[18px] font-semibold">{d.name}</p>
                    <p className="text-[14px] text-steel">{d.exercises.map((e) => `${e.name} ${e.sets}×${e.repMin}–${e.repMax}`).join(' · ')}</p>
                  </li>
                ))}
              </ul>
              {plan.coachNote && <p className="mt-4 rounded-[16px] bg-chalk px-3 py-2 text-[14px]">Coach: {plan.coachNote}</p>}
            </Panel>
            <History plan={plan} />
          </div>
        </div>
      )}
    </div>
  );
}
