import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { kcal, MEAL_LABEL, pkr, servingsText, dateTime } from '../../lib/format.js';
import { DemoLabel, Disclaimer, Empty, ErrorNote, Loading, Notice, PageHeader, Panel, StatusPill, useToast } from '../../components/ui.jsx';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function PlanWeek({ plan, editable = false, renderItemActions }) {
  const todayIdx = (new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Karachi' })).getDay() + 6) % 7;
  const [day, setDay] = useState(Math.min(todayIdx, plan.days.length - 1));
  const d = plan.days[day];
  const offTarget = (t) => Math.abs(t.calories - plan.targets.calories) > plan.targets.calories * 0.05 || t.protein < plan.targets.protein * 0.9;
  return (
    <div>
      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Plan day">
        {plan.days.map((x, i) => (
          <button
            key={x.day}
            type="button"
            role="tab"
            aria-selected={i === day}
            onClick={() => setDay(i)}
            className={`min-w-[62px] rounded-[16px] border px-3 py-2 text-center transition-colors ${i === day ? 'border-brand bg-brand text-white' : 'border-rule bg-white text-ink hover:border-brand-bright'}`}
          >
            <span className="block text-[13px] font-semibold">{DAY_NAMES[i]}</span>
            <span className={`num block text-[17px] ${i === day ? 'text-pop' : offTarget(x.totals) ? 'text-plate-red' : ''}`}>{kcal(x.totals.calories)}</span>
          </button>
        ))}
      </div>
      <div className="space-y-3">
        {d.meals.map((m, mi) => (
          <div key={mi} className="rounded-[18px] border border-chalk-2 bg-white">
            <div className="flex items-center justify-between border-b border-chalk-2 px-4 py-2.5">
              <h3 className="text-[19px] font-semibold">{MEAL_LABEL[m.mealType] || m.mealType}</h3>
              <span className="text-[13px] text-steel">
                <span className="num text-[17px] font-semibold text-ink">{kcal(m.items.reduce((s, i) => s + i.calories, 0))}</span> kcal
                {m.targetCalories ? ` of ${kcal(m.targetCalories)}` : ''}
              </span>
            </div>
            <ul className="divide-y divide-chalk-2">
              {m.items.map((it, ii) => (
                <li key={ii} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
                  <span className="min-w-[160px] flex-1 text-[15px]">
                    <span className="num mr-1.5 text-[17px] font-semibold">{servingsText(it.servings)} ×</span>
                    {it.name}
                    {it.verified === false && editable && <span className="ml-2 rounded-full bg-plate-yellow/20 px-2 py-0.5 text-[11px] font-semibold text-plate-yellow-dark">Unverified</span>}
                  </span>
                  <span className="text-[13px] text-steel">{Math.round(it.protein)} g protein · {pkr(it.pricePKR)}</span>
                  <span className="num w-[70px] text-right text-[17px] font-semibold">{kcal(it.calories)}</span>
                  {renderItemActions && renderItemActions(day, mi, ii, it)}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {[
          ['Calories', `${kcal(d.totals.calories)}`, `target ${kcal(plan.targets.calories)}`],
          ['Protein', `${Math.round(d.totals.protein)} g`, `target ${plan.targets.protein} g`],
          ['Carbs', `${Math.round(d.totals.carbs)} g`, `target ${plan.targets.carbs} g`],
          ['Fat', `${Math.round(d.totals.fat)} g`, `target ${plan.targets.fat} g`],
          ['Day cost', pkr(d.totals.pricePKR), ''],
        ].map(([l, v, s]) => (
          <div key={l} className="rounded-[16px] bg-chalk px-3 py-2">
            <p className="text-[12px] font-semibold text-steel">{l}</p>
            <p className="num text-[20px] font-semibold">{v}</p>
            {s && <p className="text-[12px] text-steel">{s}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DietPlan() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi('/diet-plans/me');
  const [busy, setBusy] = useState(false);
  const [genError, setGenError] = useState(null);

  const request = async () => {
    setBusy(true);
    setGenError(null);
    try {
      const r = await api.post('/diet-plans/generate', {});
      toast(r.data.message);
      reload();
    } catch (e) {
      const d = e.response?.data;
      setGenError(d?.lowestFeasibleCostPKR ? `${d.error} Raise your weekly budget in your profile, or ask your coach.` : errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) return <Loading label="Loading your plan" />;
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  const { plan, pending, disclaimer } = data;

  return (
    <div>
      <PageHeader
        title="Diet plan"
        pose="meal"
        say="Your week of meals, built from the food database to hit your calories and protein inside your budget. Your coach approves every plan."
        actions={
          <>
            <DemoLabel show={plan?.isDemo} />
            <button type="button" className="btn-ghost" disabled={busy || pending?.status === 'draft'} onClick={request}>
              <RefreshCw className="h-4 w-4" /> {busy ? 'Building…' : plan ? 'Request a new plan' : 'Request a plan'}
            </button>
          </>
        }
      />
      {genError && <div className="mb-4"><ErrorNote message={genError} /></div>}
      {pending?.status === 'draft' && (
        <Notice tone="warn" className="mb-4">
          A new plan is waiting for your coach’s approval (requested {dateTime(pending.createdAt)}).{plan ? ' Your current plan stays active until then.' : ''}
        </Notice>
      )}
      {pending?.status === 'rejected' && !plan && (
        <Notice tone="warn" className="mb-4">
          Your coach did not approve the last plan: “{pending.rejectionReason}”. Update your <Link to="/app/profile" className="font-semibold underline underline-offset-4">profile</Link> if needed and request again.
        </Notice>
      )}

      {plan ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <Panel title="This week">
            <PlanWeek plan={plan} />
          </Panel>
          <div className="space-y-4">
            <div className="rounded-[var(--radius-panel)] surface-brand p-5 text-white">
              <p className="text-[13px] text-white/80">Daily target</p>
              <p className="num text-[48px] font-bold leading-none text-pop">{kcal(plan.targets.calories)}</p>
              <p className="text-[13px] text-white/80">kcal · {plan.targets.protein} g protein</p>
              <div className="mt-4 border-t border-white/10 pt-3">
                <p className="text-[13px] text-white/80">Weekly food cost</p>
                <p className="num text-[28px] font-semibold">{pkr(plan.weeklyCostPKR)}</p>
                {plan.budgetPKR && <p className="text-[13px] text-white/80">Budget {pkr(plan.budgetPKR)}</p>}
              </div>
            </div>
            {plan.coachNote && (
              <Panel title="Coach note">
                <p className="text-[15px]">{plan.coachNote}</p>
              </Panel>
            )}
            <p className="flex items-center gap-2 text-[13px] text-steel">
              <StatusPill status="approved" /> Approved {dateTime(plan.approvedAt)} · version {plan.version}
            </p>
            <Disclaimer text={disclaimer} />
          </div>
        </div>
      ) : pending?.status === 'draft' ? (
        <Empty title="Your coach is checking your plan">
          It was built from the food database to fit your calories, protein and budget. You will see it here, and get an email, as soon as your coach approves it.
        </Empty>
      ) : (
        !pending && (
          <Empty title="No diet plan yet" action={<button type="button" className="btn-primary" disabled={busy} onClick={request}>{busy ? 'Building…' : 'Request a plan'}</button>}>
            MyPrimeFit builds a 7-day plan from your profile and sends it to your coach for approval. You will see it here once it is approved.
          </Empty>
        )
      )}
    </div>
  );
}
