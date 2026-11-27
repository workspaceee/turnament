import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Hold-to-confirm button for destructive RCON / bracket actions. */
export default function HoldButton({ onConfirm, children, duration = 1000, className, disabled, testId, tone = "danger", title }) {
  const [p, setP] = useState(0);
  const raf = useRef(null);
  const start = useRef(0);
  const fired = useRef(false);

  const stop = () => {
    cancelAnimationFrame(raf.current);
    if (!fired.current) setP(0);
  };
  const tick = () => {
    const v = Math.min(1, (performance.now() - start.current) / duration);
    setP(v);
    if (v >= 1) {
      fired.current = true;
      onConfirm?.();
      setTimeout(() => { setP(0); fired.current = false; }, 350);
      return;
    }
    raf.current = requestAnimationFrame(tick);
  };
  const down = (e) => {
    if (disabled) return;
    e.preventDefault();
    fired.current = false;
    start.current = performance.now();
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const fill = tone === "danger" ? "bg-red-500/45" : "bg-amber-400/40";
  return (
    <button
      type="button"
      data-testid={testId}
      title={title || "Удерживайте для подтверждения"}
      disabled={disabled}
      onPointerDown={down}
      onPointerUp={stop}
      onPointerLeave={stop}
      onKeyDown={(e) => { if (e.key === "Enter" && !disabled) onConfirm?.(); }}
      className={cn(
        "relative overflow-hidden select-none inline-flex items-center justify-center gap-2 rounded-md border text-sm font-medium h-9 px-3 transition-colors duration-150",
        tone === "danger" ? "border-red-500/40 bg-red-500/10 text-red-200 hover:bg-red-500/15" : "border-amber-400/40 bg-amber-400/10 text-amber-100 hover:bg-amber-400/15",
        disabled && "opacity-40 pointer-events-none",
        className
      )}
    >
      <span className={cn("absolute inset-y-0 left-0", fill)} style={{ width: `${p * 100}%` }} />
      <span className="relative inline-flex items-center gap-2">{children}</span>
    </button>
  );
}
