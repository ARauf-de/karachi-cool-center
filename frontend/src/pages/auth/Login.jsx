import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, LogIn } from "lucide-react";
import AuthShell, { FormError } from "../../components/layout/AuthShell";
import { FloatField } from "../../components/ui/Field";
import Button from "../../components/ui/Button";
import Captcha from "../../components/ui/Captcha";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

export default function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const loc = useLocation();
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(() => {
    try { if (sessionStorage.getItem("shop:idle-out")) { sessionStorage.removeItem("shop:idle-out"); return "You were signed out after 30 minutes without activity. Please sign in again."; } } catch { /* ignore */ }
    return "";
  });
  const [cap, setCap] = useState({ token: "", answer: "" });
  const [capKey, setCapKey] = useState(0); // a new picture after every attempt: each one works only once

  const submit = async (e) => {
    e.preventDefault();
    if (!id.trim() || !pw) return setError("Enter your email/username and password");
    if (cap.answer.length < 5) return setError("Type the 5 letters/numbers from the picture");
    setBusy(true); setError("");
    try {
      const u = await login(id.trim(), pw, cap);
      if (u.otpRequired) {
        toast.info("We emailed you a 6-digit code.");
        nav("/verify-otp", { state: { email: u.email, mode: "login", resendAfter: u.resendAfterSeconds } });
        return;
      }
      toast.success(`Welcome back, ${u.fullname.split(" ")[0]}`);
      nav(loc.state?.from?.startsWith("/dashboard") ? loc.state.from : "/dashboard", { replace: true });
    } catch (err) {
      if (err.data?.needsVerification) {
        toast.info("Please verify your email first.");
        nav("/verify-otp", { state: { email: err.data.email, sendNow: true } });
      } else { setError(err.message); setCapKey((k) => k + 1); }
    } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Admin / staff login" subtitle="Only signed-in people can open the dashboard."
      footer={<>New staff member? <Link to="/register" className="font-semibold text-frost-300 hover:text-white">Create an account</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FloatField tone="dark" label="Email or username" value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" autoFocus />
        <div className="relative">
          <FloatField tone="dark" label="Password" type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" className="[&_input]:pr-12" />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-3 top-4 text-white/50 hover:text-white">{show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button>
        </div>
        <Captcha onChange={setCap} resetKey={capKey} />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" loading={busy} icon={LogIn} className="w-full">Sign in</Button>
        <p className="text-center text-xs text-white/40">Step 1: password + picture. Step 2: a 6-digit code is emailed to you. Then the dashboard opens.</p>
      </form>
    </AuthShell>
  );
}
