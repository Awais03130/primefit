import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { kcal, MEAL_LABEL, pkr } from '../../lib/format.js';
import { Disclaimer, ErrorNote, Field, Loading, Modal, Notice, PageHeader, Panel, StatusPill, useToast } from '../../components/ui.jsx';
import FoodSearch from '../../components/FoodSearch.jsx';
import { amount, portionStep, portionText } from '../../lib/portions.js';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Local editable copy keeps per-serving values so totals update instantly.
function toLocal(days) {
  return days.map((d) => ({
    day: d.day,
    meals: d.meals.map((m) => ({
      mealType: m.mealType,
      targetCalories: m.targetCalories,
      items: m.items.map((i) => ({
        foodId: i.foodId,
        name: i.name,
        serving: i.serving,
        servings: i.servings,
        per: { calories: i.calories / i.servings, protein: i.protein / i.servings, carbs: i.carbs / i.servings, fat: i.fat / i.servings, pricePKR: i.pricePKR / i.servings },
      })),
    })),
  }));
}
const fromFood = (f) => ({ foodId: f._id, name: f.name, serving: f.servingDescription, servings: 1, per: { calories: f.calories, protein: f.protein, carbs: f.carbs, fat: f.fat, pricePKR: f.pricePKR } });
const val = (i, k) => i.per[k] * (Number(i.servings) || 0);

