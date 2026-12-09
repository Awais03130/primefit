import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, homeFor } from '../../lib/auth.jsx';
import { api, errorMessage } from '../../lib/api.js';
import { ErrorNote, Field } from '../../components/ui.jsx';
import { CheckLine, FlowScreen, PasswordInput, SuccessScreen } from '../../components/Flow.jsx';
import { CodeScreen } from '../../components/CodeEntry.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Login() {
  const { login, verifyCode, resendCode } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  const [check, setCheck] = useState(null);

  const goHome = (user, kind) => {
    if (kind === 'signup' && user.role === 'member') return navigate('/app/start', { replace: true });
    const from = location.state?.from;
    return navigate(from && from.startsWith(homeFor(user.role)) ? from : homeFor(user.role), { replace: true });
  };

  const submit = async (e) => {
    e?.preventDefault();
    setPending(true);
    setError(null);
    try {
      const r = await login(email.trim(), password);
      if (r.needsCode) setCheck(r);
      else goHome(r.user);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  if (check) {
    return (
      <CodeScreen
        email={check.email}
        title={check.kind === 'signup' ? 'Confirm your email' : 'Check your email'}
        say={
          check.kind === 'signup'
            ? 'Your email is not confirmed yet. I sent you a 6-digit code. Type it below.'
            : 'New browser? I sent a 6-digit code to your email to check it’s really you.'
        }
        onBack={() => setCheck(null)}
        retryIn={check.retryIn}
        buttonLabel="Confirm and sign in"
        verify={async (code) => goHome(await verifyCode(check.challenge, code), check.kind)}
        resend={() => resendCode(check.challenge)}
      />
    );
  }

  return (
    <FlowScreen
      backTo="/"
      title="Sign in"
      say="Welcome back! Your plan and your streak are right where you left them."
      primary={
        <button type="submit" form="login-form" className="btn-primary w-full py-3.5 text-[16px]" disabled={pending || !email || !password}>
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      }
      secondary={
        <>
          New here?{' '}
          <Link to="/register" className="font-semibold text-brand">
            Create an account
          </Link>
        </>
      }
    >
      <h1 className="sr-only">Sign in</h1>
      <form id="login-form" onSubmit={submit} className="space-y-4" noValidate>
        <ErrorNote message={error} />
        <Field label="Email">{(p) => <input {...p} type="email" autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />}</Field>
        <Field label="Password">{(p) => <PasswordInput {...p} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />}</Field>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="-mr-2 rounded-full px-2 py-1.5 text-[14.5px] font-semibold text-brand hover:bg-brand-soft">
            Forgot password?
          </Link>
        </div>
      </form>
    </FlowScreen>
  );
}

// Name, email, phone, password, then the code from the email.
const REG_STEPS = 5;

export function Register() {
  const { register, verifyCode, resendCode } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [check, setCheck] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const first = form.name.trim().split(' ')[0];

  const valid = {
    1: form.name.trim().length >= 2,
    2: EMAIL_RE.test(form.email.trim()),
    3: true,
    4: form.password.length >= 8,
  }[step];

  const next = async (e) => {
    e?.preventDefault();
    if (!valid) return;
    setError(null);
    if (step < 4) {
      setStep(step + 1);
      return;
    }
    setPending(true);
    try {
      const r = await register({ name: form.name.trim(), email: form.email.trim(), password: form.password, phone: form.phone.trim() || undefined });
      setCheck(r);
      setStep(5);
    } catch (err) {
      const msg = errorMessage(err);
      setError(msg);
      if (/email/i.test(msg)) setStep(2);
    } finally {
      setPending(false);
    }
  };

  if (step === 5 && check) {
    return (
      <CodeScreen
        step={5}
        total={REG_STEPS}
        email={check.email}
        title="Confirm your email"
        say={`Last step, ${first || 'friend'}! I sent a 6-digit code to your email. Type it below.`}
        onBack={() => setStep(4)}
        changeEmail={() => setStep(2)}
        retryIn={check.retryIn}
        buttonLabel="Confirm email"
        verify={async (code) => {
          await verifyCode(check.challenge, code);
          navigate('/app/start', { replace: true });
        }}
        resend={() => resendCode(check.challenge)}
      />
    );
  }

  const copy = {
    1: 'Hi! I’m Gymly, your gym buddy. What should I call you?',
    2: `Nice to meet you, ${first || 'friend'}. What’s your email? You’ll sign in with it.`,
    3: 'Want the front desk to find you by phone? Add your number, or skip it.',
    4: 'Now a password. Make it something only you would know. Then I’ll email you a code.',
  }[step];

  return (
    <FlowScreen
      step={step}
      total={REG_STEPS}
      onBack={step > 1 ? () => setStep(step - 1) : undefined}
      backTo={step === 1 ? '/' : undefined}
      say={copy}
      primary={
        <button type="submit" form="reg-form" className="btn-primary w-full py-3.5 text-[16px]" disabled={!valid || pending}>
          {step < 4 ? 'Next' : pending ? 'Creating account…' : 'Create account'}
        </button>
      }
      secondary={
        step === 1 ? (
          <>
            Already a member?{' '}
            <Link to="/login" className="font-semibold text-brand">
              Sign in
            </Link>
          </>
        ) : step === 3 ? (
          <button type="button" className="font-semibold text-brand" onClick={() => { setForm((f) => ({ ...f, phone: '' })); setStep(4); }}>
            Skip for now
          </button>
        ) : null
      }
    >
      <h1 className="sr-only">Create your account, step {step} of {REG_STEPS}</h1>
      <form id="reg-form" onSubmit={next} className="space-y-4" noValidate>
        <ErrorNote message={error} />
        {step === 1 && <Field label="Full name">{(p) => <input {...p} className="field" autoComplete="name" autoFocus value={form.name} onChange={set('name')} placeholder="Ahmed Hassan" />}</Field>}
        {step === 2 && (
          <Field label="Email" error={form.email && !EMAIL_RE.test(form.email.trim()) ? 'Enter a valid email' : null}>
            {(p) => <input {...p} type="email" className="field" autoComplete="email" autoFocus value={form.email} onChange={set('email')} placeholder="you@example.com" />}
          </Field>
        )}
        {step === 3 && (
          <Field label="Phone number" hint="We never show it on your profile.">
            {(p) => <input {...p} type="tel" className="field" autoComplete="tel" autoFocus value={form.phone} onChange={set('phone')} placeholder="0300-1234567" />}
          </Field>
        )}
        {step === 4 && (
          <>
            <Field label="Password">{(p) => <PasswordInput {...p} autoFocus value={form.password} onChange={set('password')} />}</Field>
            <ul className="space-y-2">
              <CheckLine ok={form.password.length >= 8}>8 or more characters</CheckLine>
              <CheckLine ok={/[a-z]/i.test(form.password) && /\d/.test(form.password)}>Letters and numbers make it stronger</CheckLine>
            </ul>
          </>
        )}
      </form>
    </FlowScreen>
  );
}

export function ForgotPassword() {
  const { resendCode, startSession } = useAuth();
  const [stage, setStage] = useState('email');
  const [email, setEmail] = useState('');
  const [check, setCheck] = useState(null);
  const [resetToken, setResetToken] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState(null);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  const sendCode = async (e) => {
    e?.preventDefault();
    setPending(true);
    setError(null);
    try {
      const r = await api.post('/auth/forgot-password', { email: email.trim() });
      setCheck(r.data);
      setStage('code');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  const save = async (e) => {
    e?.preventDefault();
    setPending(true);
    setError(null);
    try {
      const r = await api.post('/auth/reset-password', { resetToken, password });
      setUser(startSession(r.data));
      setStage('done');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  if (stage === 'done' && user) {
    return (
      <SuccessScreen
        say="Done! Your new password is saved and you’re signed in. Let’s get back to training."
        action={
          <Link to={homeFor(user.role)} className="btn w-full bg-paper py-3.5 text-[16px] text-brand hover:bg-brand-soft">
            Continue
          </Link>
        }
      />
    );
  }

  if (stage === 'code' && check) {
    return (
      <CodeScreen
        step={2}
        total={3}
        email={check.email}
        title="Check your email"
        say="If this email has an account, a 6-digit code is on its way. Type it below."
        onBack={() => setStage('email')}
        changeEmail={() => setStage('email')}
        retryIn={check.retryIn}
        buttonLabel="Next"
        verify={async (code) => {
          const r = await api.post('/auth/reset-password/verify', { challenge: check.challenge, code });
          setResetToken(r.data.resetToken);
          setError(null);
          setStage('password');
        }}
        resend={() => resendCode(check.challenge)}
      />
    );
  }

  if (stage === 'password') {
    return (
      <FlowScreen
        step={3}
        total={3}
        onBack={() => setStage('email')}
        stagePose="phone"
        say="Code confirmed! Pick a new password and you’re back to training."
        primary={
          <button type="submit" form="reset-form" className="btn-primary w-full py-3.5 text-[16px]" disabled={pending || password.length < 8}>
            {pending ? 'Saving…' : 'Save and sign in'}
          </button>
        }
      >
        <h1 className="sr-only">Set a new password</h1>
        <form id="reset-form" onSubmit={save} className="space-y-4" noValidate>
          <ErrorNote message={error} />
          <Field label="New password">{(p) => <PasswordInput {...p} autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
          <ul className="space-y-2">
            <CheckLine ok={password.length >= 8}>8 or more characters</CheckLine>
            <CheckLine ok={/[a-z]/i.test(password) && /\d/.test(password)}>Letters and numbers make it stronger</CheckLine>
          </ul>
        </form>
      </FlowScreen>
    );
  }

  return (
    <FlowScreen
      step={1}
      total={3}
      backTo="/login"
      stagePose="phone"
      say="No stress, it happens. Tell me your email and I’ll send you a 6-digit code."
      primary={
        <button type="submit" form="forgot-form" className="btn-primary w-full py-3.5 text-[16px]" disabled={pending || !EMAIL_RE.test(email.trim())}>
          {pending ? 'Sending…' : 'Send code'}
        </button>
      }
      secondary={
        <>
          Remembered it?{' '}
          <Link to="/login" className="font-semibold text-brand">
            Sign in
          </Link>
        </>
      }
    >
      <h1 className="sr-only">Forgot password</h1>
      <form id="forgot-form" onSubmit={sendCode} className="space-y-4" noValidate>
        <ErrorNote message={error} />
        <Field label="Email">{(p) => <input {...p} type="email" className="field" autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />}</Field>
      </form>
    </FlowScreen>
  );
}
