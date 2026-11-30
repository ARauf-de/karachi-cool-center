import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Check, Mail, RotateCw, Clock } from "lucide-react";
import AuthShell, { FormError } from "../../components/layout/AuthShell";
import OtpInput from "../../components/ui/OtpInput";
import Button from "../../components/ui/Button";
import { authApi } from "../../services/authApi";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

const KEY = "pending-verification-email";
const mask = (e) => e.replace(/(.{2}).+(@.+)/, "$1•••$2");

export default function VerifyOtp() {
  const loc = useLocation();
  const nav = useNavigate();
  const toast = useToast();
  const { setUser } = useAuth();
  const email = loc.state?.email || sessionStorage.getItem(KEY) || "";
  const isLogin = loc.state?.mode === "login"; // second step of signing in (not a new account)
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null); // { pendingApproval, user }
  const [cooldown, setCooldown] = useState(loc.state?.resendAfter ?? 0);
  const [resending, setResending] = useState(false);
  const sentOnce = useRef(false);

  useEffect(() => { if (email) sessionStorage.setItem(KEY, email); }, [email]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const resend = useCallback(async (silent) => {
    setResending(true); setError("");
    try {
      const d = await authApi.resendOtp(email);
      setCooldown(d?.resendAfterSeconds ?? 60); setOtp("");
      if (!silent) toast.success("A new code is on its way.");
    } catch (err) {
      if (err.data?.retryAfter) setCooldown(err.data.retryAfter);
      setError(err.message);
    } finally { setResending(false); }
  }, [email, toast]);

  // Arrived from "login needs verification": no code has been requested in this session yet.
  useEffect(() => {
    if (loc.state?.sendNow && email && !sentOnce.current) { sentOnce.current = true; resend(true); }
  }, [loc.state, email, resend]);

  const verify = async (code) => {
    if (busy) return;
    setBusy(true); setError(""); setInvalid(false);
    try {
      if (isLogin) {
        const d = await authApi.verifyLoginOtp(email, code);
        sessionStorage.removeItem(KEY);
        toast.success(`Welcome back, ${d.user.fullname.split(" ")[0]}`);
        setUser(d.user); nav("/dashboard", { replace: true });
        return;
      }
      const d = await authApi.verifyOtp(email, code);
      sessionStorage.removeItem(KEY);
      setResult(d);
      if (!d.pendingApproval) {
        setTimeout(() => { setUser(d.user); nav("/dashboard", { replace: true }); }, 1900);
      }
    } catch (err) {
      setInvalid(true); setError(err.message); setOtp("");
      setTimeout(() => setInvalid(false), 600);
    } finally { setBusy(false); }
  };

  if (!email) return <Navigate to="/register" replace />;

  if (result) {
    return (
      <AuthShell title={result.pendingApproval ? "Email verified" : "You’re in"}>
        <div className="flex flex-col items-center py-4 text-center" role="status">
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 240, damping: 14 }} className="relative grid h-24 w-24 place-items-center rounded-full bg-emerald-400/15 ring-8 ring-emerald-400/10">
            <svg viewBox="0 0 52 52" className="h-12 w-12" fill="none" stroke="#34d399" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
              <motion.path d="M14 27l8 8 16-17" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.25, duration: 0.5 }} />
            </svg>
          </motion.div>
          <p className="mt-6 text-lg font-bold text-white">Email verified successfully</p>
          {result.pendingApproval ? (
            <>
              <p className="mt-2 text-sm text-white/60">An admin must approve your account before you can sign in.</p>
              <Button as={Link} to="/login" className="mt-6">Go to sign in</Button>
            </>
          ) : <p className="mt-2 text-sm text-white/60">Taking you to the dashboard…</p>}
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={isLogin ? "Enter login code" : "Verify your email"} subtitle={<span className="inline-flex items-center gap-1.5"><Mail className="h-4 w-4 text-frost-300" />Code sent to <b className="text-white">{mask(email)}</b></span>}
      footer={isLogin ? <Link to="/login" className="hover:text-white">Back to sign in</Link> : <Link to="/register" className="hover:text-white">Wrong email? Start over</Link>}>
      <div className="space-y-5">
        <OtpInput value={otp} onChange={setOtp} onComplete={verify} disabled={busy} invalid={invalid} />
        <FormError>{error}</FormError>
        <Button size="lg" loading={busy} disabled={otp.length < 6} onClick={() => verify(otp)} className="w-full">{isLogin ? "Sign in" : "Verify email"}</Button>
        <div className="flex items-center justify-between text-sm">
          <span className="inline-flex items-center gap-1.5 text-white/50"><Clock className="h-4 w-4" />{cooldown > 0 ? `Resend in ${cooldown}s` : "Didn’t get it?"}</span>
          <button onClick={() => resend(false)} disabled={cooldown > 0 || resending} className="inline-flex items-center gap-1.5 font-semibold text-frost-300 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-40">
            <RotateCw className={`h-4 w-4 ${resending ? "animate-spin" : ""}`} />Resend code
          </button>
        </div>
        <p className="text-center text-xs text-white/35">The code expires in 10 minutes. 5 wrong attempts invalidate it.</p>
      </div>
    </AuthShell>
  );
}
