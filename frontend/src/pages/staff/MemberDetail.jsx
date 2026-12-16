import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FileText, RefreshCw } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { ACTIVITY_LABEL, dateTime, dayLabel, GOAL_LABEL, kcal, kg, lastDays } from './helpers.js';
import { Avatar, DemoLabel, ErrorNote, Field, Loading, Modal, PageHeader, Panel, RiskBadge, StatusPill, useToast } from '../../components/ui.jsx';
import { AttendanceStrip, WeightChart } from '../../components/viz.jsx';

function TargetOverride({ target, onClose, onSaved }) {
  const [weightKg, setWeight] = useState(target.weightKg);
  const [reps, setReps] = useState(target.reps);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  return (
    <Modal
      open
      onClose={onClose}
      title={`Override ${target.exerciseId?.name}`}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn-primary"
            disabled={busy || note.trim().length < 2}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await api.patch(`/targets/${target._id}`, { weightKg: Number(weightKg), reps: Number(reps), note });
                onSaved();
              } catch (e) {
                setError(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            Save override
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <ErrorNote message={error} />}
        <p className="text-[14px] text-steel">The rule suggested {target.weightKg} kg × {target.reps}. The member will see your target marked as set by the coach.</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Weight (kg)">{(p) => <input {...p} className="field" inputMode="decimal" value={weightKg} onChange={(e) => setWeight(e.target.value)} />}</Field>
          <Field label="Reps">{(p) => <input {...p} className="field" inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value)} />}</Field>
        </div>
        <Field label="Note for the member" hint="Required. Explain why.">{(p) => <textarea {...p} className="field min-h-[80px]" value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
      </div>
    </Modal>
  );
}

