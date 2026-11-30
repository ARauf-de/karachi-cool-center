import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { UserPlus } from "lucide-react";
import AuthShell, { FormError } from "../../components/layout/AuthShell";
import { FloatField } from "../../components/ui/Field";
import Button from "../../components/ui/Button";
import { authApi } from "../../services/authApi";
import Captcha from "../../components/ui/Captcha";
import { useToast } from "../../context/ToastContext";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Register() {
  const nav = useNavigate();
  const toast = useToast();
  const [f, setF] = useState({ fullname: "", username: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cap, setCap] = useState({ token: "", answer: "" });
  const [capKey, setCapKey] = useState(0);
  const set = (k) => (e) => { setF((p) => ({ ...p, [k]: e.target.value })); setErrors((p) => ({ ...p, [k]: undefined })); };

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (!f.fullname.trim()) v.fullname = "Enter your full name";
    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(f.username.trim())) v.username = "3–30 characters: letters, numbers, . _ -";
    if (!EMAIL_RE.test(f.email.trim())) v.email = "Enter a valid email";
    if (f.password.length < 8 || f.password.length > 72) v.password = "Password must be 8–72 characters";
    else if (!/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) v.password = "Use at least one letter and one number";
    if (cap.answer.length < 5) v.captcha = "Type the 5 letters/numbers from the picture";
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true); setError("");
    try {
      const data = await authApi.register({ ...f, captchaToken: cap.token, captchaAnswer: cap.answer, fullname: f.fullname.trim(), username: f.username.trim(), email: f.email.trim() });
      toast.success("We sent a 6-digit code to your email.");
      nav("/verify-otp", { state: { email: data.email, resendAfter: data.resendAfterSeconds ?? 60 } });
    } catch (err) { setError(err.message); setCapKey((k) => k + 1); } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Create staff account" subtitle="We’ll email you a code to verify your address."
      footer={<>Already registered? <Link to="/login" className="font-semibold text-frost-300 hover:text-white">Sign in</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FloatField tone="dark" label="Full name" value={f.fullname} onChange={set("fullname")} error={errors.fullname} autoComplete="name" autoFocus />
        <FloatField tone="dark" label="Username" value={f.username} onChange={set("username")} error={errors.username} autoComplete="username" />
        <FloatField tone="dark" label="Email" type="email" value={f.email} onChange={set("email")} error={errors.email} autoComplete="email" />
        <FloatField tone="dark" label="Password (8+, letter + number)" type="password" value={f.password} onChange={set("password")} error={errors.password} autoComplete="new-password" />
        <Captcha onChange={setCap} resetKey={capKey} error={errors.captcha} />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" loading={busy} icon={UserPlus} className="w-full">Create account</Button>
        <p className="text-center text-xs text-white/40">The first verified account becomes the shop admin. Later accounts need admin approval.</p>
      </form>
    </AuthShell>
  );
}
