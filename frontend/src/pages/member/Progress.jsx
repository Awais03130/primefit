import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { dayLabel, kg, todayKarachi } from '../../lib/format.js';
import { Empty, ErrorNote, Field, Loading, PageHeader, Panel, useToast } from '../../components/ui.jsx';
import { WeightChart } from '../../components/viz.jsx';

export function UploadButton({ kind, accept, label, onDone }) {
  const toast = useToast();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const upload = async (file) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast('That file is larger than 10 MB', 'error');
      return;
    }
    const form = new FormData();
    form.append('file', file);
    form.append('kind', kind);
    setBusy(true);
    try {
      await api.post('/uploads', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast('Uploaded');
      onDone?.();
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <>
      <input ref={input} type="file" accept={accept} className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      <button type="button" className="btn-dark" disabled={busy} onClick={() => input.current?.click()}>
        <ImagePlus className="h-4 w-4" /> {busy ? 'Uploading…' : label}
      </button>
    </>
  );
}

export default function Progress() {
  const toast = useToast();
  const weights = useApi('/profile/weight');
  const photos = useApi('/uploads?kind=progress');
  const [weight, setWeight] = useState('');
  const [date, setDate] = useState(todayKarachi());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/profile/weight', { weightKg: Number(weight), date });
      toast('Weight saved');
      setWeight('');
      weights.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const del = async (id) => {
    if (!window.confirm('Delete this photo?')) return;
    try {
      await api.delete(`/uploads/${id}`);
      photos.reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  };

  const items = weights.data?.items || [];
  return (
    <div>
      <PageHeader title="Progress" pose="cheer" say="Weigh in once a week at the same time of day. The trend matters more than any single morning." />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel title="Weight">
          {weights.loading && !weights.data ? <Loading /> : items.length ? <WeightChart points={items} height={260} /> : <p className="text-steel">No weight logged yet.</p>}
        </Panel>
        <Panel title="Log weight">
          <form onSubmit={save} className="space-y-4">
            {error && <ErrorNote message={error} />}
            <Field label="Weight (kg)" hint="Between 30 and 250 kg">{(p) => <input {...p} className="field" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="78.5" />}</Field>
            <Field label="Date">{(p) => <input {...p} type="date" className="field" value={date} max={todayKarachi()} onChange={(e) => setDate(e.target.value)} />}</Field>
            <button type="submit" className="btn-primary w-full" disabled={busy || !weight}>{busy ? 'Saving…' : 'Save weight'}</button>
          </form>
          {items.length > 0 && (
            <ul className="mt-5 max-h-56 divide-y divide-chalk-2 overflow-auto text-[14px]" tabIndex={0} aria-label="Weight entries">
              {[...items].reverse().map((w) => (
                <li key={w._id} className="flex justify-between py-2">
                  <span className="text-steel">{dayLabel(w.date)}</span>
                  <span className="num text-[17px] font-semibold">{kg(w.weightKg)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <div className="mt-5">
        <Panel title="Progress photos" action={<UploadButton kind="progress" accept="image/jpeg,image/png,image/webp" label="Add photo" onDone={photos.reload} />}>
          {photos.error && <ErrorNote message={photos.error} onRetry={photos.reload} />}
          {photos.data?.items?.length ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {photos.data.items.map((p) => (
                <li key={p._id} className="group relative overflow-hidden rounded-[18px] bg-chalk">
                  <img src={p.url} alt={`Progress photo from ${dayLabel(p.createdAt?.slice(0, 10))}`} className="aspect-[3/4] w-full object-cover" loading="lazy" />
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent px-3 py-2 text-[13px] text-white">
                    {dayLabel(p.createdAt?.slice(0, 10))}
                    <button type="button" onClick={() => del(p._id)} className="rounded p-1 hover:bg-white/20" aria-label="Delete photo">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            !photos.loading && <Empty title="No photos yet">Take a photo in the same spot and light every two weeks to compare honestly.</Empty>
          )}
        </Panel>
      </div>
    </div>
  );
}
