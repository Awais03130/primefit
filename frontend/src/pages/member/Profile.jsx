import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { api, errorMessage } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import { kcal } from '../../lib/format.js';
import { Avatar, ErrorNote, Field, Loading, Notice, PageHeader, Panel, useToast } from '../../components/ui.jsx';
import { UploadButton } from './Progress.jsx';

const FIELD_LABEL = {
  dob: 'date of birth',
  sex: 'sex',
  heightCm: 'height',
  weightKg: 'weight',
  activity: 'activity',
  goal: 'goal',
  weeklyBudgetPKR: 'weekly food budget',
  mealsPerDay: 'meals per day',
  trainingDaysPerWeek: 'training days',
};

const RESTRICTIONS = [
  ['vegetarian', 'Vegetarian'],
  ['no beef', 'No beef'],
  ['dairy-free', 'Dairy-free'],
  ['nut allergy', 'Nut allergy'],
];

export default function Profile() {
  const toast = useToast();
  const location = useLocation();
  const { user, setUser } = useAuth();
  const { data, error, loading, reload, setData } = useApi('/profile');
  const [form, setForm] = useState(null);
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(null);

  useEffect(() => {
    if (!data) return;
    const p = data.profile;
    setForm({
      name: user.name,
      phone: user.phone || '',
      dob: p.dob ? p.dob.slice(0, 10) : '',
      sex: p.sex || '',
      heightCm: p.heightCm ?? '',
      weightKg: p.weightKg ?? '',
      activity: p.activity || '',
      goal: p.goal || '',
      weeklyBudgetPKR: p.weeklyBudgetPKR ?? '',
      mealsPerDay: p.mealsPerDay ?? 3,
      trainingDaysPerWeek: p.trainingDaysPerWeek ?? 3,
      restrictions: p.restrictions || [],
      customRestrictions: p.customRestrictions || [],
    });
  }, [data, user]);

  if (loading && !data) return <Loading label="Loading profile" />;
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!form) return null;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggle = (r) => setForm((f) => ({ ...f, restrictions: f.restrictions.includes(r) ? f.restrictions.filter((x) => x !== r) : [...f.restrictions, r] }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setSaveError(null);
    const payload = { name: form.name, phone: form.phone, restrictions: form.restrictions, customRestrictions: form.customRestrictions };
    for (const k of ['dob', 'sex', 'activity', 'goal']) if (form[k]) payload[k] = form[k];
    for (const k of ['heightCm', 'weightKg', 'weeklyBudgetPKR', 'mealsPerDay', 'trainingDaysPerWeek']) if (form[k] !== '') payload[k] = Number(form[k]);
    try {
      const r = await api.put('/profile', payload);
      setData(r.data);
      setUser((u) => ({ ...u, name: form.name, phone: form.phone }));
      toast('Profile saved');
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const est = data.estimate;
  return (
    <div>
      <PageHeader title="Profile and goals" description="Your coach uses these details to build and approve your plans." />
      {location.state?.welcome && <Notice tone="ok" className="mb-5">Welcome to MyPrimeFit. Fill in your details below to get a diet and workout plan.</Notice>}
      <form onSubmit={save} className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {saveError && <ErrorNote message={saveError} />}
          <Panel title="About you">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Full name">{(p) => <input {...p} className="field" value={form.name} onChange={set('name')} />}</Field>
              <Field label="Phone">{(p) => <input {...p} className="field" type="tel" value={form.phone} onChange={set('phone')} />}</Field>
              <Field label="Date of birth" hint="Ages 16 to 70. Under 18 needs a coach-made plan.">{(p) => <input {...p} className="field" type="date" value={form.dob} onChange={set('dob')} />}</Field>
              <Field label="Sex">
                {(p) => (
                  <select {...p} className="field" value={form.sex} onChange={set('sex')}>
                    <option value="">Choose</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                )}
              </Field>
              <Field label="Height (cm)" hint="120 to 230">{(p) => <input {...p} className="field" inputMode="numeric" value={form.heightCm} onChange={set('heightCm')} />}</Field>
              <Field label="Weight (kg)" hint="30 to 250">{(p) => <input {...p} className="field" inputMode="decimal" value={form.weightKg} onChange={set('weightKg')} />}</Field>
            </div>
          </Panel>
          <Panel title="Goal and routine">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Goal">
                {(p) => (
                  <select {...p} className="field" value={form.goal} onChange={set('goal')}>
                    <option value="">Choose</option>
                    <option value="lose">Lose weight</option>
                    <option value="maintain">Maintain weight</option>
                    <option value="gain">Gain weight</option>
                  </select>
                )}
              </Field>
              <Field label="Activity outside the gym">
                {(p) => (
                  <select {...p} className="field" value={form.activity} onChange={set('activity')}>
                    <option value="">Choose</option>
                    <option value="sedentary">Sedentary (desk job)</option>
                    <option value="light">Light</option>
                    <option value="moderate">Moderate</option>
                    <option value="active">Active (physical job)</option>
                  </select>
                )}
              </Field>
              <Field label="Meals per day">
                {(p) => (
                  <select {...p} className="field" value={form.mealsPerDay} onChange={set('mealsPerDay')}>
                    {[3, 4, 5].map((n) => <option key={n} value={n}>{n} meals</option>)}
                  </select>
                )}
              </Field>
              <Field label="Training days per week">
                {(p) => (
                  <select {...p} className="field" value={form.trainingDaysPerWeek} onChange={set('trainingDaysPerWeek')}>
                    {[3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} days</option>)}
                  </select>
                )}
              </Field>
              <Field label="Weekly food budget (PKR)" hint="The diet plan will not cost more than this." className="sm:col-span-2">{(p) => <input {...p} className="field" inputMode="numeric" value={form.weeklyBudgetPKR} onChange={set('weeklyBudgetPKR')} placeholder="10000" />}</Field>
            </div>
          </Panel>
          <Panel title="Food restrictions">
            <div className="flex flex-wrap gap-2">
              {RESTRICTIONS.map(([v, l]) => (
                <label key={v} className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-[14px] font-medium ${form.restrictions.includes(v) ? 'border-brand bg-brand text-white' : 'border-rule bg-white'}`}>
                  <input type="checkbox" className="sr-only" checked={form.restrictions.includes(v)} onChange={() => toggle(v)} />
                  {l}
                </label>
              ))}
            </div>
            <div className="mt-4">
              <label className="label" htmlFor="custom-r">Other foods to avoid</label>
              <div className="flex gap-2">
                <input
                  id="custom-r"
                  className="field"
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                  placeholder="e.g. karela, mushroom"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && custom.trim()) {
                      e.preventDefault();
                      setForm((f) => ({ ...f, customRestrictions: [...new Set([...f.customRestrictions, custom.trim()])] }));
                      setCustom('');
                    }
                  }}
                />
                <button type="button" className="btn-ghost" disabled={!custom.trim()} onClick={() => { setForm((f) => ({ ...f, customRestrictions: [...new Set([...f.customRestrictions, custom.trim()])] })); setCustom(''); }}>
                  Add
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {form.customRestrictions.map((c) => (
                  <span key={c} className="inline-flex items-center gap-1 rounded-full bg-chalk-2 px-2.5 py-1 text-[13px]">
                    {c}
                    <button type="button" aria-label={`Remove ${c}`} onClick={() => setForm((f) => ({ ...f, customRestrictions: f.customRestrictions.filter((x) => x !== c) }))}>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </Panel>
          <button type="submit" className="btn-primary w-full py-3 sm:w-auto sm:px-8" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
        </div>

        <div className="space-y-5">
          <Panel title="Photo">
            <div className="flex items-center gap-4">
              <Avatar name={user.name} url={data.profile.photoUrl} size="h-20 w-20" />
              <UploadButton kind="profile" accept="image/jpeg,image/png,image/webp" label="Change photo" onDone={reload} />
            </div>
          </Panel>
          <Panel title="Estimated targets">
            {!data.complete ? (
              <p className="text-[15px] text-steel">Complete every field to see your estimate. Still needed: {data.missing.map((k) => FIELD_LABEL[k] || k).join(', ')}.</p>
            ) : est?.underAge ? (
              <Notice tone="info">{est.reasons[0]}</Notice>
            ) : (
              <>
                <p className="num text-[44px] font-bold leading-none">{kcal(est.targets.calories)} <span className="font-sans text-[15px] font-medium text-steel">kcal a day</span></p>
                <p className="mt-2 text-[14px] text-steel">
                  Protein {est.targets.protein} g · carbs {est.targets.carbs} g · fat {est.targets.fat} g. Maintenance is about {kcal(est.tdee)} kcal.
                </p>
                {!est.ok && <div className="mt-3"><Notice tone="warn">{est.reasons.join(' ')} Your coach will set a safe target.</Notice></div>}
                <p className="mt-3 text-[13px] text-steel">Mifflin-St Jeor formula with the gym’s documented multipliers. Your coach confirms the final target.</p>
              </>
            )}
          </Panel>
        </div>
      </form>
    </div>
  );
}
