import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { ErrorNote, Field, Loading, Modal, Notice, PageHeader, Panel, StatusPill, useToast } from '../../components/ui.jsx';

export default function WorkoutEditor() {
  const { id } = useParams();
  const toast = useToast();
  const navigate = useNavigate();
  const { data, error, loading, reload } = useApi(`/workout-plans/${id}`, [id]);
  const exercises = useApi('/exercises');
  const [days, setDays] = useState(null);
  const [note, setNote] = useState('');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!data) return;
    setDays(JSON.parse(JSON.stringify(data.plan.days)));
    setNote(data.plan.coachNote || '');
    setDirty(false);
  }, [data]);

  if ((loading && !data) || !exercises.data) return <Loading label="Loading plan" />;
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!days) return null;
  const { plan } = data;
  const isDraft = plan.status === 'draft';
  const exById = new Map(exercises.data.items.map((e) => [String(e._id), e]));

  const mutate = (fn) => {
    setDays((ds) => {
      const c = JSON.parse(JSON.stringify(ds));
      fn(c);
      return c;
    });
    setDirty(true);
  };

  const save = async () => {
    setBusy('save');
    setErr(null);
    try {
      await api.patch(`/workout-plans/${id}`, { coachNote: note, days: days.map((d) => ({ name: d.name, exercises: d.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: Number(e.sets), repMin: Number(e.repMin), repMax: Number(e.repMax) })) })) });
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
    if (dirty && !(await save())) return;
    setBusy('approve');
    try {
      await api.post(`/workout-plans/${id}/approve`, { coachNote: note });
      toast('Workout plan approved');
      navigate('/staff/approvals');
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <Link to="/staff/approvals" className="-ml-2 mb-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[14px] font-semibold text-steel hover:bg-brand-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Approvals
      </Link>
      <PageHeader title={`Workout plan for ${plan.userId.name}`} description={`${plan.template}. Rule-based template; change exercises, sets or rep ranges before approving.`} actions={<StatusPill status={plan.status} />} />
      {err && <div className="mb-4"><ErrorNote message={err} /></div>}
      {!isDraft && <Notice tone="info" className="mb-4">This plan is {plan.status}. Only drafts can be changed.</Notice>}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {days.map((d, di) => (
            <Panel key={di} title={d.name}>
              <ul className="space-y-3">
                {d.exercises.map((e, ei) => (
                  <li key={ei} className="rounded-[16px] border border-chalk-2 bg-white p-2.5">
                    <div className="flex items-center gap-2">
                      <select
                        className="field min-w-0 py-1.5"
                        disabled={!isDraft}
                        value={e.exerciseId}
                        aria-label="Exercise"
                        onChange={(ev) =>
                          mutate((ds) => {
                            const ex = exById.get(ev.target.value);
                            Object.assign(ds[di].exercises[ei], { exerciseId: ex._id, name: ex.name, type: ex.type, repMin: ex.defaultRepMin, repMax: ex.defaultRepMax });
                          })
                        }
                      >
                        {exercises.data.items.map((x) => (
                          <option key={x._id} value={x._id}>{x.name} ({x.muscleGroup})</option>
                        ))}
                      </select>
                      {isDraft && (
                        <button type="button" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-steel hover:bg-plate-red/10 hover:text-plate-red" aria-label="Remove exercise" onClick={() => mutate((ds) => ds[di].exercises.splice(ei, 1))}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-[12px] font-semibold text-steel sm:max-w-[360px]">
                      <label className="flex flex-col gap-1">
                        Sets
                        <input className="field py-1.5 text-center" inputMode="numeric" disabled={!isDraft} value={e.sets} onChange={(ev) => mutate((ds) => { ds[di].exercises[ei].sets = ev.target.value; })} />
                      </label>
                      <label className="flex flex-col gap-1">
                        Min reps
                        <input className="field py-1.5 text-center" inputMode="numeric" disabled={!isDraft} value={e.repMin} onChange={(ev) => mutate((ds) => { ds[di].exercises[ei].repMin = ev.target.value; })} />
                      </label>
                      <label className="flex flex-col gap-1">
                        Max reps
                        <input className="field py-1.5 text-center" inputMode="numeric" disabled={!isDraft} value={e.repMax} onChange={(ev) => mutate((ds) => { ds[di].exercises[ei].repMax = ev.target.value; })} />
                      </label>
                    </div>
                  </li>
                ))}
              </ul>
              {isDraft && (
                <button
                  type="button"
                  className="btn-ghost btn-sm mt-3"
                  onClick={() => mutate((ds) => { const ex = exercises.data.items[0]; ds[di].exercises.push({ exerciseId: ex._id, name: ex.name, type: ex.type, sets: 3, repMin: ex.defaultRepMin, repMax: ex.defaultRepMax }); })}
                >
                  <Plus className="h-3.5 w-3.5" /> Add exercise
                </button>
              )}
            </Panel>
          ))}
        </div>
        <div className="space-y-4 lg:sticky lg:top-8 lg:self-start">
          <Panel title="Coach note">
            <textarea className="field min-h-[90px]" disabled={!isDraft} value={note} onChange={(e) => { setNote(e.target.value); setDirty(true); }} aria-label="Coach note" />
          </Panel>
          {isDraft && (
            <div className="flex flex-col gap-2">
              {dirty && <button type="button" className="btn-ghost" disabled={!!busy} onClick={save}>{busy === 'save' ? 'Saving…' : 'Save changes'}</button>}
              <button type="button" className="btn-primary py-3" disabled={!!busy} onClick={approve}>{busy === 'approve' ? 'Approving…' : 'Approve plan'}</button>
              <button type="button" className="btn-danger" disabled={!!busy} onClick={() => setRejectOpen(true)}>Reject with reason</button>
            </div>
          )}
        </div>
      </div>
      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject plan"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setRejectOpen(false)}>Cancel</button>
            <button
              type="button"
              className="btn-danger"
              disabled={reason.trim().length < 3}
              onClick={async () => {
                try {
                  await api.post(`/workout-plans/${id}/reject`, { reason });
                  toast('Plan sent back');
                  navigate('/staff/approvals');
                } catch (e) {
                  setErr(errorMessage(e));
                  setRejectOpen(false);
                }
              }}
            >
              Reject plan
            </button>
          </>
        }
      >
        <Field label="Reason" hint="The member sees this reason.">{(p) => <textarea {...p} className="field min-h-[100px]" value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
      </Modal>
    </div>
  );
}