export default function DietEditor() {
  const { id } = useParams();
  const toast = useToast();
  const navigate = useNavigate();
  const { data, error, loading, reload } = useApi(`/diet-plans/${id}`, [id]);
  const [days, setDays] = useState(null);
  const [dayIdx, setDayIdx] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [calories, setCalories] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [swap, setSwap] = useState(null);

  useEffect(() => {
    if (!data) return;
    setDays(toLocal(data.plan.days));
    setCalories(data.plan.targets.calories);
    setNote(data.plan.coachNote || '');
    setDirty(false);
  }, [data]);

  const totals = useMemo(
    () =>
      days?.map((d) => {
        const items = d.meals.flatMap((m) => m.items);
        return ['calories', 'protein', 'carbs', 'fat', 'pricePKR'].reduce((t, k) => ({ ...t, [k]: items.reduce((s, i) => s + val(i, k), 0) }), {});
      }),
    [days],
  );

  if (loading && !data) return <Loading label="Loading plan" />;
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!days) return null;
  const { plan, profile } = data;
  const isDraft = plan.status === 'draft';
  const weekly = totals.reduce((s, t) => s + t.pricePKR, 0);
  const overBudget = profile?.weeklyBudgetPKR && weekly > profile.weeklyBudgetPKR;
  const t = plan.targets;

  const mutate = (fn) => {
    setDays((ds) => {
      const copy = JSON.parse(JSON.stringify(ds));
      fn(copy);
      return copy;
    });
    setDirty(true);
  };

  const saveEdits = async () => {
    setBusy('save');
    setErr(null);
    try {
      const body = { coachNote: note, days: days.map((d) => ({ day: d.day, meals: d.meals.map((m) => ({ mealType: m.mealType, targetCalories: m.targetCalories, items: m.items.map((i) => ({ foodId: i.foodId, servings: Number(i.servings) })) })) })) };
      if (Number(calories) !== plan.targets.calories) body.calories = Number(calories);
      await api.patch(`/diet-plans/${id}`, body);
      toast('Changes saved');
      await reload();
      return true;
    } catch (e) {
      setErr(errorMessage(e));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const approve = async () => {
    if (dirty || Number(calories) !== plan.targets.calories) {
      const ok = await saveEdits();
      if (!ok) return;
    }
    setBusy('approve');
    setErr(null);
    try {
      await api.post(`/diet-plans/${id}/approve`, { coachNote: note });
      toast(`Plan approved. ${plan.userId.name} has been emailed.`);
      navigate('/staff/approvals');
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const reject = async () => {
    setBusy('reject');
    try {
      await api.post(`/diet-plans/${id}/reject`, { reason });
      toast('Plan sent back');
      navigate('/staff/approvals');
    } catch (e) {
      setErr(errorMessage(e));
      setRejectOpen(false);
    } finally {
      setBusy(null);
    }
  };

  const d = days[dayIdx];
  const dt = totals[dayIdx];
  const off = (x) => Math.abs(x.calories - t.calories) > t.calories * 0.05 || x.protein < t.protein * 0.9;

  return (
    <div>
      <Link to="/staff/approvals" className="-ml-2 mb-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[14px] font-semibold text-steel hover:bg-brand-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Approvals
      </Link>
      <PageHeader title={`Diet plan for ${plan.userId.name}`} description={`Version ${plan.version}. Made from the gym’s food list to fit this member’s calories, protein and budget. Change foods or amounts, then approve.`} actions={<StatusPill status={plan.status} />} />
      {err && <div className="mb-4"><ErrorNote message={err} /></div>}
      {plan.warnings?.filter((w) => !/unverified/i.test(w)).map((w) => <Notice key={w} tone="warn" className="mb-3">{w}</Notice>)}
      {!isDraft && <Notice tone="info" className="mb-4">This plan is {plan.status}. Only drafts can be changed.</Notice>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Panel>
          <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
            {days.map((x, i) => (
              <button key={x.day} type="button" onClick={() => setDayIdx(i)} className={`min-w-[62px] rounded-[16px] border px-3 py-2 text-center ${i === dayIdx ? 'border-brand bg-brand text-white' : 'border-rule bg-paper hover:border-brand-bright'}`}>
                <span className="block text-[13px] font-semibold">{DAY_NAMES[i]}</span>
                <span className={`num block text-[17px] ${i === dayIdx ? 'text-pop' : off(totals[i]) ? 'text-plate-red' : ''}`}>{kcal(totals[i].calories)}</span>
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {d.meals.map((m, mi) => (
              <div key={mi} className="rounded-[18px] border border-chalk-2 bg-paper">
                <div className="flex items-center justify-between border-b border-chalk-2 px-4 py-2.5">
                  <h2 className="text-[19px] font-semibold">{MEAL_LABEL[m.mealType]}</h2>
                  <span className="num text-[17px] font-semibold">{kcal(m.items.reduce((s, i) => s + val(i, 'calories'), 0))}<span className="font-sans text-[13px] font-normal text-steel"> / {kcal(m.targetCalories)} kcal</span></span>
                </div>
                <ul className="divide-y divide-chalk-2">
                  {m.items.map((it, ii) => (
                    <li key={ii} className="flex flex-wrap items-center gap-2 px-4 py-2">
                      <span className="min-w-[150px] flex-1">
                        <span className="block text-[15px]">{it.name}</span>
                        <span className="block text-[13px] text-steel">{portionText(it.servings, it.serving)}</span>
                      </span>
                      {/* Pieces (roti, eggs) change by one; bowls, cups and grams by half. */}
                      <div className="flex items-center gap-1" role="group" aria-label={`Amount of ${it.name}`}>
                        <button
                          type="button"
                          className="btn-ghost btn-sm px-2"
                          disabled={!isDraft || Number(it.servings) <= portionStep(it.serving)}
                          aria-label={`Less ${it.name}`}
                          onClick={() => mutate((ds) => { const x = ds[dayIdx].meals[mi].items[ii]; x.servings = Math.max(portionStep(x.serving), Number(x.servings) - portionStep(x.serving)); })}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="num w-[38px] text-center text-[17px] font-semibold" aria-live="polite">{amount(it.servings)}</span>
                        <button
                          type="button"
                          className="btn-ghost btn-sm px-2"
                          disabled={!isDraft || Number(it.servings) >= 10}
                          aria-label={`More ${it.name}`}
                          onClick={() => mutate((ds) => { const x = ds[dayIdx].meals[mi].items[ii]; x.servings = Math.min(10, Number(x.servings) + portionStep(x.serving)); })}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="num w-[64px] text-right text-[16px] font-semibold">{kcal(val(it, 'calories'))}</span>
                      {isDraft && (
                        <>
                          <button type="button" className="btn-ghost btn-sm" onClick={() => setSwap({ dayIdx, mi, ii })}>Swap</button>
                          <button type="button" className="rounded-md p-1.5 text-steel hover:text-plate-red" aria-label={`Remove ${it.name}`} onClick={() => mutate((ds) => { ds[dayIdx].meals[mi].items.splice(ii, 1); })}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
                {isDraft && (
                  <div className="px-4 py-2.5">
                    <button type="button" className="btn-ghost btn-sm" onClick={() => setSwap({ dayIdx, mi, ii: null })}>
                      <Plus className="h-3.5 w-3.5" /> Add food
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ['Calories', `${kcal(dt.calories)}`, `${kcal(t.calories)} ±5%`, Math.abs(dt.calories - t.calories) > t.calories * 0.05],
              ['Protein', `${Math.round(dt.protein)} g`, `at least ${Math.round(t.protein * 0.9)} g`, dt.protein < t.protein * 0.9],
              ['Carbs / fat', `${Math.round(dt.carbs)} / ${Math.round(dt.fat)} g`, `${t.carbs} / ${t.fat} g`, false],
              ['Day cost', pkr(dt.pricePKR), '', false],
            ].map(([l, v, s, bad]) => (
              <div key={l} className={`rounded-[16px] px-3 py-2 ${bad ? 'bg-plate-red/10' : 'bg-chalk'}`}>
                <p className="text-[12px] font-semibold text-steel">{l}</p>
                <p className={`num text-[20px] font-semibold ${bad ? 'text-plate-red' : ''}`}>{v}</p>
                {s && <p className="text-[12px] text-steel">{s}</p>}
              </div>
            ))}
          </div>
        </Panel>

        <div className="space-y-4 lg:sticky lg:top-8 lg:self-start">
          <Panel title="Targets">
            <Field label="Daily calories" hint="Must stay inside the safety limits. Macros recalculate on save.">
              {(p) => <input {...p} className="field num text-[20px]" inputMode="numeric" disabled={!isDraft} value={calories} onChange={(e) => setCalories(e.target.value)} />}
            </Field>
            <p className="mt-3 text-[14px] text-steel">Protein {t.protein} g · carbs {t.carbs} g · fat {t.fat} g · maintenance {kcal(plan.tdee)} kcal</p>
            <div className={`mt-4 rounded-[16px] px-3 py-2.5 ${overBudget ? 'bg-plate-red/10' : 'bg-chalk'}`}>
              <p className="text-[12px] font-semibold text-steel">Weekly cost</p>
              <p className={`num text-[26px] font-semibold ${overBudget ? 'text-plate-red' : ''}`}>{pkr(weekly)}</p>
              <p className="text-[12px] text-steel">Member budget {pkr(profile?.weeklyBudgetPKR)}</p>
            </div>
          </Panel>
          <Panel title="Coach note">
            <textarea className="field min-h-[90px]" disabled={!isDraft} value={note} onChange={(e) => { setNote(e.target.value); setDirty(true); }} placeholder="Shown to the member with the plan" aria-label="Coach note" />
          </Panel>
          {isDraft && (
            <div className="flex flex-col gap-2">
              {dirty && <button type="button" className="btn-ghost" disabled={!!busy} onClick={saveEdits}>{busy === 'save' ? 'Saving…' : 'Save changes'}</button>}
              <button type="button" className="btn-primary py-3" disabled={!!busy || overBudget} onClick={approve}>{busy === 'approve' ? 'Approving…' : 'Approve plan'}</button>
              <button type="button" className="btn-danger" disabled={!!busy} onClick={() => setRejectOpen(true)}>Reject with reason</button>
              {overBudget && <p className="text-[13px] text-plate-red">Swap foods to bring the week under budget before approving.</p>}
            </div>
          )}
          <Disclaimer />
        </div>
      </div>

      <Modal open={!!swap} onClose={() => setSwap(null)} title={swap?.ii === null ? 'Add food' : 'Swap food'}>
        <p className="mb-3 text-[14px] text-steel">Search the food list. The new food starts at one portion.</p>
        <FoodSearch
          autoFocus
          onPick={(f) => {
            mutate((ds) => {
              const items = ds[swap.dayIdx].meals[swap.mi].items;
              if (swap.ii === null) items.push(fromFood(f));
              else items[swap.ii] = fromFood(f);
            });
            setSwap(null);
          }}
        />
      </Modal>
      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject plan"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setRejectOpen(false)}>Cancel</button>
            <button type="button" className="btn-danger" disabled={reason.trim().length < 3 || busy === 'reject'} onClick={reject}>Reject plan</button>
          </>
        }
      >
        <Field label="Reason" hint="The member sees this reason in the app and by email.">{(p) => <textarea {...p} className="field min-h-[100px]" value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
      </Modal>
    </div>
  );
}
