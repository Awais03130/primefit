import { Children, useEffect, useRef, useState } from 'react';
import { HOST } from '../assets/art.js';

export const HOST_NAME = 'Gymly';
export const HOST_ROLE = 'Gymly, your gym buddy';

const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Gymly "types" his message: three dots for a moment, then the words appear letter by letter.
 * Starts when the bubble scrolls into view. The full text is laid out invisibly first, so the
 * bubble never changes size, and screen readers get the whole sentence at once.
 * Non-text children (links, bold) are shown straight away.
 */
export function TypeText({ children }) {
  const parts = Children.toArray(children);
  const isText = parts.length > 0 && parts.every((c) => typeof c === 'string' || typeof c === 'number');
  const text = isText ? parts.join('') : '';
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? text.length : -1));

  useEffect(() => {
    setShown(prefersReducedMotion() ? text.length : -1);
    setSeen(false);
  }, [text]);

  useEffect(() => {
    if (!isText || seen) return undefined;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return undefined;
    }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setSeen(true);
        io.disconnect();
      }
    }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, [isText, seen, text]);

  useEffect(() => {
    if (!isText || !seen || shown >= text.length) return undefined;
    // Dots for a moment, then type. Long messages type faster so none takes much over 1.5 s.
    const step = Math.max(12, Math.min(28, 1500 / Math.max(text.length, 1)));
    const t = setTimeout(() => setShown((n) => (n < 0 ? 0 : Math.min(text.length, n + 1))), shown < 0 ? 520 : step);
    return () => clearTimeout(t);
  }, [isText, seen, shown, text]);

  if (!isText) return children;
  const typing = shown < text.length;
  return (
    <span ref={ref} className="relative block">
      <span className="sr-only">{text}</span>
      <span className="invisible" aria-hidden="true">{text}</span>
      <span className="absolute inset-0" aria-hidden="true">
        {shown < 0 ? (
          <span className="inline-flex h-[1.3em] items-center gap-1 align-middle">
            <span className="typing-dot h-1.5 w-1.5 rounded-full bg-current opacity-60" />
            <span className="typing-dot h-1.5 w-1.5 rounded-full bg-current opacity-60" style={{ animationDelay: '150ms' }} />
            <span className="typing-dot h-1.5 w-1.5 rounded-full bg-current opacity-60" style={{ animationDelay: '300ms' }} />
          </span>
        ) : (
          <>
            {text.slice(0, shown)}
            {typing && <span className="demo-caret ml-px inline-block h-[0.95em] w-[2px] translate-y-[0.12em] bg-brand" />}
          </>
        )}
      </span>
    </span>
  );
}

/**
 * The guide talking in a flow: a small cut-out of Gymly and a lavender bubble.
 * Used at the top of sign-up steps and as the intro on member pages.
 */
export function HostSays({ children, pose = 'avatar', className = '', size = 'md' }) {
  const img = size === 'sm' ? 'h-14 w-14' : 'h-[68px] w-[68px] sm:h-20 sm:w-20';
  return (
    <div className={`flex items-start gap-2.5 ${className}`}>
      <img src={HOST[pose]} alt="" className={`${img} shrink-0 select-none object-cover object-top`} />
      <div className="bubble-in relative min-w-0 rounded-[22px] bg-brand-soft px-4 py-3 sm:px-5 sm:py-3.5">
        <span className="absolute -left-[7px] top-6 h-0 w-0 border-y-[8px] border-r-[9px] border-y-transparent border-r-brand-soft" aria-hidden="true" />
        <p className="font-display text-[16.5px] font-bold leading-snug text-ink [overflow-wrap:anywhere] sm:text-[18px]">
          <TypeText>{children}</TypeText>
        </p>
      </div>
    </div>
  );
}

/**
 * The guide's big moment: a white bubble with his name, and the full illustration under it.
 * Sits on the blue surface on welcome and success screens.
 */
export function HostStage({ children, pose = 'welcome', className = '', imgClass = 'w-[78%] max-w-[360px]', style }) {
  return (
    <div className={`flex flex-col items-center ${className}`} style={style}>
      <div className="bubble-in relative w-full max-w-[420px] rounded-[26px] bg-paper px-5 py-4 text-left shadow-[0_18px_40px_-20px_rgba(0,0,0,0.5)]">
        <p className="text-[13px] font-semibold text-brand">{HOST_ROLE}</p>
        <p className="mt-0.5 font-display text-[21px] font-bold leading-[1.18] tracking-[-0.01em] text-ink [overflow-wrap:anywhere] sm:text-[24px]">
          <TypeText>{children}</TypeText>
        </p>
        <span className="absolute -bottom-[13px] left-1/2 h-0 w-0 -translate-x-1/2 border-x-[13px] border-t-[14px] border-x-transparent border-t-paper" aria-hidden="true" />
      </div>
      <img src={HOST[pose]} alt="" className={`mt-4 select-none ${imgClass}`} />
    </div>
  );
}

/** Progress dashes for multi-step flows, like a story bar. */
export function StepDashes({ step, total }) {
  return (
    <div className="flex items-center gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step} aria-label={`Step ${step} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-[5px] w-7 rounded-full transition-colors sm:w-9 ${i < step ? 'bg-brand' : 'bg-chalk-2'}`} />
      ))}
    </div>
  );
}
