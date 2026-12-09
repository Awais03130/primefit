import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { dayLabel, kcal, MEAL_LABEL, servingsText } from '../../lib/format.js';
import { DemoLabel, Empty, ErrorNote, Loading, Modal, PageHeader, Pagination, useToast } from '../../components/ui.jsx';

export default function MealHistory() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi(`/meals?page=${page}&limit=30`, [page]);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [editError, setEditError] = useState(null);

  if (loading && !data) return <Loading label="Loading meals" />;
  if (error) return <ErrorNote message={error} onRetry={reload} />;

  const groups = [];
  for (const m of data.items) {
    const g = groups.find((x) => x.date === m.date);
    if (g) g.items.push(m);
    else groups.push({ date: m.date, items: [m] });
  }

  const del = async (m) => {
    if (!window.confirm(`Delete this ${MEAL_LABEL[m.mealType].toLowerCase()}? This cannot be undone.`)) return;
    try {
      await api.delete(`/meals/${m._id}`);
      toast('Meal deleted');
      reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  };

  const saveEdit = async () => {
    setBusy(true);
    setEditError(null);
    try {
      await api.patch(`/meals/${editing._id}`, { mealType: editing.mealType, items: editing.items.filter((i) => Number(i.servings) > 0).map((i) => ({ foodId: i.foodId, servings: Number(i.servings) })) });
      toast('Meal updated');
      setEditing(null);
      reload();
    } catch (e) {
      setEditError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Meal history" description="Every saved meal keeps the calories it had when you logged it." actions={<><DemoLabel show={data.items.some((m) => m.isDemo)} /><Link to="/app/log" className="btn-primary">Log a meal</Link></>} />
      {groups.length === 0 ? (
        <Empty title="No meals logged yet" action={<Link to="/app/log" className="btn-primary">Log your first meal</Link>}>
          Type what you ate and MyPrimeFit works out the calories from the food database.
        </Empty>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => {
            const total = g.items.reduce((s, m) => s + (m.totals?.calories || 0), 0);
            return (
              <section key={g.date} className="panel">
                <div className="flex items-center justify-between gap-3 border-b border-chalk-2 px-4 py-3 sm:px-5">
                  <h2 className="min-w-0 text-[17px] font-bold leading-tight sm:text-[19px]">{dayLabel(g.date, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-brand-soft px-3 py-1 text-[13px] font-semibold text-brand">
                    <span className="num text-[16px] font-extrabold">{kcal(total)}</span> kcal
                  </span>
                </div>
                <ul className="divide-y divide-chalk-2">
                  {g.items.map((m) => (
                    <li key={m._id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 sm:grid-cols-[84px_minmax(0,1fr)_auto] sm:items-start sm:px-5">
                      <span className="text-[14px] font-semibold text-steel sm:pt-1">{MEAL_LABEL[m.mealType]}</span>
                      <div className="col-span-2 row-start-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:pt-0.5">
                        <p className="text-[15px]">{m.items.map((i) => `${servingsText(i.servings)} × ${i.name}`).join(', ')}</p>
                        {m.sourceText && <p className="mt-0.5 text-[13px] italic text-steel">“{m.sourceText}”</p>}
                      </div>
                      <div className="flex items-center gap-0.5 sm:col-start-3 sm:row-start-1">
                        <span className="num mr-1 min-w-[56px] text-right text-[19px] font-extrabold">{kcal(m.totals?.calories)}</span>
                        <button type="button" className="rounded-full p-2.5 text-steel hover:bg-brand-soft hover:text-brand" onClick={() => setEditing(JSON.parse(JSON.stringify(m)))} aria-label="Edit meal">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button type="button" className="rounded-full p-2.5 text-steel hover:bg-plate-red/10 hover:text-plate-red" onClick={() => del(m)} aria-label="Delete meal">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          <Pagination page={data.page} pages={data.pages} onPage={setPage} />
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title="Edit meal"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
            <button type="button" className="btn-primary" disabled={busy} onClick={saveEdit}>{busy ? 'Saving…' : 'Save changes'}</button>
          </>
        }
      >
        {editing && (
          <div className="space-y-4">
            {editError && <ErrorNote message={editError} />}
            <select className="field" value={editing.mealType} onChange={(e) => setEditing({ ...editing, mealType: e.target.value })} aria-label="Meal">
              {Object.entries(MEAL_LABEL).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            {editing.items.map((it, i) => (
              <div key={i} className="flex items-center justify-between gap-3">
                <span className="text-[15px]">{it.name}</span>
                <input
                  className="field w-24 text-center"
                  inputMode="decimal"
                  value={it.servings}
                  aria-label={`Servings of ${it.name}`}
                  onChange={(e) => {
                    const items = [...editing.items];
                    items[i] = { ...it, servings: e.target.value };
                    setEditing({ ...editing, items });
                  }}
                />
              </div>
            ))}
            <p className="text-[13px] text-steel">Set servings to 0 to remove a food. Calories are recalculated from the database when you save.</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
