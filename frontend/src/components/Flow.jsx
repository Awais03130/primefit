import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Eye, EyeOff } from 'lucide-react';
import { BrandMark, Wordmark } from './AppShell.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import { HostSays, HostStage, StepDashes } from './Host.jsx';

/**
 * One screen of a guided flow (sign in, sign up, onboarding).
 * Phones: white page, the guide's bubble on top, the main button pinned to the bottom.
 * Desktop: the guide stands on a blue panel on the left, the form sits on the right.
 */
export function FlowScreen({ say, pose = 'avatar', stagePose = 'welcome', step, total, onBack, backTo, children, primary, secondary, title }) {
  const back = onBack ? (
    <button type="button" onClick={onBack} className="-ml-2 rounded-full p-2 text-ink hover:bg-chalk" aria-label="Back">
      <ArrowLeft className="h-6 w-6" />
    </button>
  ) : backTo ? (
    <Link to={backTo} className="-ml-2 rounded-full p-2 text-ink hover:bg-chalk" aria-label="Back">
      <ArrowLeft className="h-6 w-6" />
    </Link>
  ) : (
    <span className="h-10 w-10" />
  );
  return (
    <div className="grid min-h-dvh grid-cols-1 bg-paper lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="surface-brand relative hidden flex-col overflow-hidden lg:flex" aria-hidden="true">
        <Link to="/" className="flex items-center gap-2.5 px-10 pt-8" tabIndex={-1}>
          <BrandMark inverse className="h-9 w-9" />
          <Wordmark className="text-[26px]" tone="text-white" />
        </Link>
        <div className="flex flex-1 items-end justify-center px-10 pt-8">
          <HostStage key={step ?? title ?? 'stage'} pose={stagePose} className="rise" imgClass="float-slow w-[70%] max-w-[420px]">
            {say}
          </HostStage>
        </div>
      </aside>
      <main className="flex min-h-dvh flex-col overflow-x-clip">
        <div className="sticky top-0 z-10 grid grid-cols-[40px_1fr_40px] items-center bg-paper/95 px-4 pb-2 pt-3 backdrop-blur sm:px-6 lg:px-12 lg:pt-8">
          {back}
          <div className="flex justify-center">{step ? <StepDashes step={step} total={total} /> : title ? <span className="font-display text-[17px] font-bold">{title}</span> : null}</div>
          <ThemeToggle className="flex h-10 w-10 items-center justify-center rounded-full text-steel hover:bg-chalk hover:text-ink" />
        </div>
        <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-4 pb-4 pt-3 sm:px-6 lg:justify-center lg:pb-10">
          <HostSays key={`say-${step ?? title ?? ''}`} pose={pose} className="lg:hidden">
            {say}
          </HostSays>
          <div key={`step-${step ?? title ?? ''}`} className="step-in mt-6 lg:mt-0">
            {children}
          </div>
          <div className="mt-auto pt-6 lg:mt-8">
            <div className="sticky bottom-0 space-y-3 bg-paper pb-[max(env(safe-area-inset-bottom),8px)] pt-2 lg:static">
              {primary}
              {secondary && <div className="text-center text-[14.5px]">{secondary}</div>}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

/** Full-blue celebration screen at the end of a flow. */
export function SuccessScreen({ say, pose = 'cheer', card, action, link }) {
  return (
    <main className="surface-brand flex min-h-dvh flex-col items-center px-5 pb-[max(env(safe-area-inset-bottom),20px)] pt-10 sm:pt-14">
      <div className="flex w-full max-w-[440px] flex-1 flex-col">
        <HostStage pose={pose} className="rise" imgClass="float-slow w-[62%] max-w-[300px]">
          {say}
        </HostStage>
        {card && (
          <div className="rise mt-5 rounded-[22px] bg-paper p-4 text-ink" style={{ '--d': '220ms' }}>
            {card}
          </div>
        )}
        <div className="rise mt-auto space-y-3 pt-8" style={{ '--d': '360ms' }}>
          {action}
          {link && <div className="text-center text-[15px] font-semibold text-white">{link}</div>}
        </div>
      </div>
    </main>
  );
}

export function PasswordInput({ id, value, onChange, autoComplete = 'new-password', ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id={id} type={show ? 'text' : 'password'} className="field pr-12" autoComplete={autoComplete} value={value} onChange={onChange} {...rest} />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-steel hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
      </button>
    </div>
  );
}

export function CheckLine({ ok, children }) {
  return (
    <li className={`flex items-center gap-2 text-[14.5px] ${ok ? 'text-ink' : 'text-steel'}`}>
      <span className={`flex h-5 w-5 items-center justify-center rounded-full transition-colors ${ok ? 'bg-plate-green text-white' : 'border-2 border-chalk-2'}`}>{ok && <Check className="pop-in h-3 w-3" strokeWidth={3.5} />}</span>
      {children}
    </li>
  );
}

/** Big tappable option, used for one-question steps. */
export function Choice({ selected, onClick, title, sub, icon: Icon }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex w-full items-center gap-3 rounded-[18px] border-2 px-4 py-3.5 text-left transition-all duration-200 active:scale-[0.99] ${selected ? 'border-brand bg-brand-soft' : 'border-transparent bg-chalk-2 hover:bg-brand-soft/60'}`}
    >
      {Icon && (
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${selected ? 'bg-brand text-white' : 'bg-paper text-brand'}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[17px] font-bold">{title}</span>
        {sub && <span className="block text-[14px] text-steel">{sub}</span>}
      </span>
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${selected ? 'border-brand bg-brand text-white' : 'border-steel-2'}`}>{selected && <Check className="pop-in h-3.5 w-3.5" strokeWidth={3.5} />}</span>
    </button>
  );
}

export function Chip({ selected, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} className={`rounded-full px-4 py-2.5 text-[15px] font-semibold transition-colors ${selected ? 'bg-ink text-paper' : 'bg-chalk-2 text-ink hover:bg-brand-soft'}`}>
      {children}
    </button>
  );
}
