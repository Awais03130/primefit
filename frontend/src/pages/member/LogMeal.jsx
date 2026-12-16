import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Minus, Plus, Sparkles, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { kcal, MEAL_LABEL, todayKarachi } from '../../lib/format.js';
import { portionText } from '../../lib/portions.js';
import { ErrorNote, Field, Notice, PageHeader, Panel, useToast } from '../../components/ui.jsx';
import FoodSearch from '../../components/FoodSearch.jsx';

const EXAMPLES = ['Grilled chicken breast and a cup of brown rice', '2 boiled eggs and 2 slices of whole wheat bread', '1 chicken shawarma and a banana shake', '200 g grilled fish and a green salad'];

function defaultMealType() {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', hour: '2-digit', hour12: false }).format(new Date()));
  if (h >= 4 && h < 11) return 'breakfast';
  if (h >= 11 && h < 16) return 'lunch';
  if (h >= 16 && h < 19) return 'snack';
  return 'dinner';
}

const nut = (food, servings) => ({
  calories: food.calories * servings,
  protein: food.protein * servings,
  carbs: food.carbs * servings,
  fat: food.fat * servings,
});

let keySeq = 0;
const row = (food, servings, parsedName) => ({ key: ++keySeq, food, servings, parsedName });

export default function LogMeal() {
  const toast = useToast();
  const navigate = useNavigate();
  const [mealType, setMealType] = useState(defaultMealType());
  const [date, setDate] = useState(todayKarachi());
  const [text, setText] = useState('');
  const [rows, setRows] = useState([]);
  const [sourceText, setSourceText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [aiDown, setAiDown] = useState(false);

  const parse = async () => {
    setParsing(true);
    setError(null);
    setAiDown(false);
    try {
      const r = await api.post('/meals/parse', { text, mealType });
      setSourceText(r.data.sourceText);
      setRows(r.data.items.map((it) => row(it.matched ? it.food : null, it.matched ? it.servings : it.quantity, it.parsedName)));
      if (!r.data.items.length) setError('No foods found in that sentence. Try naming the food, or add it with search below.');
    } catch (e) {
      setError(errorMessage(e));
      if (e.response?.status === 503 || e.response?.status === 429) setAiDown(true);
    } finally {
      setParsing(false);
    }
  };

  const update = (key, patch) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const remove = (key) => setRows((rs) => rs.filter((r) => r.key !== key));
  const step = (key, delta) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, servings: Math.max(0.25, Math.round((Number(r.servings) + delta) * 4) / 4) } : r)));

  const totals = useMemo(
    () =>
      rows
        .filter((r) => r.food)
        .reduce(
          (t, r) => {
            const n = nut(r.food, Number(r.servings) || 0);
            return { calories: t.calories + n.calories, protein: t.protein + n.protein, carbs: t.carbs + n.carbs, fat: t.fat + n.fat };
          },
          { calories: 0, protein: 0, carbs: 0, fat: 0 },
        ),
    [rows],
  );
  const unmatched = rows.filter((r) => !r.food).length;

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await api.post('/meals', {
        mealType,
        date,
        sourceText: sourceText || undefined,
        items: rows.filter((r) => r.food).map((r) => ({ foodId: r.food._id, servings: Number(r.servings) })),
      });
      toast(`${MEAL_LABEL[mealType]} saved · ${kcal(totals.calories)} kcal`);
      navigate('/app');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="Log a meal" pose="meal" say="Tell me what you ate in plain words. I’ll take the numbers from the gym’s food list." />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Panel>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Meal">
                {(p) => (
                  <select {...p} className="field" value={mealType} onChange={(e) => setMealType(e.target.value)}>
                    {Object.entries(MEAL_LABEL).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label="Day">{(p) => <input {...p} type="date" className="field" max={todayKarachi()} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
            </div>
            <Field label="What did you eat?" className="mt-4">
              {(p) => (
                <textarea
                  {...p}
                  className="field min-h-[96px] resize-y text-[17px]"
                  maxLength={400}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="2 boiled eggs and 2 slices of whole wheat bread"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && text.trim().length > 1) parse();
                  }}
                />
              )}
            </Field>
            <div className="mt-3 flex flex-wrap gap-2">
              {EXAMPLES.map((ex) => (
                <button key={ex} type="button" onClick={() => setText(ex)} className="rounded-full border border-rule bg-paper px-3 py-1 text-[13px] text-steel hover:border-brand-bright hover:text-ink">
                  {ex}
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" className="btn-dark" disabled={parsing || text.trim().length < 2} onClick={parse}>
                <Sparkles className="h-4 w-4" /> {parsing ? 'Reading your meal…' : 'Read my meal'}
              </button>
              <span className="text-[13px] text-steel">Nothing is saved until you press Save meal.</span>
            </div>
          </Panel>

          {error && <ErrorNote message={error} />}
          {aiDown && <Notice tone="info">You can still log this meal: search for each food below and set the amount.</Notice>}

          <Panel title="Foods in this meal" bodyClass="p-0">
            {rows.length === 0 ? (
              <p className="px-5 py-6 text-[15px] text-steel">Read a sentence above, or add foods one by one with search.</p>
            ) : (
              <ul className="divide-y divide-chalk-2">
                {rows.map((r) => (
                  <li key={r.key} className={`px-4 py-4 sm:px-5 ${r.food ? '' : 'bg-plate-yellow/10'}`}>
                    {r.food ? (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                        <div className="min-w-[160px] flex-1">
                          <p className="font-semibold">{r.food.name}</p>
                          <p className="text-[13px] text-steel">
                            1 serving = {r.food.servingDescription}
                            {r.parsedName && r.parsedName.toLowerCase() !== r.food.name.toLowerCase() && <> · you wrote “{r.parsedName}”</>}
                                                      </p>
                          <div className="mt-2 max-w-[340px]">
                            <details>
                              <summary className="-ml-2 inline-flex cursor-pointer rounded-full px-2 py-1.5 text-[13px] font-semibold text-brand hover:bg-brand-soft">Change food</summary>
                              <div className="mt-2">
                                <FoodSearch onPick={(f) => update(r.key, { food: f })} />
                              </div>
                            </details>
                          </div>
                        </div>
                        <div className="flex items-center gap-1" aria-label="Servings">
                          <button type="button" className="btn-ghost btn-sm px-2" onClick={() => step(r.key, -0.5)} aria-label="Less">
                            <Minus className="h-4 w-4" />
                          </button>
                          <input
                            className="field w-[72px] text-center"
                            inputMode="decimal"
                            value={r.servings}
                            onChange={(e) => update(r.key, { servings: e.target.value })}
                            onBlur={(e) => update(r.key, { servings: Math.max(0.25, Math.min(20, Number(e.target.value) || 1)) })}
                            aria-label={`Servings of ${r.food.name}`}
                          />
                          <button type="button" className="btn-ghost btn-sm px-2" onClick={() => step(r.key, 0.5)} aria-label="More">
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="w-[120px] text-right">
                          <p className="num text-[22px] font-semibold">{kcal(nut(r.food, Number(r.servings) || 0).calories)} kcal</p>
                          <p className="text-[12.5px] text-steel">{Math.round(nut(r.food, Number(r.servings) || 0).protein)} g protein</p>
                        </div>
                        <button type="button" className="rounded-md p-2 text-steel hover:bg-chalk hover:text-plate-red" onClick={() => remove(r.key)} aria-label={`Remove ${r.food.name}`}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <div>
                        <p className="mb-2 flex items-center gap-2 text-[15px] font-semibold">
                          <AlertTriangle className="h-4 w-4 text-plate-yellow-dark" /> “{r.parsedName}” is not in the food list. Pick the closest food:
                        </p>
                        <div className="flex gap-2">
                          <div className="flex-1">
                            <FoodSearch onPick={(f) => update(r.key, { food: f, servings: r.servings || 1 })} placeholder={`Search for ${r.parsedName}`} />
                          </div>
                          <button type="button" className="btn-ghost" onClick={() => remove(r.key)}>
                            Skip
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-chalk-2 px-4 py-4 sm:px-5">
              <p className="mb-2 text-[13px] font-semibold text-steel">Add a food</p>
              <FoodSearch onPick={(f) => setRows((rs) => [...rs, row(f, 1)])} />
            </div>
          </Panel>
        </div>

        <aside aria-label="Meal total" className="lg:sticky lg:top-8 lg:self-start">
          <div className="rounded-[var(--radius-panel)] surface-brand p-5 text-white">
            <p className="text-[14px] text-white/80">{MEAL_LABEL[mealType]} total</p>
            <p className="num mt-1 text-[56px] font-bold leading-none text-pop">{kcal(totals.calories)}</p>
            <p className="text-[14px] text-white/80">kcal</p>
            <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
              {[
                ['Protein', totals.protein, 'bg-plate-blue'],
                ['Carbs', totals.carbs, 'bg-plate-green'],
                ['Fat', totals.fat, 'bg-plate-red'],
              ].map(([l, v, c]) => (
                <div key={l} className="rounded-[16px] bg-white/5 px-2 py-2.5">
                  <dt className="flex items-center justify-center gap-1.5 text-[12px] text-white/80">
                    <span className={`h-2 w-2 rounded-full ${c}`} />
                    {l}
                  </dt>
                  <dd className="num text-[22px] font-semibold">{Math.round(v)} g</dd>
                </div>
              ))}
            </dl>
            {unmatched > 0 && <p className="mt-4 text-[13px] text-pop">{unmatched} food{unmatched > 1 ? 's' : ''} still need a match. Unmatched foods are not saved.</p>}
            <button type="button" className="btn mt-5 w-full bg-white py-3 text-[16px] font-bold text-brand shadow-lg hover:bg-pop disabled:bg-white/15 disabled:text-white/60 disabled:shadow-none" disabled={saving || !rows.some((r) => r.food)} onClick={save}>
              {saving ? 'Saving…' : 'Save meal'}
            </button>
          </div>
          <p className="mt-3 px-1 text-[13px] text-steel">
            One serving is the standard portion shown under each food. {rows.filter((r) => r.food).length > 0 && `${rows.filter((r) => r.food).map((r) => `${r.food.name}: ${portionText(r.servings, r.food.servingDescription)}`).join(', ')}.`}
          </p>
        </aside>
      </div>
    </div>
  );
}
