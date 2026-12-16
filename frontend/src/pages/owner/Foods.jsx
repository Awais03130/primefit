import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi, useDebounced } from '../../lib/hooks.js';
import { pkr } from '../../lib/format.js';
import { ErrorNote, Field, Loading, Modal, PageHeader, Pagination, StackTable, useToast } from '../../components/ui.jsx';

const TAGS = ['vegetarian', 'halal', 'contains-dairy', 'contains-nuts', 'contains-beef'];
const label = (c) => c.replace(/_/g, ' ');

function FoodForm({ food, categories, onClose, onDone }) {
  const [f, setF] = useState(
    food
      ? { ...food, aliases: food.aliases.join(', ') }
      : { name: '', aliases: '', category: 'bread', servingDescription: '', servingGrams: '', calories: '', protein: '', carbs: '', fat: '', pricePKR: '', dietTags: ['halal'], isMainDish: false },
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const num = (k) => <Field label={{ servingGrams: 'Serving (g)', calories: 'Calories', protein: 'Protein (g)', carbs: 'Carbs (g)', fat: 'Fat (g)', pricePKR: 'Price per serving (PKR)' }[k]}>{(p) => <input {...p} className="field" inputMode="decimal" value={f[k]} onChange={set(k)} />}</Field>;
  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={food ? `Edit ${food.name}` : 'Add a food'}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn-primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setErr(null);
              const body = {
                name: f.name,
                aliases: String(f.aliases).split(',').map((s) => s.trim()).filter(Boolean),
                category: f.category,
                servingDescription: f.servingDescription,
                servingGrams: Number(f.servingGrams),
                calories: Number(f.calories),
                protein: Number(f.protein),
                carbs: Number(f.carbs),
                fat: Number(f.fat),
                pricePKR: Number(f.pricePKR),
                dietTags: f.dietTags,
                isMainDish: !!f.isMainDish,
              };
              try {
                if (food) await api.put(`/foods/${food._id}`, body);
                else await api.post('/foods', body);
                onDone();
              } catch (e) {
                setErr(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {food ? 'Save food' : 'Add food'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {err && <ErrorNote message={err} />}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Name">{(p) => <input {...p} className="field" value={f.name} onChange={set('name')} />}</Field>
          <Field label="Category">
            {(p) => (
              <select {...p} className="field capitalize" value={f.category} onChange={set('category')}>
                {categories.map((c) => <option key={c} value={c}>{label(c)}</option>)}
              </select>
            )}
          </Field>
          <Field label="Aliases" hint="Comma separated, e.g. white rice, boiled rice, steamed rice" className="sm:col-span-2">{(p) => <input {...p} className="field" value={f.aliases} onChange={set('aliases')} />}</Field>
          <Field label="Standard serving" hint="e.g. 1 slice, 1 bowl, 1 cup cooked">{(p) => <input {...p} className="field" value={f.servingDescription} onChange={set('servingDescription')} />}</Field>
          {num('servingGrams')}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {num('calories')}
          {num('protein')}
          {num('carbs')}
          {num('fat')}
          {num('pricePKR')}
        </div>
        <NumberCheck f={f} />
        <fieldset>
          <legend className="label">Tags</legend>
          <div className="flex flex-wrap gap-2">
            {TAGS.map((t) => (
              <label key={t} className={`cursor-pointer rounded-full border px-3 py-1 text-[13px] ${f.dietTags.includes(t) ? 'border-brand bg-brand text-white' : 'border-rule bg-paper'}`}>
                <input type="checkbox" className="sr-only" checked={f.dietTags.includes(t)} onChange={() => setF((x) => ({ ...x, dietTags: x.dietTags.includes(t) ? x.dietTags.filter((y) => y !== t) : [...x.dietTags, t] }))} />
                {t}
              </label>
            ))}
            <label className={`cursor-pointer rounded-full border px-3 py-1 text-[13px] ${f.isMainDish ? 'border-brand bg-brand text-white' : 'border-rule bg-paper'}`}>
              <input type="checkbox" className="sr-only" checked={!!f.isMainDish} onChange={() => setF((x) => ({ ...x, isMainDish: !x.isMainDish }))} />
              main dish
            </label>
          </div>
        </fieldset>
      </div>
    </Modal>
  );
}

// Same rule the API applies on save: calories must match protein, carbs and fat (4, 4, 9 kcal per gram).
function NumberCheck({ f }) {
  const [p, c, fat, cal] = [f.protein, f.carbs, f.fat, f.calories].map((x) => Number(x));
  if ([p, c, fat, cal].some((x) => !Number.isFinite(x)) || [f.protein, f.carbs, f.fat, f.calories].some((x) => x === '')) return null;
  const expected = Math.round(p * 4 + c * 4 + fat * 9);
  const ok = Math.abs(cal - expected) <= Math.max(20, cal * 0.15);
  return (
    <p className={`rounded-[14px] px-3.5 py-2.5 text-[13.5px] ${ok ? 'bg-chalk text-steel' : 'bg-plate-red/10 text-plate-red'}`}>
      Protein, carbs and fat come to about {expected} kcal.{' '}
      {ok ? 'That matches the calories.' : `That does not match ${Math.round(cal)} kcal. Check the numbers before saving.`}
    </p>
  );
}

export default function Foods() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q, 300);
  const qs = new URLSearchParams({ page, limit: 40, ...(dq ? { q: dq } : {}), ...(category ? { category } : {}) }).toString();
  const { data, error, loading, reload } = useApi(`/foods?${qs}`, [qs]);
  const [editing, setEditing] = useState(null);

  const del = async (food) => {
    if (!window.confirm(`Delete ${food.name}? Saved meal logs keep their numbers.`)) return;
    try {
      await api.delete(`/foods/${food._id}`);
      toast('Food deleted');
      reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  };

  return (
    <div>
      <PageHeader title="Food list" description="Every calorie number in MyPrimeFit comes from this list. Values are for one standard serving, and each food is checked when it is saved." actions={<button type="button" className="btn-primary" onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> Add food</button>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-[1_1_200px] sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-steel" aria-hidden="true" />
          <input className="field pl-9" placeholder="Search name or alias" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search foods" />
        </div>
        <select className="field w-auto min-w-0 max-w-full capitalize" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} aria-label="Category">
          <option value="">All categories</option>
          {(data?.categories || []).map((c) => <option key={c} value={c}>{label(c)}</option>)}
        </select>
      </div>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorNote message={error} onRetry={reload} />
      ) : (
        <div className="panel relative overflow-x-auto">
          <StackTable className="min-w-[760px]">
            <thead>
              <tr>
                <th>Food</th>
                <th>Serving</th>
                <th className="text-right">kcal</th>
                <th className="text-right">P / C / F (g)</th>
                <th className="text-right">Price</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((f) => (
                <tr key={f._id}>
                  <td>
                    <p className="font-semibold">{f.name}</p>
                    <p className="max-w-[260px] truncate text-[12.5px] text-steel" title={f.aliases.join(', ')}>{label(f.category)} · {f.aliases.slice(0, 4).join(', ')}</p>
                  </td>
                  <td className="whitespace-nowrap text-[14px]">{f.servingDescription}<p className="text-[12.5px] text-steel">{f.servingGrams} g</p></td>
                  <td className="num text-right text-[17px] font-semibold">{Math.round(f.calories)}</td>
                  <td className="num whitespace-nowrap text-right text-[15px]">{f.protein} / {f.carbs} / {f.fat}</td>
                  <td className="whitespace-nowrap text-right text-[14px]">{pkr(f.pricePKR)}</td>
                  <td className="whitespace-nowrap text-right [&>button]:my-0.5">
                    <button type="button" className="btn-ghost btn-sm mr-1" onClick={() => setEditing(f)}>Edit</button>
                    <button type="button" className="btn-danger btn-sm" onClick={() => del(f)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </StackTable>
        </div>
      )}
      {data && <Pagination page={data.page} pages={data.pages} onPage={setPage} />}
      {editing && <FoodForm food={editing === 'new' ? null : editing} categories={data?.categories || []} onClose={() => setEditing(null)} onDone={() => { setEditing(null); toast('Food saved'); reload(); }} />}
    </div>
  );
}
