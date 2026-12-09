import { useEffect, useRef, useState } from 'react';
import { MailCheck } from 'lucide-react';
import { errorMessage } from '../lib/api.js';
import { ErrorNote } from './ui.jsx';
import { FlowScreen } from './Flow.jsx';

const LENGTH = 6;

/**
 * Six boxes for an emailed code. One real input sits on top of the boxes, so typing,
 * pasting and the phone's "from Mail" autofill all work the same way.
 */
export function CodeInput({ value, onChange, onComplete, invalid, disabled, shakeKey, inputRef }) {
  const [focused, setFocused] = useState(false);
  const digits = value.split('');
  const active = Math.min(value.length, LENGTH - 1);
  const handle = (e) => {
    const next = e.target.value.replace(/\D/g, '').slice(0, LENGTH);
    onChange(next);
    if (next.length === LENGTH) onComplete?.(next);
  };
  return (
    <div key={shakeKey} className={`relative ${shakeKey ? 'shake' : ''}`}>
      <input
        ref={inputRef}
        value={value}
        onChange={handle}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={LENGTH}
        disabled={disabled}
        aria-label="6-digit code from the email"
        aria-invalid={invalid ? 'true' : undefined}
        className="absolute inset-0 z-10 h-full w-full cursor-text bg-transparent text-[16px] text-transparent caret-transparent opacity-0"
        autoFocus
      />
      <div className="grid grid-cols-6 gap-2 sm:gap-2.5" aria-hidden="true">
        {Array.from({ length: LENGTH }, (_, i) => {
          const d = digits[i];
          const isActive = focused && i === active && !disabled;
          return (
            <div
              key={i}
              className={`flex aspect-[4/5] max-h-[68px] items-center justify-center rounded-[14px] border-2 font-display text-[26px] font-bold transition-colors duration-150 sm:text-[30px] ${
                invalid ? 'border-plate-red/60 bg-plate-red/5' : isActive ? 'border-brand bg-paper' : d ? 'border-transparent bg-brand-soft' : 'border-transparent bg-chalk-2'
              }`}
            >
              {d ? <span className="pop-in">{d}</span> : isActive ? <span className="demo-caret h-7 w-[2px] rounded bg-brand" /> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * A full "check your email" step. `verify(code)` should throw on a wrong code;
 * `resend()` returns how many seconds until the next code may be sent.
 */
export function CodeScreen({ email, say, title, step, total, onBack, verify, resend, retryIn = 60, buttonLabel = 'Confirm', changeEmail }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [pending, setPending] = useState(false);
  const [wait, setWait] = useState(retryIn || 0);
  const [shakeKey, setShakeKey] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const submit = async (value = code) => {
    if (value.length !== LENGTH || pending) return;
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      await verify(value);
    } catch (err) {
      setError(errorMessage(err));
      setCode('');
      setShakeKey((k) => k + 1);
      setPending(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const again = async () => {
    setError(null);
    setNotice(null);
    try {
      const next = await resend();
      setWait(next || 60);
      setCode('');
      setNotice(`New code sent to ${email}.`);
      inputRef.current?.focus();
    } catch (err) {
      setError(errorMessage(err));
      const r = err.response?.data?.details?.retryIn;
      if (r) setWait(r);
    }
  };

  return (
    <FlowScreen
      step={step}
      total={total}
      title={step ? undefined : title}
      onBack={onBack}
      say={say}
      pose="phone"
      stagePose="phone"
      primary={
        <button type="submit" form="code-form" className="btn-primary w-full py-3.5 text-[16px]" disabled={pending || code.length !== LENGTH}>
          {pending ? 'Checking…' : buttonLabel}
        </button>
      }
      secondary={
        wait > 0 ? (
          <span className="text-steel">
            Send a new code in <span className="tabular-nums font-semibold text-ink">{clock(wait)}</span>
          </span>
        ) : (
          <>
            Didn’t get it? Check spam, or{' '}
            <button type="button" className="font-semibold text-brand" onClick={again}>
              send a new code
            </button>
          </>
        )
      }
    >
      <h1 className="sr-only">{title || 'Enter the code from your email'}</h1>
      <form
        id="code-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="space-y-4"
      >
        <div className="flex items-center gap-3 rounded-[18px] bg-chalk px-4 py-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
            <MailCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="min-w-0 flex-1 text-[14.5px] leading-snug text-steel">
            Code sent to
            <span className="block font-semibold text-ink [overflow-wrap:anywhere]">{email}</span>
          </p>
          {changeEmail && (
            <button type="button" onClick={changeEmail} className="-mr-1 shrink-0 rounded-full px-3 py-2 text-[14.5px] font-semibold text-brand hover:bg-brand-soft">
              Change
            </button>
          )}
        </div>
        <CodeInput value={code} onChange={setCode} onComplete={submit} invalid={Boolean(error)} disabled={pending} shakeKey={shakeKey} inputRef={inputRef} />
        <ErrorNote message={error} />
        {notice && !error && (
          <p role="status" className="rise text-center text-[14.5px] font-medium text-plate-green">
            {notice}
          </p>
        )}
        <p className="hint text-center">The code works for 10 minutes.</p>
      </form>
    </FlowScreen>
  );
}
