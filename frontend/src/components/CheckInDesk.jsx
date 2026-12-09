import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, CheckCircle2, Search, XCircle } from 'lucide-react';
import { api, errorMessage } from '../lib/api.js';
import { useDebounced } from '../lib/hooks.js';
import { PageHeader, Panel, StatusPill, Spinner } from './ui.jsx';

function ResultCard({ result }) {
  if (!result) return null;
  const tone = result.kind === 'ok' ? 'border-plate-green bg-plate-green/8' : result.kind === 'dup' ? 'border-plate-blue/50 bg-plate-blue/5' : 'border-plate-red bg-plate-red/5';
  const Icon = result.kind === 'refused' ? XCircle : CheckCircle2;
  const iconTone = result.kind === 'ok' ? 'text-plate-green' : result.kind === 'dup' ? 'text-plate-blue' : 'text-plate-red';
  return (
    <div className={`flex items-start gap-4 rounded-[18px] border-2 p-5 ${tone}`} role="status" aria-live="assertive">
      <Icon className={`h-10 w-10 shrink-0 ${iconTone}`} aria-hidden="true" />
      <div>
        <p className="font-display text-[28px] font-bold leading-tight">{result.title}</p>
        <p className="mt-1 text-[15px] text-ink">{result.message}</p>
        {result.member && <p className="mt-1 text-[13px] text-steel">Member ID {result.member.memberCode}</p>}
      </div>
    </div>
  );
}

export default function CheckInDesk() {
  const [result, setResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [camError, setCamError] = useState(null);
  const [q, setQ] = useState('');
  const [matches, setMatches] = useState([]);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const debounced = useDebounced(q, 250);
  const scannerRef = useRef(null);
  const lastToken = useRef({ token: null, at: 0 });

  const checkIn = useCallback(async (payload) => {
    try {
      const r = await api.post('/attendance/check-in', payload);
      if (r.data.duplicate) setResult({ kind: 'dup', title: 'Already checked in', message: r.data.message, member: r.data.member });
      else setResult({ kind: 'ok', title: `${r.data.member.name} is in`, message: r.data.membership ? `${r.data.membership.plan} membership until ${r.data.membership.endDate}.` : r.data.message, member: r.data.member });
    } catch (e) {
      setResult({ kind: 'refused', title: 'Check-in refused', message: errorMessage(e), member: e.response?.data?.member });
    }
  }, []);

  const stop = useCallback(async () => {
    const s = scannerRef.current;
    scannerRef.current = null;
    setScanning(false);
    if (s) {
      try {
        await s.stop();
        s.clear();
      } catch {
        /* already stopped */
      }
    }
  }, []);

  const start = async () => {
    setCamError(null);
    try {
      const s = new Html5Qrcode('qr-reader');
      scannerRef.current = s;
      setScanning(true);
      await s.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (text) => {
          const now = Date.now();
          if (lastToken.current.token === text && now - lastToken.current.at < 4000) return; // ignore repeat reads
          lastToken.current = { token: text, at: now };
          checkIn({ token: text });
        },
        () => {},
      );
    } catch (e) {
      setScanning(false);
      scannerRef.current = null;
      setCamError(e?.message?.includes('Permission') || e?.name === 'NotAllowedError' ? 'Camera access was blocked. Allow the camera in your browser settings, or check members in by search.' : 'No camera is available on this device. Check members in by search instead.');
    }
  };

  useEffect(() => () => {
    stop();
  }, [stop]);

  useEffect(() => {
    if (debounced.trim().length < 2) {
      setMatches([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    api
      .get('/members', { params: { q: debounced.trim(), scope: 'desk', limit: 8 } })
      .then((r) => !cancelled && setMatches(r.data.items))
      .catch(() => !cancelled && setMatches([]))
      .finally(() => !cancelled && setSearching(false));
    return () => {
      cancelled = true;
    };
  }, [debounced, result]);

  return (
    <div>
      <PageHeader title="Front desk" description="Scan the member’s QR code, or search by name, phone or member ID. One check-in per member per day." />
      <div className="mb-5">
        <ResultCard result={result} />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title="Scan QR code" action={scanning ? <button type="button" className="btn-ghost btn-sm" onClick={stop}><CameraOff className="h-4 w-4" /> Stop camera</button> : null}>
          <div id="qr-reader" className={`overflow-hidden rounded-[18px] bg-brand ${scanning ? 'min-h-[280px]' : 'hidden'}`} />
          {!scanning && (
            <div className="flex flex-col items-center gap-3 rounded-[18px] border border-dashed border-rule px-4 py-10 text-center">
              <Camera className="h-8 w-8 text-steel" aria-hidden="true" />
              <p className="max-w-[36ch] text-[15px] text-steel">Point the camera at the QR code on the member’s phone.</p>
              <button type="button" className="btn-dark" onClick={start}>
                Start camera
              </button>
            </div>
          )}
          {camError && <p className="mt-3 text-[14px] font-medium text-plate-red">{camError}</p>}
        </Panel>
        <Panel title="Manual check-in">
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-steel" aria-hidden="true" />
            <input className="field pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone or member ID (PF-1001)" aria-label="Search members" />
            {searching && <Spinner className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2" />}
          </div>
          {q.trim().length < 2 ? (
            <p className="py-6 text-center text-[14px] text-steel">Type at least two letters to find a member.</p>
          ) : matches.length === 0 && !searching ? (
            <p className="py-6 text-center text-[14px] text-steel">No member matches “{q}”.</p>
          ) : (
            <ul className="divide-y divide-chalk-2">
              {matches.map((m) => (
                <li key={m._id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{m.name}</p>
                    <p className="text-[13px] text-steel">
                      {m.memberCode} · {m.phone || 'no phone'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {m.membership && m.membership.status !== 'active' && <StatusPill status={m.membership.status} />}
                    {m.checkedInToday ? (
                      <span className="text-[13px] font-semibold text-plate-green">In today</span>
                    ) : (
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        disabled={busyId === m._id}
                        onClick={async () => {
                          setBusyId(m._id);
                          await checkIn({ userId: m._id });
                          setBusyId(null);
                        }}
                      >
                        Check in
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
