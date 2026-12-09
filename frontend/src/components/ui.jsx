import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import { HostSays } from './Host.jsx';
import { HOST } from '../assets/art.js';

export function PageHeader({ title, description, actions, children, say, pose = 'avatar' }) {
  return (
    <header className="mb-5 sm:mb-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[30px] font-extrabold leading-[1.05] tracking-[-0.03em] text-ink [overflow-wrap:anywhere] sm:text-[38px]">{title}</h1>
          {description && !say && <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-steel">{description}</p>}
          {children}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 [&_a]:whitespace-nowrap [&_button]:whitespace-nowrap">{actions}</div>}
      </div>
      {say && <HostSays pose={pose} className="mt-4 max-w-[720px]">{say}</HostSays>}
    </header>
  );
}

export function Panel({ title, icon: Icon, action, children, className = '', bodyClass }) {
  const body = bodyClass ?? (title || action ? 'px-4 pb-4 sm:px-5 sm:pb-5' : 'p-4 sm:p-5');
  return (
    <section className={`panel ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
          {title && (
            <h2 className="flex items-center gap-2 text-[19px] font-bold leading-tight tracking-[-0.01em]">
              {Icon && <Icon className="h-[18px] w-[18px] text-brand" aria-hidden="true" />}
              {title}
            </h2>
          )}
          {action}
        </div>
      )}
      <div className={body}>{children}</div>
    </section>
  );
}

export function Field({ label, hint, error, children, className = '' }) {
  const id = useId();
  const child = typeof children === 'function' ? children({ id, 'aria-invalid': error ? 'true' : undefined, 'aria-describedby': error || hint ? `${id}-d` : undefined }) : children;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="label">
          {label}
        </label>
      )}
      {child}
      {(error || hint) && (
        <p id={`${id}-d`} className={error ? 'mt-1 text-[13px] font-medium text-plate-red' : 'hint'}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

export function Spinner({ className = 'h-5 w-5' }) {
  return <Loader2 className={`animate-spin text-steel ${className}`} aria-hidden="true" />;
}

export function Loading({ label = 'Loading' }) {
  return (
    <div className="flex items-center gap-3 py-10 text-steel" role="status">
      <Spinner />
      <span>{label}…</span>
    </div>
  );
}

export function ErrorNote({ message, onRetry }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-3 rounded-[var(--radius-field)] border border-plate-red/30 bg-plate-red/5 px-4 py-3 text-[15px] text-ink">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-plate-red" aria-hidden="true" />
      <div className="flex-1">{message}</div>
      {onRetry && (
        <button type="button" className="btn-ghost btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Notice({ tone = 'info', children, className = '' }) {
  const tones = {
    info: 'border-transparent bg-brand-soft',
    warn: 'border-transparent bg-[#FFF3D6]',
    ok: 'border-transparent bg-[#E3F5EC]',
  };
  const Icon = tone === 'ok' ? CheckCircle2 : tone === 'warn' ? AlertTriangle : Info;
  const iconTone = tone === 'ok' ? 'text-plate-green' : tone === 'warn' ? 'text-plate-yellow-dark' : 'text-brand';
  return (
    <div className={`flex items-start gap-3 rounded-[18px] border px-4 py-3 text-[15px] ${tones[tone]} ${className}`}>
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconTone}`} aria-hidden="true" />
      <div className="flex-1">{children}</div>
    </div>
  );
}

export function Empty({ title, children, action, pose }) {
  return (
    <div className="rounded-[var(--radius-panel)] border border-rule bg-paper px-5 py-10 text-center">
      {pose && <img src={HOST[pose]} alt="" className="mx-auto mb-3 h-40 w-auto select-none" />}
      <p className="font-display text-[21px] font-bold tracking-[-0.01em]">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-[52ch] text-[15px] text-steel">{children}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function DemoLabel({ show = true }) {
  if (!show) return null;
  return (
    <span className="inline-flex items-center rounded-full bg-chalk-2 px-2.5 py-1 text-[12px] font-semibold text-steel" title="These records were created by the seed script for demonstration">
      Demo data
    </span>
  );
}

export function Disclaimer({ text = 'This plan is a general guide approved by your coach. It is not medical advice.' }) {
  return <p className="rounded-[14px] bg-chalk px-3.5 py-2.5 text-[13px] text-steel">{text}</p>;
}

const STATUS_TONES = {
  approved: 'bg-[#E3F5EC] text-plate-green',
  active: 'bg-[#E3F5EC] text-plate-green',
  sent: 'bg-[#E3F5EC] text-plate-green',
  draft: 'bg-plate-yellow/20 text-plate-yellow-dark',
  waiting: 'bg-plate-yellow/20 text-plate-yellow-dark',
  pending: 'bg-plate-yellow/20 text-plate-yellow-dark',
  frozen: 'bg-brand-soft text-brand',
  rejected: 'bg-plate-red/10 text-[#a3372d]',
  expired: 'bg-plate-red/10 text-[#a3372d]',
  failed: 'bg-plate-red/10 text-[#a3372d]',
  superseded: 'bg-chalk-2 text-steel',
  none: 'bg-chalk-2 text-steel',
};
export function StatusPill({ status, children }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[12.5px] font-bold capitalize leading-none ${STATUS_TONES[status] || 'bg-chalk-2 text-steel'}`}>
      {children || status}
    </span>
  );
}

const RISK = {
  high: { label: 'High', cls: 'bg-plate-red text-white' },
  medium: { label: 'Medium', cls: 'bg-pop text-ink' },
  low: { label: 'Low', cls: 'bg-[#E3F5EC] text-plate-green' },
  not_scored: { label: 'New', cls: 'bg-chalk-2 text-steel' },
};
export function RiskBadge({ level, score }) {
  const r = RISK[level] || RISK.not_scored;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-bold leading-none ${r.cls}`}>
      {r.label}
      {score !== undefined && level !== 'not_scored' && <span className="num text-[14px]">{score}</span>}
    </span>
  );
}

