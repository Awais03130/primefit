import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import { dateTime, kcal, pkr } from '../../lib/format.js';
import { DemoLabel, Empty, ErrorNote, Loading, PageHeader, Panel, RiskBadge, Stat } from '../../components/ui.jsx';

export default function CoachDashboard() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi('/dashboard/coach');
  if (loading && !data) return <Loading label="Loading your members" />;
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  const c = data.counts;
  const pending = c.pendingDiet + c.pendingWorkout;
  return (
    <div>
      <PageHeader
        title={user.role === 'owner' ? 'Coaching overview' : `Hi, Coach ${user.name.split(' ')[0]}`}
        pose="clipboard"
        say={`${pending ? `${pending} plan${pending > 1 ? 's are' : ' is'} waiting for you` : 'No plans are waiting'}, and ${c.highRisk} member${c.highRisk === 1 ? ' is' : 's are'} at high risk${c.pendingOutreach ? `. ${c.pendingOutreach} check-in message${c.pendingOutreach > 1 ? 's need' : ' needs'} your OK.` : '.'}`}
        actions={<DemoLabel show={data.isDemo} />}
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5 [&>*:first-child]:col-span-2 md:[&>*:first-child]:col-span-1">
        <Stat label="Members" value={c.members} sub={user.role === 'owner' ? 'All members' : 'Assigned to you'} />
        <Stat label="High risk" value={c.highRisk} sub={`${c.mediumRisk} medium`} tone={c.highRisk ? 'text-plate-red' : undefined} />
        <Stat label="Plans to approve" value={pending} sub={`${c.pendingDiet} diet · ${c.pendingWorkout} workout`} />
        <Stat label="Messages to approve" value={c.pendingOutreach} sub="Check-in drafts" />
        <Stat label="Checked in today" value={c.checkedInToday} sub="Assigned members" />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Panel title="Members slipping" action={<Link to="/staff/risk" className="-my-1 rounded-full px-2.5 py-1.5 text-[13.5px] font-semibold text-steel hover:bg-brand-soft hover:text-brand">All risk scores</Link>} bodyClass="p-0">
          {data.atRisk.length === 0 ? (
            <p className="px-5 py-6 text-[15px] text-steel">Nobody is at medium or high risk right now.</p>
          ) : (
            <ul className="divide-y divide-chalk-2">
              {data.atRisk.map((r) => (
                <li key={r._id}>
                  <Link to={`/staff/members/${r.userId}`} className="flex items-start gap-3 px-4 py-3 hover:bg-chalk sm:px-5">
                    <RiskBadge level={r.level} score={r.score} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{r.member?.name}</p>
                      <p className="text-[13.5px] text-steel">{r.reasons.join(' ')}</p>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-steel" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-chalk-2 px-5 py-2.5 text-[12.5px] text-steel">Rule-based score from visits, meal logs and plan adherence. Not machine learning.</p>
        </Panel>

        <div className="space-y-5">
          <Panel title="Waiting for your approval" action={<Link to="/staff/approvals" className="-my-1 rounded-full px-2.5 py-1.5 text-[13.5px] font-semibold text-steel hover:bg-brand-soft hover:text-brand">Open</Link>} bodyClass="p-0">
            {pending === 0 ? (
              <p className="px-5 py-6 text-[15px] text-steel">No plans are waiting.</p>
            ) : (
              <ul className="divide-y divide-chalk-2">
                {data.dietDrafts.map((p) => (
                  <li key={p._id}>
                    <Link to={`/staff/approvals/diet/${p._id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-chalk sm:px-5">
                      <div>
                        <p className="font-semibold">{p.userId?.name}</p>
                        <p className="text-[13px] text-steel">Diet · {kcal(p.targets?.calories)} kcal · {pkr(p.weeklyCostPKR)} a week</p>
                      </div>
                      <span className="text-[13px] text-steel">{dateTime(p.createdAt)}</span>
                    </Link>
                  </li>
                ))}
                {data.workoutDrafts.map((p) => (
                  <li key={p._id}>
                    <Link to={`/staff/approvals/workout/${p._id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-chalk sm:px-5">
                      <div>
                        <p className="font-semibold">{p.userId?.name}</p>
                        <p className="text-[13px] text-steel">Workout · {p.template}</p>
                      </div>
                      <span className="text-[13px] text-steel">{dateTime(p.createdAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Check-in messages" action={<Link to="/staff/outreach" className="-my-1 rounded-full px-2.5 py-1.5 text-[13.5px] font-semibold text-steel hover:bg-brand-soft hover:text-brand">Open</Link>} bodyClass="p-0">
            {data.outreachPending.length === 0 ? (
              <p className="px-5 py-6 text-[15px] text-steel">No drafts waiting. n8n creates them when a member becomes high risk.</p>
            ) : (
              <ul className="divide-y divide-chalk-2">
                {data.outreachPending.slice(0, 5).map((m) => (
                  <li key={m._id} className="px-4 py-3 sm:px-5">
                    <p className="font-semibold">{m.memberId?.name}</p>
                    <p className="line-clamp-2 text-[13.5px] text-steel">{m.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
      {c.members === 0 && (
        <div className="mt-5">
          <Empty title="No members assigned yet">The owner assigns members to coaches from the People page.</Empty>
        </div>
      )}
    </div>
  );
}
