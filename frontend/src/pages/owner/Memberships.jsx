import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi, useDebounced } from '../../lib/hooks.js';
import { dayLabel, pkr, todayKarachi } from '../../lib/format.js';
import { DemoLabel, Empty, ErrorNote, Field, Loading, Modal, PageHeader, Pagination, StackTable, StatusPill, Tabs, useToast } from '../../components/ui.jsx';

function AssignModal({ onClose, onDone }) {
  const plans = useApi('/membership-plans');
  const [q, setQ] = useState('');
  const dq = useDebounced(q, 250);
  const [matches, setMatches] = useState([]);
  const [member, setMember] = useState(null);
  const [planId, setPlanId] = useState('');
  const [startDate, setStart] = useState(todayKarachi());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (dq.trim().length < 2) return setMatches([]);
    api.get('/members', { params: { q: dq, limit: 6, scope: 'desk' } }).then((r) => setMatches(r.data.items)).catch(() => setMatches([]));
    return undefined;
  }, [dq]);

  const plan = plans.data?.items?.find((p) => p._id === planId);
  const end = plan ? (() => { const d = new Date(`${startDate}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + plan.durationDays - 1); return d.toISOString().slice(0, 10); })() : null;

  return (
    <Modal
      open
      onClose={onClose}
      title="Assign a membership"
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn-primary"
            disabled={busy || !member || !planId || !startDate}
            onClick={async () => {
              setBusy(true);
              setErr(null);
              try {
                await api.post('/memberships', { userId: member._id, planId, startDate });
                onDone();
              } catch (e) {
                setErr(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            Assign membership
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {err && <ErrorNote message={err} />}
        {member ? (
          <div className="flex items-center justify-between rounded-[16px] bg-chalk px-3 py-2.5">
            <span><span className="font-semibold">{member.name}</span> <span className="text-[13px] text-steel">{member.memberCode}</span></span>
            <button type="button" className="rounded-full px-2.5 py-1.5 text-[13px] font-semibold text-brand hover:bg-brand-soft" onClick={() => setMember(null)}>Change</button>
          </div>
        ) : (
          <Field label="Member">
            {(p) => (
              <div>
                <input {...p} className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone or ID" />
                {matches.length > 0 && (
                  <ul className="mt-1 divide-y divide-chalk-2 rounded-[16px] border border-rule bg-white">
                    {matches.map((m) => (
                      <li key={m._id}>
                        <button type="button" className="w-full px-3 py-2 text-left hover:bg-chalk" onClick={() => setMember(m)}>
                          {m.name} <span className="text-[13px] text-steel">{m.memberCode}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </Field>
        )}
        <Field label="Plan">
          {(p) => (
            <select {...p} className="field" value={planId} onChange={(e) => setPlanId(e.target.value)}>
              <option value="">Choose a plan</option>
              {(plans.data?.items || []).map((pl) => <option key={pl._id} value={pl._id}>{pl.name} · {pl.durationDays} days · {pkr(pl.pricePKR)}</option>)}
            </select>
          )}
        </Field>
        <Field label="Start date" hint={end ? `Ends on ${dayLabel(end, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}` : null}>
          {(p) => <input {...p} type="date" className="field" value={startDate} onChange={(e) => setStart(e.target.value)} />}
        </Field>
      </div>
    </Modal>
  );
}

export default function Memberships() {
  const toast = useToast();
  const [tab, setTab] = useState('active');
  const [page, setPage] = useState(1);
  const query = tab === 'expiring' ? 'expiringInDays=7' : `status=${tab}`;
  const { data, error, loading, reload } = useApi(`/memberships?${query}&page=${page}&limit=30`, [tab, page]);
  const [assigning, setAssigning] = useState(false);

  const act = async (m, action) => {
    try {
      await api.patch(`/memberships/${m._id}`, { action });
      toast(action === 'freeze' ? 'Membership frozen' : 'Membership unfrozen');
      reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Memberships"
        description="Status updates automatically every night: past the end date becomes expired. Frozen memberships cannot check in."
        actions={<><DemoLabel show={data?.items?.some((m) => m.isDemo)} /><button type="button" className="btn-primary" onClick={() => setAssigning(true)}><Plus className="h-4 w-4" /> Assign membership</button></>}
      />
      <div className="mb-4">
        <Tabs value={tab} onChange={(v) => { setTab(v); setPage(1); }} tabs={[{ value: 'active', label: 'Active' }, { value: 'expiring', label: 'Ending in 7 days' }, { value: 'frozen', label: 'Frozen' }, { value: 'expired', label: 'Expired' }]} />
      </div>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorNote message={error} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <Empty title="No memberships here" />
      ) : (
        <div className="panel relative overflow-x-auto">
          <StackTable className="min-w-[680px]">
            <thead>
              <tr>
                <th>Member</th>
                <th>Plan</th>
                <th>Dates</th>
                <th>Status</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((m) => (
                <tr key={m._id}>
                  <td>
                    <Link to={`/staff/members/${m.userId?._id}`} className="font-semibold hover:underline">{m.userId?.name}</Link>
                    <p className="text-[12.5px] text-steel">{m.userId?.memberCode}</p>
                  </td>
                  <td className="text-[14px]">{m.planId?.name}<p className="text-[12.5px] text-steel">{pkr(m.planId?.pricePKR)}</p></td>
                  <td className="text-[14px]">{dayLabel(m.startDate, { day: 'numeric', month: 'short' })} to {dayLabel(m.endDate, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td><StatusPill status={m.status} /></td>
                  <td className="text-right">
                    {m.status === 'frozen' ? (
                      <button type="button" className="btn-ghost btn-sm" onClick={() => act(m, 'unfreeze')}>Unfreeze</button>
                    ) : m.status === 'active' ? (
                      <button type="button" className="btn-ghost btn-sm" onClick={() => act(m, 'freeze')}>Freeze</button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </StackTable>
        </div>
      )}
      {data && <Pagination page={data.page} pages={data.pages} onPage={setPage} />}
      {assigning && <AssignModal onClose={() => setAssigning(false)} onDone={() => { setAssigning(false); toast('Membership assigned'); reload(); }} />}
    </div>
  );
}
