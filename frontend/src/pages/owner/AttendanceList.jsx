import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../../lib/hooks.js';
import { dateTime, dayLabel, todayKarachi } from '../../lib/format.js';
import { DemoLabel, Empty, ErrorNote, Field, Loading, PageHeader, Pagination, StackTable } from '../../components/ui.jsx';

export default function AttendanceList() {
  const [date, setDate] = useState(todayKarachi());
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi(`/attendance?date=${date}&page=${page}&limit=50`, [date, page]);
  return (
    <div>
      <PageHeader title="Attendance" description="Check-ins for one day, newest first." actions={<DemoLabel show={data?.items?.some((a) => a.isDemo)} />} />
      <div className="mb-4 max-w-[220px]">
        <Field label="Day">{(p) => <input {...p} type="date" className="field" max={todayKarachi()} value={date} onChange={(e) => { setDate(e.target.value); setPage(1); }} />}</Field>
      </div>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorNote message={error} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <Empty title={`No check-ins on ${dayLabel(date)}`} />
      ) : (
        <>
          <p className="mb-2 text-[14px] text-steel"><span className="num text-[20px] font-semibold text-ink">{data.total}</span> check-ins on {dayLabel(date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <div className="panel relative overflow-x-auto">
            <StackTable className="min-w-[560px]">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Time</th>
                  <th>Method</th>
                  <th>Checked in by</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((a) => (
                  <tr key={a._id}>
                    <td>
                      <Link to={`/staff/members/${a.userId?._id}`} className="font-semibold hover:underline">{a.userId?.name}</Link>
                      <p className="text-[12.5px] text-steel">{a.userId?.memberCode}</p>
                    </td>
                    <td className="text-[14px]">{dateTime(a.checkedInAt)}</td>
                    <td className="text-[14px]">{a.method === 'qr' ? 'QR code' : 'Manual'}</td>
                    <td className="text-[14px]">{a.checkedInBy?.name || '–'}</td>
                  </tr>
                ))}
              </tbody>
            </StackTable>
          </div>
        </>
      )}
      {data && <Pagination page={data.page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}
