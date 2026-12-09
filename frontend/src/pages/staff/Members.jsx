import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useApi, useDebounced } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import { dayLabel } from '../../lib/format.js';
import { DemoLabel, Empty, ErrorNote, Loading, PageHeader, Pagination, RiskBadge, StackTable, StatusPill } from '../../components/ui.jsx';

export default function Members() {
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q, 300);
  const { data, error, loading, reload } = useApi(`/members?page=${page}&limit=25${dq ? `&q=${encodeURIComponent(dq)}` : ''}`, [page, dq]);
  return (
    <div>
      <PageHeader
        title="Members"
        description={user.role === 'owner' ? 'Every member in the gym.' : 'Members assigned to you.'}
        actions={<DemoLabel show={data?.items?.some((m) => m.isDemo)} />}
      />
      <div className="relative mb-4 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-steel" aria-hidden="true" />
        <input className="field pl-9" placeholder="Search name, phone or member ID" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search members" />
      </div>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorNote message={error} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <Empty title={dq ? `No member matches “${dq}”` : 'No members yet'} />
      ) : (
        <div className="panel relative overflow-x-auto">
          <StackTable className="min-w-[720px]">
            <thead>
              <tr>
                <th>Member</th>
                {user.role === 'owner' && <th>Coach</th>}
                <th>Membership</th>
                <th>Risk</th>
                <th>Today</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((m) => (
                <tr key={m._id} className="hover:bg-chalk/60">
                  <td>
                    <Link to={`/staff/members/${m._id}`} className="inline-block py-1 font-semibold hover:underline">{m.name}</Link>
                    <p className="text-[13px] text-steel">{m.memberCode} · {m.phone || m.email}</p>
                  </td>
                  {user.role === 'owner' && <td className="text-[14px]">{m.coach?.name || <span className="text-steel">Unassigned</span>}</td>}
                  <td>
                    {m.membership ? (
                      <span className="flex items-center gap-2">
                        <StatusPill status={m.membership.status} />
                        <span className="text-[13px] text-steel">to {dayLabel(m.membership.endDate, { day: 'numeric', month: 'short' })}</span>
                      </span>
                    ) : (
                      <span className="text-[13px] text-steel">None</span>
                    )}
                  </td>
                  <td>{m.risk ? <RiskBadge level={m.risk.level} score={m.risk.score} /> : <span className="text-[13px] text-steel">–</span>}</td>
                  <td className="text-[14px]">{m.checkedInToday ? <span className="font-semibold text-plate-green">Checked in</span> : <span className="text-steel">Not yet</span>}</td>
                </tr>
              ))}
            </tbody>
          </StackTable>
        </div>
      )}
      {data && <Pagination page={data.page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}
