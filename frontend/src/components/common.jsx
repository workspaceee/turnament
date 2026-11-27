import { cn } from "@/lib/utils";

export function TeamLogo({ team, size = 28, className }) {
  const s = { width: size, height: size, minWidth: size };
  if (!team || team.bye) {
    return <div style={s} className={cn("rounded-md bg-[hsl(var(--surface-3))] border border-[hsl(var(--border))]", className)} />;
  }
  if (team.logo) return <img src={team.logo} alt="" style={s} className={cn("rounded-md object-cover bg-[hsl(var(--surface-2))]", className)} />;
  const txt = (team.tag || team.name || "?").slice(0, 3).toUpperCase();
  let h = 0;
  for (const c of team.name || "") h = (h * 31 + c.charCodeAt(0)) % 360;
  return (
    <div
      style={{ ...s, background: `linear-gradient(135deg, hsl(${h} 16% 26%), hsl(${(h + 30) % 360} 10% 13%))`, fontSize: size * 0.34 }}
      className={cn("rounded-md flex items-center justify-center font-display font-bold text-white/90 border border-white/10", className)}
    >
      {txt}
    </div>
  );
}

export function StatusPill({ status, className }) {
  const map = {
    pending: ["Ожидание", "bg-[hsl(var(--surface-3))] text-[hsl(var(--muted-foreground))]"],
    ready: ["Готов", "bg-[hsl(var(--primary)/0.12)] text-[hsl(var(--primary))] border border-[hsl(var(--primary)/0.35)]"],
    veto: ["Вето", "bg-[hsl(var(--primary-2)/0.12)] text-[hsl(var(--primary-2))] border border-[hsl(var(--primary-2)/0.35)]"],
    ready_to_launch: ["К запуску", "bg-[hsl(var(--primary)/0.22)] text-orange-100 border border-[hsl(var(--primary)/0.6)]"],
    live: ["LIVE", "bg-red-500/15 text-red-300 border border-red-500/40"],
    paused: ["Пауза", "bg-amber-500/15 text-amber-300 border border-amber-500/40"],
    awaiting_confirmation: ["Ждёт подтв.", "bg-amber-400/20 text-amber-200 border border-amber-400/60"],
    finished: ["Завершён", "bg-[hsl(var(--surface-3))] text-[hsl(var(--foreground)/0.85)] border border-[hsl(var(--border))]"],
    bye: ["BYE", "bg-[hsl(var(--surface-3))] text-[hsl(var(--muted-foreground))]"],
    dead: ["—", "bg-[hsl(var(--surface-2))] text-[hsl(var(--muted-foreground))]"],
    draft: ["Черновик", "bg-[hsl(var(--surface-3))] text-[hsl(var(--muted-foreground))]"],
    running: ["Идёт", "bg-[hsl(var(--primary)/0.12)] text-[hsl(var(--primary))] border border-[hsl(var(--primary)/0.35)]"],
  };
  const [label, cls] = map[status] || [status, "bg-[hsl(var(--surface-3))]"];
  return (
    <span data-testid="status-pill" className={cn("inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap", cls, className)}>
      {(status === "live") && <span className="h-1.5 w-1.5 rounded-full bg-red-400 live-dot" />}
      {label}
    </span>
  );
}

export function SideBadge({ side, className }) {
  if (!side || side === "knife") return <span className={cn("inline-flex rounded px-1.5 py-0.5 text-[10px] font-bold bg-[hsl(var(--surface-3))] text-[hsl(var(--muted-foreground))]", className)}>KNIFE</span>;
  return (
    <span className={cn("inline-flex rounded px-1.5 py-0.5 text-[10px] font-bold border", side === "CT" ? "border-[hsl(var(--ct)/0.5)] bg-[hsl(var(--ct)/0.15)] ct-text" : "border-[hsl(var(--t)/0.5)] bg-[hsl(var(--t)/0.15)] t-text", className)}>
      {side}
    </span>
  );
}

export function Empty({ icon: Icon, title, text, children }) {
  return (
    <div className="panel flex flex-col items-center justify-center text-center py-14 px-6" data-testid="empty-state">
      {Icon && <Icon className="h-9 w-9 text-[hsl(var(--muted-foreground))] mb-3" />}
      <div className="font-display text-lg font-semibold">{title}</div>
      {text && <div className="text-sm text-[hsl(var(--muted-foreground))] mt-1 max-w-md">{text}</div>}
      {children && <div className="mt-5 flex gap-2">{children}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="page-hero flex items-end justify-between gap-6 pb-5 mb-7" data-testid="page-header">
      <div className="min-w-0">
        <h1 className="font-display text-[34px] leading-tight font-bold tracking-tight">{title}</h1>
        {subtitle && <div className="text-sm text-[hsl(var(--muted-foreground))] mt-1.5">{subtitle}</div>}
      </div>
      <div className="flex items-center gap-2 shrink-0">{children}</div>
    </div>
  );
}
