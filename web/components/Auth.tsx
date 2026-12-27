import React, { useEffect, useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { auth } from "../firebase";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";

const Auth: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setIsLogin(params.get("mode") !== "signup");
  }, [params]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }

    if (!isLogin && password.length < 6) {
      setError("Use at least 6 characters for your password.");
      return;
    }

    setLoading(true);
    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        navigate("/dashboard");
      } else {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
        navigate("/auth?mode=login");
      }
    } catch (err: any) {
      if (err.code === "auth/invalid-email") setError("Enter a valid email address.");
      else if (err.code === "auth/user-not-found") setError("We couldn't find an account with that email.");
      else if (err.code === "auth/wrong-password" || err.code === "auth/invalid-credential") setError("The email or password is incorrect.");
      else if (err.code === "auth/email-already-in-use") setError("An account with this email already exists.");
      else if (err.code === "auth/too-many-requests") setError("Too many attempts. Wait a little before trying again.");
      else if (err.code === "auth/network-request-failed") setError("Could not reach the sign-in service. Check your connection and try again.");
      else setError("We couldn't complete that request. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const fieldClass = "w-full rounded-md border border-[#34445c] bg-[#0d1726] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition-colors focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15";

  return (
    <main className="min-h-screen bg-[#080f1b] px-5 pb-16 pt-28 text-slate-100">
      <div className="mx-auto grid min-h-[calc(100vh-11rem)] max-w-6xl items-center gap-12 md:grid-cols-[1fr_440px]">
        <section className="hidden md:block">
          <div className="mb-6 flex items-center gap-3"><span className="h-px w-8 bg-blue-500" /><p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-300">Forensiq / Workspace access</p></div>
          <h1 className="max-w-xl text-5xl font-semibold leading-[1.12] tracking-tight text-white">Turn video into <span className="text-blue-400">3D scenes.</span></h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-slate-400">Sign in to manage your videos, review reconstructed scenes, and view depth results.</p>
          <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 border-t border-[#26364d] pt-5 text-xs font-medium uppercase tracking-wide text-slate-500"><span>COLMAP</span><span>Gaussian Splatting</span><span>Depth Anything V2</span></div>
        </section>

        <section className="w-full rounded-lg border border-[#26364d] border-t-2 border-t-blue-500 bg-[#101a2a] p-7 shadow-[0_18px_55px_rgba(0,0,0,0.22)] sm:p-9">
          <div className="mb-8">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-blue-300">{isLogin ? "Account access" : "New account"}</p>
            <h2 className="text-2xl font-semibold tracking-tight text-white">{isLogin ? "Sign in" : "Create your account"}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">{isLogin ? "Sign in to manage your reconstructions." : "Create an account to upload videos and review reconstructed scenes."}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="auth-email" className="mb-2 block text-sm font-medium text-slate-300">Email address</label>
              <input id="auth-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" className={fieldClass} />
            </div>

            <div>
              <label htmlFor="auth-password" className="mb-2 block text-sm font-medium text-slate-300">Password</label>
              <div className="relative">
                <input id="auth-password" type={showPassword ? "text" : "password"} autoComplete={isLogin ? "current-password" : "new-password"} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" className={fieldClass + " pr-12"} />
                <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 flex items-center px-4 text-slate-500 transition-colors hover:text-blue-300">
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {!isLogin && password.length > 0 && password.length < 6 && <p className="mt-2 text-xs text-amber-400">Use at least 6 characters.</p>}
            </div>

            {error && <p role="alert" className="rounded-md border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm text-red-300">{error}</p>}

            <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-md border border-blue-500 bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:border-blue-400 hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60">
              {loading && <Loader2 size={17} className="animate-spin" />}
              {loading ? (isLogin ? "Signing in..." : "Creating account...") : isLogin ? "Sign in" : "Create account"}
            </button>
          </form>

          <div className="mt-7 border-t border-slate-800 pt-6 text-center text-sm text-slate-400">
            {isLogin ? "Don't have an account?" : "Already have an account?"}
            <button type="button" onClick={() => navigate(isLogin ? "/auth?mode=signup" : "/auth?mode=login")} className="ml-2 font-semibold text-blue-300 underline decoration-blue-700 underline-offset-4 transition-colors hover:text-blue-200">
              {isLogin ? "Create account" : "Sign in"}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
};

export default Auth;
