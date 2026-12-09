import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi, useDebounced } from '../../lib/hooks.js';
import { pkr } from '../../lib/format.js';
import { ErrorNote, Field, Loading, Modal, Notice, PageHeader, Pagination, StackTable, Tabs, useToast } from '../../components/ui.jsx';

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
        <fieldset>
          <legend className="label">Tags</legend>
          <div className="flex flex-wrap gap-2">
            {TAGS.map((t) => (
              <label key={t} className={`cursor-pointer rounded-full border px-3 py-1 text-[13px] ${f.dietTags.includes(t) ? 'border-brand bg-brand text-white' : 'border-rule bg-white'}`}>
                <input type="checkbox" className="sr-only" checked={f.dietTags.includes(t)} onChange={() => setF((x) => ({ ...x, dietTags: x.dietTags.includes(t) ? x.dietTags.filter((y) => y !== t) : [...x.dietTags, t] }))} />
                {t}
              </label>
            ))}
            <label className={`cursor-pointer rounded-full border px-3 py-1 text-[13px] ${f.isMainDish ? 'border-brand bg-brand text-white' : 'border-rule bg-white'}`}>
              <input type="checkbox" className="sr-only" checked={!!f.isMainDish} onChange={() => setF((x) => ({ ...x, isMainDish: !x.isMainDish }))} />
              main dish
            </label>
          </div>
        </fieldset>
      </div>
    </Modal>
  );
}

export default function Foods() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [verified, setVerified] = useState('all');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q, 300);
  const qs = new URLSearchParams({ page, limit: 40, ...(dq ? { q: dq } : {}), ...(category ? { category } : {}), ...(verified !== 'all' ? { verified } : {}) }).toString();
  const { data, error, loading, reload } = useApi(`/foods?${qs}`, [qs]);
  const unverifiedCount = useApi('/foods?verified=false&limit=1');
  const [editing, setEditing] = useState(null);

  const verify = async (food) => {
    try {
      await api.patch(`/foods/${food._id}/verify`, { verified: true });
      toast(`${food.name} marked verified`);
      reload();
      unverifiedCount.reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  };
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
      <PageHeader title="Food database" description="Every calorie number in MyPrimeFit comes from this list. Values are per standard serving." actions={<button type="button" className="btn-primary" onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> Add food</button>} />
      {unverifiedCount.data?.total > 0 && (
        <Notice tone="warn" className="mb-4">
          {unverifiedCount.data.total} foods came from the AI-drafted seed and are still unverified. Check the numbers and prices, then mark each one verified. Plans flag unverified foods for the coach.
        </Notice>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-[1_1_200px] sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-steel" aria-hidden="true" />
          <input className="field pl-9" placeholder="Search name or alias" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search foods" />
        </div>
        <select className="field w-auto min-w-0 max-w-full capitalize" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} aria-label="Category">
          <option value="">All categories</option>
          {(data?.categories || []).map((c) => <option key={c} value={c}>{label(c)}</option>)}
        </select>
        <Tabs value={verified} onChange={(v) => { setVerified(v); setPage(1); }} tabs={[{ value: 'all', label: 'All' }, { value: 'false', label: 'Unverified' }, { value: 'true', label: 'Verified' }]} />
      </div>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorNote message={error} onRetry={reload} />
      ) : (
        <div className="panel relative overflow-x-auto">
          <StackTable className="min-w-[860px]">
            <thead>
              <tr>
                <th>Food</th>
                <th>Serving</th>
                <th className="text-right">kcal</th>
                <th className="text-right">P / C / F (g)</th>
                <th className="text-right">Price</th>
                <th>Status</th>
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
                  <td>
                    {f.verified ? (
                      <span className="text-[13px] font-semibold text-plate-green">Verified</span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-plate-yellow/20 px-2.5 py-0.5 text-[12px] font-semibold text-plate-yellow-dark">Unverified</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-right [&>button]:my-0.5">
                    {!f.verified && <button type="button" className="btn-ghost btn-sm mr-1" onClick={() => verify(f)}>Mark verified</button>}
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
