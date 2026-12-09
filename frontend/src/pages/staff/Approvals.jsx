import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../../lib/hooks.js';
import { dateTime, kcal, pkr } from '../../lib/format.js';
import { Empty, ErrorNote, Loading, PageHeader, Tabs } from '../../components/ui.jsx';

export default function Approvals() {
  const [tab, setTab] = useState('diet');
  const diet = useApi('/diet-plans?status=draft');
  const workout = useApi('/workout-plans?status=draft');
  const current = tab === 'diet' ? diet : workout;
  return (
    <div>
      <PageHeader title="Approvals" description="Members only see a plan after you approve it. Review the draft, edit anything, then approve or send it back with a reason." />
      <div className="mb-4">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'diet', label: 'Diet plans', count: diet.data?.items?.length },
            { value: 'workout', label: 'Workout plans', count: workout.data?.items?.length },
          ]}
        />
      </div>
      {current.loading && !current.data ? (
        <Loading />
      ) : current.error ? (
        <ErrorNote message={current.error} onRetry={current.reload} />
      ) : current.data.items.length === 0 ? (
        <Empty title="Nothing waiting">New drafts appear here when a member requests a plan or you create one from a member’s page.</Empty>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {current.data.items.map((p) => (
            <li key={p._id} className="panel flex flex-col p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-[22px] font-semibold leading-tight">{p.userId?.name}</p>
                  <p className="text-[13px] text-steel">{p.userId?.memberCode} · requested {dateTime(p.createdAt)}</p>
                </div>
                <span className="rounded-full bg-plate-yellow/20 px-2.5 py-0.5 text-[12px] font-semibold text-plate-yellow-dark">v{p.version}</span>
              </div>
              {tab === 'diet' ? (
                <p className="mt-3 text-[15px]">
                  <span className="num text-[22px] font-semibold">{kcal(p.targets?.calories)}</span> kcal · {p.targets?.protein} g protein · {pkr(p.weeklyCostPKR)} a week
                </p>
              ) : (
                <p className="mt-3 text-[15px]">{p.template} · {p.days?.length} days</p>
              )}
              {p.warnings?.length > 0 && <p className="mt-2 text-[13px] text-plate-yellow-dark">{p.warnings[0]}</p>}
              <Link to={`/staff/approvals/${tab}/${p._id}`} className="btn-dark mt-4 self-start">
                Review plan
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
