import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../../lib/hooks.js';
import { dayLabel, GOAL_LABEL, kg } from '../../lib/format.js';
import { DemoLabel, ErrorNote, Loading, PageHeader, Panel, RiskBadge, StackTable, Stat, Tabs } from '../../components/ui.jsx';
import { CheckinsChart, RiskStack } from '../../components/viz.jsx';

export default function OwnerDashboard() {
  const { data, error, loading, reload } = useApi('/dashboard/owner');
  const [filter, setFilter] = useState('all');
  if (loading && !data) return <Loading label="Loading the gym overview" />;
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  const c = data.cards;
  const rows = data.progress.filter((p) => (filter === 'all' ? true : filter === 'on' ? p.onTrack === true : p.onTrack === false));
  const total30 = data.dailyCheckins.reduce((s, d) => s + d.count, 0);

  return (
    <div>
      <PageHeader title="Gym overview" description="Membership, attendance, risk and progress across the whole gym." actions={<DemoLabel show={data.isDemo} />} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5 [&>*:first-child]:col-span-2 md:[&>*:first-child]:col-span-1">
        <Stat label="Active members" value={c.activeMembers} />
        <Stat label="Expiring in 7 days" value={c.expiringIn7} sub="Renewal reminders go out 3 days before" tone={c.expiringIn7 ? 'text-plate-yellow-dark' : undefined} />
        <Stat label="Check-ins today" value={c.todayCheckins} />
        <Stat label="High risk" value={c.atRisk} tone={c.atRisk ? 'text-plate-red' : undefined} />
        <Stat
          label="30-day retention"
          value={c.retention30 === null ? '–' : `${c.retention30}%`}
          sub={c.retentionDetail.base ? `${c.retentionDetail.retained} of ${c.retentionDetail.base} came back` : 'Needs 60 days of check-ins'}
        />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="Daily check-ins, last 30 days" action={<span className="text-[14px] text-steel"><span className="num text-[19px] font-semibold text-ink">{total30}</span> total</span>}>
          <CheckinsChart data={data.dailyCheckins} />
        </Panel>
        <Panel title="Members by risk level" action={<Link to="/staff/risk" className="-my-1 rounded-full px-2.5 py-1.5 text-[13.5px] font-semibold text-steel hover:bg-brand-soft hover:text-brand">Details</Link>}>
          <RiskStack levels={data.riskLevels} />
          <p className="mt-3 text-[12.5px] text-steel">Based on visits, meal logs and plan targets.</p>
        </Panel>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Panel title="Expiring soon" bodyClass="p-0">
          {data.expiring.length === 0 ? (
            <p className="px-5 py-6 text-[15px] text-steel">No memberships end in the next 7 days.</p>
          ) : (
            <ul className="divide-y divide-chalk-2">
              {data.expiring.map((m) => (
                <li key={m._id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                  <div>
                    <p className="font-semibold">{m.userId?.name}</p>
                    <p className="text-[13px] text-steel">{m.planId?.name} · {m.userId?.memberCode}</p>
                  </div>
                  <span className="text-[14px] font-semibold">{dayLabel(m.endDate)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Member progress" action={<Tabs value={filter} onChange={setFilter} tabs={[{ value: 'all', label: 'All' }, { value: 'on', label: 'On track' }, { value: 'off', label: 'Off track' }]} />} bodyClass="p-0">
          <div className="max-h-[440px] overflow-auto">
            <StackTable className="min-w-[640px]">
              <thead className="sticky top-0 bg-paper">
                <tr>
                  <th>Member</th>
                  <th>Goal</th>
                  <th className="text-right">Start</th>
                  <th className="text-right">Now</th>
                  <th className="text-right">Change</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <Link to={`/staff/members/${p._id}`} className="font-semibold hover:underline">{p.name}</Link>
                      <p className="text-[12.5px] text-steel">{p.coach || 'No coach'}</p>
                    </td>
                    <td className="text-[14px]">{GOAL_LABEL[p.goal] || '–'}</td>
                    <td className="num text-right text-[16px]">{kg(p.startWeight)}</td>
                    <td className="num text-right text-[16px]">{kg(p.currentWeight)}</td>
                    <td className={`num text-right text-[16px] font-semibold ${p.onTrack === true ? 'text-plate-green' : p.onTrack === false ? 'text-plate-red' : ''}`}>
                      {p.change === null ? '–' : `${p.change > 0 ? '+' : ''}${p.change} kg`}
                    </td>
                    <td className="flex items-center gap-2">
                      {p.onTrack === null ? <span className="text-[13px] text-steel">Not enough data</span> : <span className={`text-[13px] font-semibold ${p.onTrack ? 'text-plate-green' : 'text-plate-red'}`}>{p.onTrack ? 'On track' : 'Off track'}</span>}
                      {p.risk && p.risk !== 'low' && <RiskBadge level={p.risk} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </StackTable>
          </div>
          <p className="border-t border-chalk-2 px-5 py-2.5 text-[12.5px] text-steel">On track means the weight change since the first entry moves toward the member’s goal.</p>
        </Panel>
      </div>
    </div>
  );
}
