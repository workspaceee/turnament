import { Ban, Check, Lock } from "lucide-react";
import { motion } from "framer-motion";
import { mapMeta } from "@/lib/cs2";
import { cn } from "@/lib/utils";

/** Premier-style map card with the real CS2 screenshot + emblem; ban / pick / decider states. */
export default function MapTile({ map, state, by, side, onClick, disabled, compact, testId, highlight }) {
  const meta = mapMeta(map);
  const banned = state === "ban";
  const picked = state === "pick" || state === "decider";
  return (
    <motion.button
      type="button"
      layout
      data-testid={testId || "veto-map-tile"}
      disabled={disabled}
      onClick={onClick}
      animate={banned ? { scale: 0.97 } : { scale: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 24 }}
      className={cn(
        "group relative block w-full overflow-hidden rounded-xl border text-left transition-[box-shadow,border-color] duration-200",
        compact ? "aspect-[16/8]" : "aspect-[16/9]",
        "border-[hsl(var(--border))]",
        picked && by === "ct" && "border-[hsl(var(--ct))] shadow-[0_0_0_1px_hsl(var(--ct)),0_0_28px_hsl(var(--ct)/0.35)]",
        picked && by === "t" && "border-[hsl(var(--t))] shadow-[0_0_0_1px_hsl(var(--t)),0_0_28px_hsl(var(--t)/0.35)]",
        picked && !by && "border-white/60 shadow-[0_0_24px_rgba(255,255,255,0.18)]",
        !disabled && !banned && !picked && "hover:border-[hsl(var(--primary))] hover:shadow-[0_0_0_1px_hsl(var(--primary)),0_8px_30px_hsl(var(--primary)/0.25)] cursor-pointer",
        highlight && !disabled && "ring-1 ring-[hsl(var(--primary)/0.35)]",
        disabled && !picked && !banned && "cursor-default"
      )}
      style={{ background: `radial-gradient(120% 90% at 80% 10%, ${meta.c1} 0%, ${meta.c2} 70%)` }}
    >
      {meta.img && (
        <img src={meta.img} alt={meta.name} loading="lazy" draggable={false}
          className={cn("absolute inset-0 h-full w-full object-cover transition-[transform,filter] duration-500",
            banned ? "grayscale brightness-[0.35]" : "group-hover:scale-[1.06]")} />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/20 to-black/85" />
      {meta.icon && <img src={meta.icon} alt="" draggable={false} className={cn("absolute right-2 top-2 drop-shadow-lg", compact ? "h-8 w-8" : "h-11 w-11", banned && "grayscale opacity-50")} />}
      {banned && (
        <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.35, ease: "easeOut" }}
          className="absolute left-[-10%] right-[-10%] top-1/2 h-[3px] -rotate-[18deg] origin-left bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.8)]" />
      )}
      <div className="absolute left-3 right-3 bottom-2.5 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className={cn("font-display font-bold tracking-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)] truncate", compact ? "text-base" : "text-xl", banned && "text-white/60")}>{meta.name}</div>
          <div className="text-[10px] font-mono text-white/60">{map}</div>
        </div>
        {side && <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-bold shrink-0", side === "CT" ? "bg-[hsl(var(--ct))] text-black" : side === "T" ? "bg-[hsl(var(--t))] text-black" : "bg-white/25 text-white")}>{side === "knife" ? "KNIFE" : side}</span>}
      </div>
      {state && (
        <div className={cn("absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
          banned ? "bg-red-500/90 text-white" : state === "decider" ? "bg-white text-black" : by === "ct" ? "bg-[hsl(var(--ct))] text-black" : "bg-[hsl(var(--t))] text-black")}>
          {banned ? <Ban className="h-3 w-3" /> : state === "decider" ? <Lock className="h-3 w-3" /> : <Check className="h-3 w-3" />}
          {banned ? "Ban" : state === "decider" ? "Decider" : "Pick"}
        </div>
      )}
    </motion.button>
  );
}
