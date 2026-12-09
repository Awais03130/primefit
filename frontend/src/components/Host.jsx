import { HOST } from '../assets/art.js';

export const HOST_NAME = 'Gymly';
export const HOST_ROLE = 'Gymly, your gym buddy';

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
        <p className="font-display text-[16.5px] font-bold leading-snug text-ink sm:text-[18px]">{children}</p>
      </div>
    </div>
  );
}

/**
 * The guide's big moment: a white bubble with his name, and the full illustration under it.
 * Sits on the blue surface on welcome and success screens.
 */
export function HostStage({ children, pose = 'welcome', className = '', imgClass = 'w-[78%] max-w-[360px]' }) {
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="bubble-in relative w-full max-w-[420px] rounded-[26px] bg-paper px-5 py-4 text-left shadow-[0_18px_40px_-20px_rgba(0,0,0,0.5)]">
        <p className="text-[13px] font-semibold text-brand">{HOST_ROLE}</p>
        <p className="mt-0.5 font-display text-[21px] font-bold leading-[1.18] tracking-[-0.01em] text-ink sm:text-[24px]">{children}</p>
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
