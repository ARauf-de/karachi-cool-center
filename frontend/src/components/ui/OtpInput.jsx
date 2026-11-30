import { useEffect, useRef } from "react";

// 6 individual boxes: auto-advance, backspace/arrow navigation, paste support, one-time-code autofill.
export default function OtpInput({ value, onChange, onComplete, disabled, invalid, length = 6 }) {
  const refs = useRef([]);
  const chars = Array.from({ length }, (_, i) => value[i] || "");

  useEffect(() => { refs.current[0]?.focus(); }, []);

  const commit = (arr) => {
    const v = arr.join("").slice(0, length);
    onChange(v);
    if (v.length === length) onComplete?.(v);
  };
  const focus = (i) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();

  const handleChange = (i, e) => {
    const d = e.target.value.replace(/\D/g, "");
    if (!d) return;
    const arr = [...chars];
    if (d.length > 1) { // autofill / fast typing
      d.split("").slice(0, length - i).forEach((c, k) => (arr[i + k] = c));
      commit(arr); focus(Math.min(i + d.length, length - 1)); return;
    }
    arr[i] = d; commit(arr); if (i < length - 1) focus(i + 1);
  };
  const handleKey = (i, e) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const arr = [...chars];
      if (arr[i]) { arr[i] = ""; commit(arr); } else if (i > 0) { arr[i - 1] = ""; commit(arr); focus(i - 1); }
    } else if (e.key === "ArrowLeft") { e.preventDefault(); focus(i - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); focus(i + 1); }
  };
  const handlePaste = (e) => {
    const d = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!d) return;
    e.preventDefault();
    commit(d.split("")); focus(Math.min(d.length, length - 1));
  };

  return (
    <div className={`flex justify-between gap-2 sm:gap-3 ${invalid ? "animate-shake" : ""}`} role="group" aria-label="6-digit verification code">
      {chars.map((c, i) => (
        <input key={i} ref={(el) => (refs.current[i] = el)} value={c} disabled={disabled}
          inputMode="numeric" pattern="[0-9]*" autoComplete={i === 0 ? "one-time-code" : "off"} maxLength={length}
          aria-label={`Digit ${i + 1}`} onChange={(e) => handleChange(i, e)} onKeyDown={(e) => handleKey(i, e)} onPaste={handlePaste} onFocus={(e) => e.target.select()}
          className={`h-14 w-full min-w-0 rounded-xl border bg-white/[.06] text-center font-display text-2xl font-bold text-white outline-none transition focus:scale-105 focus:border-frost-400 focus:ring-4 focus:ring-frost-400/20 disabled:opacity-50 sm:h-16
          ${invalid ? "border-red-400" : c ? "border-frost-400/60" : "border-white/15"}`} />
      ))}
    </div>
  );
}
