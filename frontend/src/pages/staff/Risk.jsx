import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import { dateTime } from '../../lib/format.js';
import { DemoLabel, Empty, ErrorNote, Loading, PageHeader, RiskBadge, StackTable, Tabs, useToast } from '../../components/ui.jsx';

export default function Risk() {
  const { user } = useAuth();
  const toast = useToast();
  const [level, setLevel] = useState('all');
  const { data, error, loading, reload } = useApi('/risk');
  const [busy, setBusy] = useState(false);
  const items = data?.items || [];
  const shown = level === 'all' ? items : items.filter((r) => r.level === level);
  const count = (l) => items.filter((r) => r.level === l).length;

  return (
    <div>
      <PageHeader
        title="Members at risk"
        description="A rule-based score from 0 to 100, not machine learning. Visits dropping, meals not logged and days off target each add points. Recomputed every night."
        actions={
          <>
            <DemoLabel show={items.some((r) => r.isDemo)} />
            <button
              type="button"
              className="btn-ghost"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await api.post('/risk/recompute', {});
                  toast(`Recomputed ${r.data.recomputed} members`);
                  reload();
                } catch (e) {
                  toast(errorMessage(e), 'error');
                } finally {
                  setBusy(false);
                }
              }}
            >
              <RefreshCw className="h-4 w-4" /> {busy ? 'Recomputing…' : 'Recompute now'}
            </button>
          </>
        }
      />
      <div className="mb-4">
        <Tabs
          value={level}
          onChange={setLevel}
          tabs={[
            { value: 'all', label: 'All', count: items.length },
            { value: 'high', label: 'High', count: count('high') },
            { value: 'medium', label: 'Medium', count: count('medium') },
            { value: 'low', label: 'Low', count: count('low') },
            { value: 'not_scored', label: 'New', count: count('not_scored') },
          ]}
        />
      </div>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorNote message={error} onRetry={reload} />
      ) : shown.length === 0 ? (
        <Empty title="No members in this group" />
      ) : (
        <div className="panel relative overflow-x-auto">
          <StackTable className="min-w-[680px]">
            <thead>
              <tr>
                <th className="w-[120px]">Score</th>
                <th>Member</th>
                {user.role === 'owner' && <th>Coach</th>}
                <th>Why</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r._id}>
                  <td><RiskBadge level={r.level} score={r.score} /></td>
                  <td>
                    <Link to={`/staff/members/${r.userId._id}`} className="inline-block py-1 font-semibold hover:underline">{r.userId.name}</Link>
                    <p className="text-[12.5px] text-steel">{r.userId.memberCode} · {dateTime(r.computedAt)}</p>
                  </td>
                  {user.role === 'owner' && <td className="text-[14px]">{r.userId.coachId?.name || '–'}</td>}
                  <td className="text-[14px]">{r.reasons.join(' ')}</td>
                </tr>
              ))}
            </tbody>
          </StackTable>
        </div>
      )}
    </div>
  );
}
