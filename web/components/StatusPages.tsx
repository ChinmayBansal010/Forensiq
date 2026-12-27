import React, { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowRight, Compass, LockKeyhole, RefreshCw, ShieldAlert } from "lucide-react";

type StatusPageProps = {
  title?: string;
  message?: string;
  onRetry?: () => void;
};

const StatusLayout: React.FC<{ children: React.ReactNode; code: string; label: string }> = ({ children, code, label }) => (
  <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080f1b] px-5 py-24 text-slate-100">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.12]" style={{ backgroundImage: "radial-gradient(#7da5d5 0.7px, transparent 0.7px)", backgroundSize: "7px 7px" }} />
    <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-blue-400/10" />
    <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[25rem] w-[25rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-blue-400/10" />
    <section className="relative z-10 w-full max-w-2xl text-center">
      <div className="mx-auto mb-7 flex h-14 w-14 items-center justify-center rounded-xl border border-blue-400/30 bg-[#122743] text-blue-300">
        <Compass size={25} strokeWidth={1.7} />
      </div>
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.24em] text-blue-300">{label}</p>
      <div className="mb-5 select-none font-mono text-[clamp(5rem,18vw,10rem)] font-semibold leading-none tracking-[-0.09em] text-[#dceaff]">
        {code}
      </div>
      {children}
      <div className="mx-auto mt-10 flex flex-wrap justify-center gap-3">
        <Link to="/dashboard" className="inline-flex items-center gap-2 rounded-md border border-blue-500 bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500">
          Go to dashboard <ArrowRight size={16} />
        </Link>
        <button onClick={() => window.history.back()} className="inline-flex items-center gap-2 rounded-md border border-[#344b68] bg-[#14243a] px-5 py-3 text-sm font-medium text-slate-200 transition-colors hover:border-blue-400 hover:bg-[#1a304d]">
          <ArrowLeft size={16} /> Go back
        </button>
      </div>
      <p className="mt-12 text-xs tracking-wide text-slate-600">FORENSIQ <span className="px-2 text-slate-700">/</span> VIDEO RECONSTRUCTION WORKSPACE</p>
    </section>
  </main>
);

export const NotFoundPage: React.FC = () => (
  <StatusLayout code="404" label="Route not found">
    <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">This page does not exist.</h1>
    <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-400">The address may be incorrect, or the page may have moved. Check the URL or return to your workspace.</p>
  </StatusLayout>
);

export const AccessDeniedPage: React.FC = () => (
  <StatusLayout code="403" label="Access restricted">
    <div className="mb-3 flex items-center justify-center gap-2 text-amber-300"><LockKeyhole size={17} /><span className="text-xs font-semibold uppercase tracking-widest">Permission required</span></div>
    <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">You cannot access this page.</h1>
    <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-400">Your current account does not have permission to view this resource. If you believe this is a mistake, contact the workspace administrator.</p>
  </StatusLayout>
);

export const ErrorPage: React.FC<StatusPageProps> = ({ title = "Something went wrong.", message = "The page could not be loaded. Try again. If the problem continues, return to your dashboard.", onRetry }) => (
  <StatusLayout code="500" label="Application error">
    <div className="mb-3 flex items-center justify-center gap-2 text-rose-300"><AlertTriangle size={17} /><span className="text-xs font-semibold uppercase tracking-widest">Unexpected error</span></div>
    <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">{title}</h1>
    <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-400">{message}</p>
    {onRetry && <button onClick={onRetry} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-blue-300 hover:text-blue-200"><RefreshCw size={15} /> Try again</button>}
  </StatusLayout>
);

export const LoadingScreen: React.FC<{ message?: string }> = ({ message = "Preparing your workspace" }) => (
  <main role="status" aria-live="polite" className="flex min-h-screen items-center justify-center bg-[#080f1b] px-6 text-slate-200">
    <div className="text-center">
      <div className="relative mx-auto mb-6 h-12 w-12">
        <div className="absolute inset-0 rounded-full border-2 border-[#263d5b]" />
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-blue-400" />
        <div className="absolute inset-3 rounded-full bg-blue-500/20" />
      </div>
      <p className="text-sm font-medium">{message}</p>
      <p className="mt-2 text-xs text-slate-500">This should only take a moment.</p>
    </div>
  </main>
);

export const EmptyState: React.FC<{ title: string; message: string; actionLabel?: string; onAction?: () => void }> = ({ title, message, actionLabel, onAction }) => (
  <div className="flex min-h-64 flex-col items-center justify-center rounded-lg border border-dashed border-[#34506f] bg-[#0e1b2c] px-6 py-12 text-center">
    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-[#34577f] bg-[#142b47] text-blue-300"><ShieldAlert size={21} /></div>
    <h2 className="text-lg font-semibold text-slate-100">{title}</h2>
    <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">{message}</p>
    {actionLabel && onAction && <button onClick={onAction} className="mt-5 rounded-md border border-blue-500 bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500">{actionLabel}</button>}
  </div>
);

export default NotFoundPage;