export function Modal({ open, onClose, title, children, footer, wide = false }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.activeElement;
    ref.current?.querySelector('input, textarea, select, button')?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={`max-h-[92vh] w-full overflow-auto rounded-t-[28px] bg-paper shadow-xl sm:rounded-[28px] ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}>
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-chalk-2 sm:hidden" aria-hidden="true" />
        <div className="sticky top-0 z-10 flex items-center justify-between bg-paper/95 px-5 py-4 backdrop-blur">
          <h2 className="text-[22px] font-extrabold leading-none tracking-[-0.02em]">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-full bg-chalk p-2 text-ink hover:bg-brand-soft hover:text-brand" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-5 py-5">{children}</div>
        {footer && <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-chalk-2 bg-paper/95 px-5 py-4 backdrop-blur">{footer}</div>}
      </div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div role="tablist" className="inline-flex max-w-full gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          type="button"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors ${value === t.value ? 'bg-ink text-white' : 'bg-chalk-2 text-ink hover:bg-brand-soft'}`}
        >
          {t.label}
          {t.count !== undefined && <span className="num ml-1.5 text-[15px]">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Pagination({ page, pages, onPage }) {
  if (!pages || pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-steel">
      <span>
        Page {page} of {pages}
      </span>
      <div className="flex gap-2">
        <button type="button" className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        <button type="button" className="btn-ghost btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}

// ---------- Toasts ----------
const ToastContext = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, tone = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setItems((xs) => [...xs, { id, message, tone }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 4200);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`pop-in pointer-events-auto flex max-w-md items-center gap-2.5 rounded-full px-5 py-3 text-[15px] font-semibold shadow-lg ${t.tone === 'error' ? 'bg-plate-red text-white' : 'bg-ink text-white'}`}>
            {t.tone === 'error' ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-[18px] w-[18px] shrink-0 text-pop" />}
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);

export function Stat({ label, value, sub, tone, icon: Icon }) {
  return (
    <div className="panel px-4 py-4 sm:px-5">
      <p className="flex items-center gap-2 text-[13px] font-semibold text-steel">
        {Icon && (
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-soft text-brand">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
        {label}
      </p>
      <p className={`num mt-2 text-[32px] font-extrabold leading-none ${tone || 'text-ink'}`}>{value}</p>
      {sub && <p className="mt-1.5 text-[13px] text-steel">{sub}</p>}
    </div>
  );
}

export function Avatar({ name, url, size = 'h-10 w-10' }) {
  if (url) return <img src={url} alt="" aria-hidden="true" className={`${size} rounded-full object-cover`} />;
  const letters = name
    ?.split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
  return <span className={`${size} inline-flex shrink-0 items-center justify-center rounded-full bg-brand text-[14px] font-bold text-white`} aria-hidden="true">{letters}</span>;
}

/** A table that turns into labelled cards on phones. Labels come from the header cells. */
export function StackTable({ className = '', children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const t = ref.current;
    if (!t) return;
    const heads = [...t.querySelectorAll('thead th')].map((th) => th.textContent.trim());
    t.querySelectorAll('tbody tr').forEach((tr) => {
      [...tr.children].forEach((td, i) => {
        if (heads[i]) td.setAttribute('data-label', heads[i]);
        else td.removeAttribute('data-label');
      });
    });
  });
  return (
    <table ref={ref} className={`table-base stack ${className}`}>
      {children}
    </table>
  );
}
