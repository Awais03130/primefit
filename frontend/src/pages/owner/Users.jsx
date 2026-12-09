import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, UserPlus } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi, useDebounced } from '../../lib/hooks.js';
import { DemoLabel, ErrorNote, Field, Loading, Modal, PageHeader, Pagination, StackTable, Tabs, useToast } from '../../components/ui.jsx';

function CreateUser({ coaches, onClose, onDone }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role: 'coach', coachId: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <Modal
      open
      onClose={onClose}
      title="Add a person"
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn-primary"
            disabled={busy || !form.name || !form.email || form.password.length < 8}
            onClick={async () => {
              setBusy(true);
              setErr(null);
              try {
                await api.post('/users', { ...form, phone: form.phone || undefined, coachId: form.role === 'member' && form.coachId ? form.coachId : undefined });
                onDone();
              } catch (e) {
                setErr(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Adding…' : 'Add person'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {err && <ErrorNote message={err} />}
        <Field label="Role">
          {(p) => (
            <select {...p} className="field" value={form.role} onChange={set('role')}>
              <option value="coach">Coach</option>
              <option value="member">Member</option>
              <option value="owner">Owner</option>
            </select>
          )}
        </Field>
        <Field label="Full name">{(p) => <input {...p} className="field" value={form.name} onChange={set('name')} />}</Field>
        <Field label="Email">{(p) => <input {...p} type="email" className="field" value={form.email} onChange={set('email')} />}</Field>
        <Field label="Phone">{(p) => <input {...p} type="tel" className="field" value={form.phone} onChange={set('phone')} />}</Field>
        <Field label="Temporary password" hint="At least 8 characters. Ask them to change it with Forgot password.">{(p) => <input {...p} className="field" value={form.password} onChange={set('password')} />}</Field>
        {form.role === 'member' && (
          <Field label="Coach">
            {(p) => (
              <select {...p} className="field" value={form.coachId} onChange={set('coachId')}>
                <option value="">Assign later</option>
                {coaches.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            )}
          </Field>
        )}
      </div>
    </Modal>
  );
}

export default function Users() {
  const toast = useToast();
  const [role, setRole] = useState('member');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q, 300);
  const { data, error, loading, reload } = useApi(`/users?role=${role}&page=${page}&limit=25${dq ? `&q=${encodeURIComponent(dq)}` : ''}`, [role, page, dq]);
  const coaches = useApi('/coaches');
  const [creating, setCreating] = useState(false);

  const assign = async (memberId, coachId) => {
    try {
      await api.patch(`/members/${memberId}/coach`, { coachId: coachId || null });
      toast('Coach updated');
      reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="People"
        description="Create coach and owner accounts, and assign each member to a coach."
        actions={
          <>
            <DemoLabel show={data?.items?.some((u) => u.isDemo)} />
            <button type="button" className="btn-primary" onClick={() => setCreating(true)}><UserPlus className="h-4 w-4" /> Add person</button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={role} onChange={(v) => { setRole(v); setPage(1); }} tabs={[{ value: 'member', label: 'Members' }, { value: 'coach', label: 'Coaches' }, { value: 'owner', label: 'Owners' }]} />
        <div className="relative min-w-[240px] flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-steel" aria-hidden="true" />
          <input className="field pl-9" placeholder="Search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search people" />
        </div>
      </div>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorNote message={error} onRetry={reload} />
      ) : (
        <div className="panel relative overflow-x-auto">
          <StackTable className="min-w-[640px]">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email and phone</th>
                {role === 'member' && <th>Coach</th>}
              </tr>
            </thead>
            <tbody>
              {data.items.map((u) => (
                <tr key={u._id}>
                  <td>
                    {role === 'member' ? <Link to={`/staff/members/${u._id}`} className="font-semibold hover:underline">{u.name}</Link> : <span className="font-semibold">{u.name}</span>}
                    {u.memberCode && <p className="text-[12.5px] text-steel">{u.memberCode}</p>}
                  </td>
                  <td className="text-[14px]">
                    {u.email}
                    <p className="text-[12.5px] text-steel">{u.phone || 'No phone'}</p>
                  </td>
                  {role === 'member' && (
                    <td>
                      <select className="field max-w-[220px] py-1.5" value={u.coach?._id || ''} onChange={(e) => assign(u._id, e.target.value)} aria-label={`Coach for ${u.name}`}>
                        <option value="">Unassigned</option>
                        {(coaches.data?.items || []).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                      </select>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </StackTable>
        </div>
      )}
      {data && <Pagination page={data.page} pages={data.pages} onPage={setPage} />}
      {creating && <CreateUser coaches={coaches.data?.items || []} onClose={() => setCreating(false)} onDone={() => { setCreating(false); toast('Account created'); reload(); }} />}
    </div>
  );
}
