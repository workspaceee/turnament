import { Ban, Check, Lock } from "lucide-react";
import { mapMeta } from "@/lib/cs2";
import { cn } from "@/lib/utils";

/** Premier-style map card: stylised gradient art (no external CDN), name, ban/pick state. */
export default function MapTile({ map, state, by, side, onClick, disabled, compact, testId, highlight }) {
  const meta = mapMeta(map);
  const banned = state === "ban";
  const picked = state === "pick" || state === "decider";
  return (
    <button
      type="button"
      data-testid={testId || "veto-map-tile"}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "group relative block w-full overflow-hidden rounded-xl border text-left transition-[transform,box-shadow,border-color] duration-200 noise",
        compact ? "aspect-[16/8]" : "aspect-[16/10]",
        banned ? "border-[hsl(var(--border))] opacity-60" : "border-[hsl(var(--border))]",
        picked && by === "ct" && "border-[hsl(var(--ct))] shadow-[0_0_0_1px_hsl(var(--ct)),0_0_28px_hsl(var(--ct)/0.35)]",
        picked && by === "t" && "border-[hsl(var(--t))] shadow-[0_0_0_1px_hsl(var(--t)),0_0_28px_hsl(var(--t)/0.35)]",
        picked && !by && "border-white/50 shadow-[0_0_24px_rgba(255,255,255,0.18)]",
        !disabled && !banned && !picked && "hover:-translate-y-0.5 hover:border-[hsl(var(--ring)/0.6)] cursor-pointer",
        highlight && !disabled && "ring-1 ring-[hsl(var(--ring)/0.35)]",
        disabled && !picked && !banned && "cursor-default"
      )}
      style={{ background: `radial-gradient(120% 90% at 80% 10%, ${meta.c1} 0%, ${meta.c2} 70%)` }}
    >
      <div className={cn("absolute inset-0", banned && "grayscale")}>
        <svg className="absolute -right-6 -bottom-6 h-[120%] opacity-[0.18]" viewBox="0 0 100 100" fill="none">
          <path d="M10 90 L40 40 L55 60 L75 20 L95 90 Z" stroke={meta.accent} strokeWidth="1.5" />
          <circle cx="75" cy="20" r="6" stroke={meta.accent} strokeWidth="1.5" />
          <path d="M5 70 H95 M5 50 H95 M5 30 H95" stroke={meta.accent} strokeWidth="0.4" strokeDasharray="2 3" />
        </svg>
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/25 to-black/75" />
      {banned && <div className="absolute inset-0 hatch" />}
      <div className="absolute left-3 right-3 bottom-2.5 flex items-end justify-between gap-2">
        <div>
          <div className={cn("font-display font-bold tracking-tight text-white drop-shadow", compact ? "text-lg" : "text-2xl", banned && "line-through decoration-2 decoration-red-400/70")}>{meta.name}</div>
          <div className="text-[10px] font-mono text-white/55">{map}</div>
        </div>
        {side && <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-bold", side === "CT" ? "bg-[hsl(var(--ct))] text-black" : side === "T" ? "bg-[hsl(var(--t))] text-black" : "bg-white/20 text-white")}>{side === "knife" ? "KNIFE" : side}</span>}
      </div>
      {state && (
        <div className={cn("absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
          banned ? "bg-red-500/85 text-white" : state === "decider" ? "bg-white text-black" : by === "ct" ? "bg-[hsl(var(--ct))] text-black" : "bg-[hsl(var(--t))] text-black")}>
          {banned ? <Ban className="h-3 w-3" /> : state === "decider" ? <Lock className="h-3 w-3" /> : <Check className="h-3 w-3" />}
          {banned ? "Ban" : state === "decider" ? "Decider" : "Pick"}
        </div>
      )}
    </button>
  );
}
