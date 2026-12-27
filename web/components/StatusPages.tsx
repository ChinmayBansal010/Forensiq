import React from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowLeft, ArrowRight, BadgeCheck, CircleAlert, Compass, Fingerprint, LockKeyhole, Radar, RefreshCw, ScanLine, ShieldX, WifiOff } from "lucide-react";

type ErrorPageProps = { title?: string; message?: string; onRetry?: () => void };

const PageActions: React.FC<{ secondaryLabel?: string }> = ({ secondaryLabel = "Go back" }) => (
  <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
    <Link to="/dashboard" className="inline-flex items-center gap-2 rounded-lg bg-[#17875a] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-950/40 transition hover:bg-[#20a66e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#65d7a6]">
      Open workspace <ArrowRight size={16} />
    </Link>
    <button onClick={() => window.history.back()} className="inline-flex items-center gap-2 rounded-lg border border-[#304438] bg-[#111b14]/80 px-5 py-3 text-sm font-medium text-[#c8d6c9] transition hover:border-slate-500 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#65d7a6]">
      <ArrowLeft size={16} /> {secondaryLabel}
    </button>
  </div>
);

const BrandMark = () => <Link to="/" aria-label="Forensiq home" className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.22em] text-[#a7b8a9] hover:text-white"><span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#347b59]/30 bg-[#163b29] text-[#65d7a6]"><ScanLine size={16}/></span> FORENSIQ <span className="font-normal tracking-[0.12em] text-[#718477]">/ WORKSPACE</span></Link>;

export const NotFoundPage: React.FC = () => (
  <main className="relative isolate flex min-h-screen items-center overflow-hidden bg-[#080f0c] px-6 py-16 text-white">
    <div className="pointer-events-none absolute inset-0 opacity-25" style={{backgroundImage:"linear-gradient(rgba(89,142,105,.13) 1px,transparent 1px),linear-gradient(90deg,rgba(89,142,105,.13) 1px,transparent 1px)",backgroundSize:"56px 56px",maskImage:"linear-gradient(to right,black,transparent 85%)"}}/>
    <div className="pointer-events-none absolute -right-28 top-1/2 h-[34rem] w-[34rem] -translate-y-1/2 rounded-full border border-[#347b59]/10"/>
    <div className="pointer-events-none absolute -right-8 top-1/2 h-[25rem] w-[25rem] -translate-y-1/2 rounded-full border border-[#347b59]/10"/>
    <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 lg:grid-cols-[1fr_1fr]">
      <section className="order-2 lg:order-1">
        <BrandMark/>
        <p className="mt-16 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.24em] text-[#65d7a6]"><Compass size={15}/> Navigation anomaly / 01</p>
        <h1 className="mt-5 text-5xl font-semibold leading-[1.02] tracking-[-.055em] sm:text-7xl">Lost in the<br/><span className="text-[#65d7a6]">reconstruction?</span></h1>
        <p className="mt-6 max-w-lg text-base leading-7 text-[#a7b8a9]">We searched this route, but there is no page at this address. Check the URL or head back to your workspace.</p>
        <PageActions secondaryLabel="Previous page"/>
        <p className="mt-12 text-xs text-[#718477]">ERROR CODE <span className="ml-2 font-mono text-[#65d7a6]">404 · ROUTE_NOT_FOUND</span></p>
      </section>
      <section aria-hidden="true" className="order-1 flex min-h-[340px] items-center justify-center lg:order-2">
        <div className="relative flex aspect-square w-full max-w-[420px] items-center justify-center">
          <div className="absolute inset-5 animate-[spin_38s_linear_infinite] rounded-full border border-dashed border-[#347b59]/25"/>
          <div className="absolute inset-14 rounded-full border border-[#347b59]/20"/>
          <div className="absolute inset-[5.5rem] animate-pulse rounded-full bg-[#173b29]/50 blur-2xl"/>
          <div className="relative flex h-56 w-56 flex-col items-center justify-center rounded-full border border-[#347b59]/20 bg-[#102019]/90 shadow-[0_0_90px_rgba(20,184,110,.10)]">
            <Radar size={54} strokeWidth={1} className="text-[#65d7a6]"/>
            <span className="mt-4 font-mono text-6xl font-semibold tracking-[-.08em] text-white">404</span>
            <span className="mt-2 text-[9px] uppercase tracking-[.28em] text-[#879b8b]">Signal not found</span>
          </div>
          <span className="absolute right-[16%] top-[18%] h-2 w-2 animate-ping rounded-full bg-[#9be8c3]"/>
          <span className="absolute bottom-[19%] left-[15%] h-2 w-2 rounded-full bg-[#65d7a6] shadow-[0_0_16px_4px_rgba(59,130,246,.45)]"/>
          <span className="absolute right-[12%] bottom-[30%] font-mono text-[10px] text-[#718477]">X: -- / Y: --</span>
        </div>
      </section>
    </div>
  </main>
);

export const AccessDeniedPage: React.FC = () => (
  <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0d100d] px-5 py-16 text-white">
    <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-rose-500 to-transparent"/>
    <div className="pointer-events-none absolute -left-40 top-1/3 h-96 w-96 rounded-full bg-rose-950/20 blur-3xl"/>
    <div className="relative w-full max-w-3xl">
      <div className="mb-8 flex items-center justify-between"><BrandMark/><span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 font-mono text-[10px] tracking-widest text-rose-300">SECURITY GATE</span></div>
      <div className="overflow-hidden rounded-2xl border border-[#59303a] bg-[#171b15] shadow-[0_30px_100px_rgba(0,0,0,.4)]">
        <div className="flex items-center gap-2 border-b border-[#442832] bg-[#20251b] px-6 py-4"><span className="h-2 w-2 rounded-full bg-rose-500"/><span className="text-xs font-semibold uppercase tracking-[.2em] text-rose-200">Access control / Request blocked</span></div>
        <div className="grid gap-8 p-7 sm:grid-cols-[170px_1fr] sm:p-10">
          <div className="flex items-start justify-center">
            <div className="relative flex h-36 w-36 items-center justify-center rounded-full border border-rose-400/30 bg-rose-500/[.07]">
              <div className="absolute inset-2 animate-pulse rounded-full border border-dashed border-rose-400/30"/>
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-rose-400/30 bg-[#30251a] text-rose-300"><LockKeyhole size={35} strokeWidth={1.4}/></div>
            </div>
          </div>
          <div>
            <p className="font-mono text-sm tracking-[.22em] text-rose-300">403 / FORBIDDEN</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">This area is restricted.</h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-[#a7b8a9]">Your current account is not allowed to view this resource. Nothing has been changed. If you need access, ask the workspace administrator to review your permissions.</p>
            <div className="mt-7 grid gap-3 rounded-xl border border-[#49303a] bg-[#11150f] p-4 text-xs sm:grid-cols-2">
              <div className="flex items-center gap-2 text-[#a7b8a9]"><ShieldX size={15} className="text-rose-300"/> Permission check <span className="ml-auto font-mono text-rose-300">DENIED</span></div>
              <div className="flex items-center gap-2 text-[#a7b8a9]"><Fingerprint size={15} className="text-rose-300"/> Identity <span className="ml-auto font-mono text-[#c8d6c9]">RECOGNISED</span></div>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#442832] bg-[#151910] px-6 py-5"><span className="text-xs text-[#718477]">Reference: ACCESS_POLICY_BLOCK</span><div className="flex gap-3"><Link to="/dashboard" className="rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-500">Return to workspace</Link><button onClick={()=>window.history.back()} className="rounded-lg border border-[#304438] px-4 py-2.5 text-sm text-[#c8d6c9] hover:border-slate-500">Go back</button></div></div>
      </div>
      <p className="mt-6 text-center text-[10px] tracking-[.2em] text-[#52675a]">FORENSIQ SECURITY • ACCESS IS CONTROLLED BY YOUR WORKSPACE ROLE</p>
    </div>
  </main>
);

export const ErrorPage: React.FC<ErrorPageProps> = ({title="We hit an unexpected error.",message="The application could not complete this request. Retry once. If it happens again, return to your workspace and try a different action.",onRetry}) => (
  <main className="relative min-h-screen overflow-hidden bg-[#0b120e] px-5 py-12 text-white">
    <div className="mx-auto flex min-h-[calc(100vh-6rem)] max-w-6xl flex-col">
      <div className="flex items-center justify-between"><BrandMark/><span className="font-mono text-[10px] tracking-widest text-[#718477]">SYSTEM STATUS / DEGRADED</span></div>
      <div className="my-auto grid items-center gap-12 py-16 lg:grid-cols-[1.1fr_.9fr]">
        <section>
          <div className="inline-flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-amber-300"><CircleAlert size={15}/> Runtime exception</div>
          <h1 className="mt-7 text-4xl font-semibold leading-tight tracking-[-.04em] sm:text-6xl">{title}</h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-[#a7b8a9]">{message}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {onRetry && <button onClick={onRetry} className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-3 text-sm font-bold text-[#201608] transition hover:bg-amber-400"><RefreshCw size={16}/> Retry operation</button>}
            <Link to="/dashboard" className="inline-flex items-center gap-2 rounded-lg border border-[#304438] bg-[#111b14] px-5 py-3 text-sm font-semibold text-slate-200 hover:border-slate-500"><ArrowRight size={16}/> Open dashboard</Link>
          </div>
        </section>
        <section className="rounded-2xl border border-[#34404d] bg-[#142018] p-6 shadow-2xl sm:p-8">
          <div className="flex items-center justify-between border-b border-[#26382d] pb-5"><div className="flex items-center gap-2 text-sm font-semibold"><Activity size={17} className="text-amber-300"/> Diagnostic snapshot</div><span className="rounded bg-amber-500/10 px-2 py-1 font-mono text-[9px] text-amber-300">ATTENTION</span></div>
          <div className="my-8 flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-400/10 text-amber-300"><WifiOff size={25}/></div><div><p className="font-mono text-3xl font-semibold tracking-tight">500</p><p className="mt-1 text-xs text-[#879b8b]">Internal application error</p></div></div>
          <div className="space-y-4 font-mono text-xs">
            <div className="flex justify-between gap-4"><span className="text-[#879b8b]">REQUEST</span><span className="text-[#c8d6c9]">NOT COMPLETED</span></div>
            <div className="h-px bg-[#19271d]"/>
            <div className="flex justify-between gap-4"><span className="text-[#879b8b]">WORKSPACE</span><span className="text-emerald-300">AVAILABLE</span></div>
            <div className="h-px bg-[#19271d]"/>
            <div className="flex justify-between gap-4"><span className="text-[#879b8b]">NEXT STEP</span><span className="text-amber-300">RETRY / RETURN</span></div>
          </div>
          <p className="mt-7 rounded-lg bg-[#0d1711] p-3 text-xs leading-5 text-[#879b8b]">No project data was intentionally removed by this error screen. Retry the action or return to the dashboard.</p>
        </section>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#26382d] pt-5 text-[10px] tracking-widest text-[#718477]"><span>FORENSIQ / SYSTEM RECOVERY</span><span>ERROR CODE 500 · INTERNAL_ERROR</span></div>
    </div>
  </main>
);

export const LoadingScreen: React.FC<{message?:string}> = ({message="Preparing your workspace"}) => (
  <main role="status" aria-live="polite" className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#08120d] px-6 text-white">
    <div className="absolute inset-0 opacity-20" style={{backgroundImage:"linear-gradient(rgba(76,124,180,.15) 1px,transparent 1px),linear-gradient(90deg,rgba(76,124,180,.15) 1px,transparent 1px)",backgroundSize:"48px 48px"}}/>
    <div className="relative w-full max-w-md text-center">
      <div className="relative mx-auto mb-9 h-28 w-28">
        <div className="absolute inset-0 animate-[spin_7s_linear_infinite] rounded-full border border-dashed border-[#347b59]/40"/>
        <div className="absolute inset-3 animate-[spin_5s_linear_infinite_reverse] rounded-full border border-[#9be8c3]/25"/>
        <div className="absolute inset-7 flex items-center justify-center rounded-2xl border border-[#347b59]/30 bg-[#14271b] text-[#9be8c3] shadow-[0_0_55px_rgba(20,184,110,.16)]"><ScanLine size={30}/></div>
      </div>
      <p className="text-xs font-semibold uppercase tracking-[.28em] text-[#65d7a6]">Forensiq / Initialising</p>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">{message}</h1>
      <p className="mt-3 text-sm text-[#879b8b]">Establishing a secure session and loading workspace data.</p>
      <div className="mx-auto mt-8 h-1.5 max-w-xs overflow-hidden rounded-full bg-[#19271d]"><div className="h-full w-1/3 animate-[loadingbar_1.6s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-[#16865b] to-[#69d7a4]"/></div>
      <style>{'@keyframes loadingbar{0%{transform:translateX(-110%)}100%{transform:translateX(330%)}}'}</style>
    </div>
  </main>
);

export const EmptyState: React.FC<{title:string;message:string;actionLabel?:string;onAction?:()=>void}> = ({title,message,actionLabel,onAction}) => (
  <div className="relative flex min-h-[340px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#29445f] bg-[#0d1927] px-6 py-12 text-center">
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/70 to-transparent"/>
    <div className="relative mb-6 flex h-24 w-24 items-center justify-center rounded-2xl border border-[#347b59]/25 bg-[#122943] text-[#65d7a6]">
      <div className="absolute -inset-3 animate-pulse rounded-[1.5rem] border border-[#347b59]/10"/>
      <ScanLine size={38} strokeWidth={1.3}/>
    </div>
    <p className="text-[10px] font-semibold uppercase tracking-[.25em] text-[#65d7a6]">Workspace / No records</p>
    <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white">{title}</h2>
    <p className="mt-2 max-w-md text-sm leading-6 text-[#a7b8a9]">{message}</p>
    {actionLabel && onAction && <button onClick={onAction} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#17875a] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#17875a]"><BadgeCheck size={16}/>{actionLabel}</button>}
  </div>
);

export default NotFoundPage;