export default function MemberDetail() {
  const { id } = useParams();
  const toast = useToast();
  const navigate = useNavigate();
  const detail = useApi(`/members/${id}`, [id]);
  const meals = useApi(`/members/${id}/meals?days=14`, [id]);
  const targets = useApi(`/targets?userId=${id}`, [id]);
  const logs = useApi(`/workout-logs?userId=${id}&limit=6`, [id]);
  const uploads = useApi(`/uploads?userId=${id}`, [id]);
  const [override, setOverride] = useState(null);
  const [busy, setBusy] = useState(null);

  if (detail.loading && !detail.data) return <Loading label="Loading member" />;
  if (detail.error) return <ErrorNote message={detail.error} onRetry={detail.reload} />;
  const d = detail.data;
  const p = d.profile || {};
  const ws = d.weights || [];
  const change = ws.length > 1 ? Math.round((ws[ws.length - 1].weightKg - ws[0].weightKg) * 10) / 10 : null;
  const present = new Set(d.attendance30);
  const latestDiet = d.dietPlans.find((x) => x.status === 'approved');

  const generate = async (kind) => {
    setBusy(kind);
    try {
      const r = await api.post(kind === 'diet' ? '/diet-plans/generate' : '/workout-plans/generate', { userId: id });
      toast(`Draft ${kind} plan created`);
      navigate(`/staff/approvals/${kind}/${r.data.plan._id}`);
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(null);
    }
  };
  const recompute = async () => {
    setBusy('risk');
    try {
      await api.post('/risk/recompute', { userId: id });
      detail.reload();
      toast('Risk score updated');
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <PageHeader
        title={d.user.name}
        actions={
          <>
            <DemoLabel show={d.user.isDemo} />
            <button type="button" className="btn-ghost" disabled={busy === 'diet'} onClick={() => generate('diet')}>New diet draft</button>
            <button type="button" className="btn-ghost" disabled={busy === 'workout'} onClick={() => generate('workout')}>New workout draft</button>
          </>
        }
      >
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] text-steel">
          <Avatar name={d.user.name} url={p.photoUrl} size="h-9 w-9" />
          <span>{d.user.memberCode}</span>
          <span>{d.user.phone || d.user.email}</span>
          <span>Coach: {d.user.coach?.name || 'unassigned'}</span>
          {d.membership && (
            <span className="flex items-center gap-2">
              <StatusPill status={d.membership.status} /> {d.membership.planId?.name} to {dayLabel(d.membership.endDate)}
            </span>
          )}
        </div>
      </PageHeader>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Panel title="Risk" action={<button type="button" className="btn-ghost btn-sm" disabled={busy === 'risk'} onClick={recompute}><RefreshCw className="h-3.5 w-3.5" /> Update</button>}>
          {d.risk ? (
            <>
              <RiskBadge level={d.risk.level} score={d.risk.score} />
              <ul className="mt-3 list-disc space-y-1 pl-5 text-[14px]">
                {d.risk.reasons.map((r) => <li key={r}>{r}</li>)}
              </ul>
              <p className="mt-3 text-[12.5px] text-steel">Based on visits, meal logs and plan targets. Updated {dateTime(d.risk.computedAt)}.</p>
            </>
          ) : (
            <p className="text-steel">Not scored yet.</p>
          )}
        </Panel>
        <Panel title="Profile">
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[14px]">
            <dt className="text-steel">Goal</dt><dd>{GOAL_LABEL[p.goal] || '–'}</dd>
            <dt className="text-steel">Activity</dt><dd>{ACTIVITY_LABEL[p.activity] || '–'}</dd>
            <dt className="text-steel">Height</dt><dd>{p.heightCm ? `${p.heightCm} cm` : '–'}</dd>
            <dt className="text-steel">Budget</dt><dd>{p.weeklyBudgetPKR ? `PKR ${p.weeklyBudgetPKR.toLocaleString('en-PK')} / week` : '–'}</dd>
            <dt className="text-steel">Meals</dt><dd>{p.mealsPerDay || '–'} a day</dd>
            <dt className="text-steel">Avoids</dt><dd>{[...(p.restrictions || []), ...(p.customRestrictions || [])].join(', ') || 'Nothing'}</dd>
          </dl>
        </Panel>
        <Panel title="Attendance, last 30 days">
          <p className="num text-[34px] font-bold leading-none">{d.attendance30.length}<span className="ml-1 font-sans text-[14px] font-medium text-steel">visits</span></p>
          <div className="mt-3">
            <AttendanceStrip days={lastDays(30).map((x) => ({ date: x, present: present.has(x) }))} />
          </div>
        </Panel>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title="Weight">
          {ws.length ? (
            <>
              <p className="mb-2 text-[14px] text-steel">
                <span className="num text-[24px] font-semibold text-ink">{kg(ws[ws.length - 1].weightKg)}</span>
                {change !== null && ` · ${change > 0 ? '+' : ''}${change} kg since ${dayLabel(ws[0].date, { day: 'numeric', month: 'short' })}`}
              </p>
              <WeightChart points={ws} height={200} />
            </>
          ) : (
            <p className="text-steel">No weight logged.</p>
          )}
        </Panel>
        <Panel title="Meals, last 14 days">
          {meals.data?.days?.length ? (
            <ul className="divide-y divide-chalk-2">
              {meals.data.days.map((x) => {
                const t = latestDiet?.targets?.calories;
                const on = t ? Math.abs(x.calories - t) <= t * 0.15 : null;
                return (
                  <li key={x.date} className="flex items-center justify-between py-2 text-[14px]">
                    <span className="text-steel">{dayLabel(x.date)}</span>
                    <span>{x.meals} meals · {x.protein} g protein</span>
                    <span className={`num w-24 text-right text-[18px] font-semibold ${on === false ? 'text-plate-red' : ''}`}>{kcal(x.calories)}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-steel">No meals logged in the last 14 days.</p>
          )}
          {latestDiet && <p className="mt-2 text-[12.5px] text-steel">Red means more than 15 percent away from the {kcal(latestDiet.targets.calories)} kcal target.</p>}
        </Panel>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title="Next workout targets">
          {targets.data?.items?.length ? (
            <ul className="divide-y divide-chalk-2">
              {targets.data.items.map((t) => (
                <li key={t._id} className="flex items-center justify-between gap-2 py-2">
                  <span className="min-w-0 text-[14px] leading-snug">
                    {t.exerciseId?.name}
                    {t.flag === 'stalled' && <span className="ml-2 rounded-full bg-plate-red/10 px-2 py-0.5 text-[11px] font-semibold text-plate-red">Stalled</span>}
                    {t.source === 'coach' && <span className="ml-2 rounded-full bg-plate-blue/10 px-2 py-0.5 text-[11px] font-semibold text-plate-blue">Override by {t.overriddenBy?.name || 'coach'}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="num text-[17px] font-semibold">{t.weightKg} kg × {t.reps}</span>
                    <button type="button" className="btn-ghost btn-sm" onClick={() => setOverride(t)}>Override</button>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-steel">No sessions logged yet.</p>
          )}
        </Panel>
        <Panel title="Recent sessions">
          {logs.data?.items?.length ? (
            <ul className="space-y-3">
              {logs.data.items.map((l) => (
                <li key={l._id}>
                  <p className="text-[14px] font-semibold">{dayLabel(l.date)} · {l.dayName}</p>
                  <p className="text-[13.5px] text-steel">{l.entries.map((e) => `${e.name} ${e.sets.map((s) => `${s.weightKg}×${s.reps}`).join(' ')}`).join(' · ')}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-steel">No sessions logged.</p>
          )}
        </Panel>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title="Plans">
          <ul className="divide-y divide-chalk-2">
            {[...d.dietPlans.map((x) => ({ ...x, kind: 'diet' })), ...d.workoutPlans.map((x) => ({ ...x, kind: 'workout' }))].map((x) => (
              <li key={x._id} className="flex items-center justify-between gap-2 py-2.5 text-[14px]">
                <span>
                  <span className="font-semibold capitalize">{x.kind}</span> v{x.version} · {x.kind === 'diet' ? `${kcal(x.targets?.calories)} kcal` : x.template}
                </span>
                <span className="flex items-center gap-2">
                  <StatusPill status={x.status} />
                  {x.status === 'draft' && <Link className="btn-dark btn-sm" to={`/staff/approvals/${x.kind}/${x._id}`}>Review</Link>}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Photos and files">
          {uploads.data?.items?.length ? (
            <ul className="grid grid-cols-3 gap-2">
              {uploads.data.items.map((u) => (
                <li key={u._id}>
                  <a href={u.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-[16px] bg-chalk">
                    {u.resourceType === 'raw' ? (
                      <span className="flex aspect-square flex-col items-center justify-center gap-1 p-2 text-center text-[12px] text-steel"><FileText className="h-6 w-6" />{u.originalName}</span>
                    ) : (
                      <img src={u.url} alt={`${u.kind} upload`} className="aspect-square w-full object-cover" loading="lazy" />
                    )}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-steel">No uploads.</p>
          )}
        </Panel>
      </div>
      {override && <TargetOverride target={override} onClose={() => setOverride(null)} onSaved={() => { setOverride(null); targets.reload(); toast('Target overridden'); }} />}
    </div>
  );
}
