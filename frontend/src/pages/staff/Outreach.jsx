import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { dateTime } from '../../lib/format.js';
import { DemoLabel, Empty, ErrorNote, Loading, PageHeader, StatusPill, Tabs, useToast } from '../../components/ui.jsx';

const STATUS_TEXT = { pending: 'To approve', approved: 'Waiting to send', sending: 'Sending', sent: 'Sent', failed: 'Not sent', rejected: 'Rejected' };

function MessageCard({ m, onDone }) {
  const toast = useToast();
  const [text, setText] = useState(m.text);
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);
  const editable = m.status === 'pending';

  const act = async (kind) => {
    setBusy(kind);
    setErr(null);
    try {
      if (kind === 'approve') {
        if (text !== m.text) await api.patch(`/outreach/${m._id}`, { text });
        const r = await api.post(`/outreach/${m._id}/approve`);
        if (r.data.message.status === 'failed') toast(`Approved, but it cannot be sent: ${r.data.message.error}`, 'error');
        else toast(`Approved. ${m.memberId?.name} gets it by email within a minute.`);
      } else if (kind === 'retry') {
        const r = await api.post(`/outreach/${m._id}/approve`);
        toast(r.data.message.status === 'failed' ? `It still cannot be sent: ${r.data.message.error}` : 'Queued again. It goes out within a minute.', r.data.message.status === 'failed' ? 'error' : 'ok');
      } else {
        await api.post(`/outreach/${m._id}/reject`, {});
        toast('Message rejected');
      }
      onDone();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <li className="panel p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link to={`/staff/members/${m.memberId?._id}`} className="font-display text-[21px] font-semibold hover:underline">{m.memberId?.name}</Link>
          <p className="text-[13px] text-steel">{m.memberId?.email} · drafted {dateTime(m.createdAt)}</p>
        </div>
        <StatusPill status={m.status}>{STATUS_TEXT[m.status]}</StatusPill>
      </div>
      {m.reason && <p className="mt-2 text-[13.5px] text-steel">Reason: {m.reason}</p>}
      {err && <div className="mt-2"><ErrorNote message={err} /></div>}
      {editable ? (
        <textarea className="field mt-3 min-h-[110px] text-[15px]" value={text} onChange={(e) => setText(e.target.value)} aria-label={`Message to ${m.memberId?.name}`} />
      ) : (
        <p className="mt-3 rounded-[16px] bg-chalk px-3 py-2.5 text-[15px]">{m.text}</p>
      )}
      {m.status === 'sent' && <p className="mt-2 text-[13px] text-steel">Sent by email {dateTime(m.sentAt)}.</p>}
      {['approved', 'sending'].includes(m.status) && <p className="mt-2 text-[13px] text-steel">Approved. It goes out by email within a minute.</p>}
      {m.status === 'failed' && <p className="mt-2 text-[13px] text-plate-red">Sending failed: {m.error}</p>}
      {editable && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-primary" disabled={!!busy || text.trim().length < 10} onClick={() => act('approve')}>{busy === 'approve' ? 'Approving…' : 'Approve and send'}</button>
          <button type="button" className="btn-ghost" disabled={!!busy} onClick={() => act('reject')}>Reject</button>
        </div>
      )}
      {m.status === 'failed' && (
        <button type="button" className="btn-ghost btn-sm mt-3" disabled={!!busy} onClick={() => act('retry')}>Try sending again</button>
      )}
    </li>
  );
}

export default function Outreach() {
  const [status, setStatus] = useState('pending');
  const { data, error, loading, reload } = useApi(`/outreach?status=${status}`, [status]);
  return (
    <div>
      <PageHeader
        title="Check-in messages"
        description="A message is drafted when a member becomes high risk. Nothing is sent until you approve it."
        actions={<DemoLabel show={data?.items?.some((m) => m.isDemo)} />}
      />
      <div className="mb-4">
        <Tabs
          value={status}
          onChange={setStatus}
          tabs={[
            { value: 'pending', label: 'To approve' },
            { value: 'approved,sending', label: 'Waiting to send' },
            { value: 'sent', label: 'Sent' },
            { value: 'failed', label: 'Failed' },
            { value: 'rejected', label: 'Rejected' },
          ]}
        />
      </div>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorNote message={error} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <Empty title={status === 'pending' ? 'No drafts to approve' : 'Nothing here'} />
      ) : (
        <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {data.items.map((m) => (
            <MessageCard key={m._id} m={m} onDone={reload} />
          ))}
        </ul>
      )}
    </div>
  );
}
