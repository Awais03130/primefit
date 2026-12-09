import { useState } from 'react';
import { Plus } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { pkr } from '../../lib/format.js';
import { DemoLabel, Empty, ErrorNote, Field, Loading, Modal, PageHeader, StatusPill, useToast } from '../../components/ui.jsx';

function PlanForm({ plan, onClose, onDone }) {
  const [form, setForm] = useState({ name: plan?.name || '', durationDays: plan?.durationDays || 30, pricePKR: plan?.pricePKR ?? '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <Modal
      open
      onClose={onClose}
      title={plan ? 'Edit membership plan' : 'New membership plan'}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn-primary"
            disabled={busy || !form.name || form.pricePKR === ''}
            onClick={async () => {
              setBusy(true);
              setErr(null);
              try {
                const body = { name: form.name, durationDays: Number(form.durationDays), pricePKR: Number(form.pricePKR) };
                if (plan) await api.put(`/membership-plans/${plan._id}`, body);
                else await api.post('/membership-plans', body);
                onDone();
              } catch (e) {
                setErr(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {plan ? 'Save plan' : 'Create plan'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {err && <ErrorNote message={err} />}
        <Field label="Name">{(p) => <input {...p} className="field" value={form.name} onChange={set('name')} placeholder="Monthly" />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Duration (days)">{(p) => <input {...p} className="field" inputMode="numeric" value={form.durationDays} onChange={set('durationDays')} />}</Field>
          <Field label="Price (PKR)">{(p) => <input {...p} className="field" inputMode="numeric" value={form.pricePKR} onChange={set('pricePKR')} />}</Field>
        </div>
      </div>
    </Modal>
  );
}

export default function MembershipPlans() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi('/membership-plans?all=true');
  const [editing, setEditing] = useState(null);
  const toggle = async (p) => {
    try {
      if (p.active) await api.delete(`/membership-plans/${p._id}`);
      else await api.put(`/membership-plans/${p._id}`, { active: true });
      toast(p.active ? 'Plan deactivated' : 'Plan activated');
      reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  };
  return (
    <div>
      <PageHeader
        title="Membership plans"
        description="Deactivated plans stay on existing memberships but cannot be assigned again."
        actions={<><DemoLabel show={data?.items?.some((p) => p.isDemo)} /><button type="button" className="btn-primary" onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New plan</button></>}
      />
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorNote message={error} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <Empty title="No plans yet" action={<button type="button" className="btn-primary" onClick={() => setEditing('new')}>Create the first plan</button>} />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {data.items.map((p) => (
            <li key={p._id} className={`panel p-5 ${p.active ? '' : 'opacity-60'}`}>
              <div className="flex items-start justify-between">
                <p className="font-display text-[26px] font-bold leading-none">{p.name}</p>
                <StatusPill status={p.active ? 'active' : 'superseded'}>{p.active ? 'Active' : 'Inactive'}</StatusPill>
              </div>
              <p className="num mt-4 text-[34px] font-bold leading-none">{pkr(p.pricePKR)}</p>
              <p className="mt-1 text-[14px] text-steel">{p.durationDays} days</p>
              <div className="mt-4 flex gap-2">
                <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing(p)}>Edit</button>
                <button type="button" className="btn-ghost btn-sm" onClick={() => toggle(p)}>{p.active ? 'Deactivate' : 'Activate'}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && <PlanForm plan={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); toast('Plan saved'); reload(); }} />}
    </div>
  );
}
