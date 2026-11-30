import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { FloatField } from "./Field";
import { authApi } from "../../services/authApi";

// Picture captcha made by our own server. `resetKey`: change it to load a new picture (every picture works only once,
// so the parent bumps it after each failed attempt). onChange({ token, answer }) reports what is needed for the request.
export default function Captcha({ onChange, resetKey = 0, error }) {
  const [pic, setPic] = useState({ image: "", token: "" });
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setFailed(false); setAnswer("");
    try {
      const d = await authApi.captcha();
      setPic({ image: d.image, token: d.token });
      onChange?.({ token: d.token, answer: "" });
    } catch {
      setFailed(true); onChange?.({ token: "", answer: "" });
    } finally { setLoading(false); }
  }, []); // eslint-disable-line
  useEffect(() => { load(); }, [load, resetKey]);

  const type = (e) => {
    const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
    setAnswer(v); onChange?.({ token: pic.token, answer: v });
  };

  return (
    <div>
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-[170px] shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-ink-900" aria-live="polite">
          {loading ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-frost-400 border-t-transparent" /> : failed ? <span className="px-2 text-center text-xs text-red-300">Could not load</span> : <img src={pic.image} alt="Captcha: type the 5 letters and numbers you see" width="170" height="56" draggable="false" className="select-none" />}
        </div>
        <button type="button" onClick={load} aria-label="New captcha picture" title="New picture" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/15 text-white/70 transition hover:bg-white/10 hover:text-white"><RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} /></button>
      </div>
      <FloatField tone="dark" className="mt-3" label="Type the letters you see" value={answer} onChange={type} error={error} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={5} inputMode="text" />
    </div>
  );
}
