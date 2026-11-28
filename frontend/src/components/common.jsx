import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Upload, X, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { TEAM_EMBLEMS, PLAYER_AVATARS, EmblemSvg, AvatarSvg, parsePreset, isPresetRef } from "@/lib/emblems";

const hueOf = (s = "") => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

/* ---------------- Team emblem / player avatar ---------------- */
export function TeamLogo({ team, size = 28, className }) {
  const [imgFailed, setImgFailed] = useState(false);
  const s = { width: size, height: size, minWidth: size };
  if (!team || team.bye) {
    return <div style={s} className={cn("rounded-[22%] bg-[hsl(var(--surface-3))] border border-dashed border-[hsl(var(--border-strong))]", className)} />;
  }
  const preset = parsePreset(team.logo);
  if (preset?.kind === "emblem") return <EmblemSvg def={preset.def} size={size} className={cn("drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]", className)} />;
  if (preset?.kind === "avatar") return <AvatarSvg def={preset.def} size={size} className={className} />;
  if (team.logo && !isPresetRef(team.logo) && !imgFailed) {
    return <img src={team.logo} alt="" style={s} onError={() => setImgFailed(true)} className={cn("rounded-[22%] object-cover bg-[hsl(var(--surface-2))]", className)} />;
  }
  const txt = (team.tag || team.name || "?").slice(0, 3).toUpperCase();
  const h = hueOf(team.name);
  return (
    <div
      style={{ ...s, background: `linear-gradient(145deg, hsl(${h} 70% 52%), hsl(${(h + 25) % 360} 75% 30%))`, fontSize: Math.max(8, size * 0.32) }}
      className={cn("rounded-[22%] flex items-center justify-center font-display font-extrabold text-white border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]", className)}
    >
      {txt}
    </div>
  );
}

export function PlayerAvatar({ player, size = 28, className }) {
  const [imgFailed, setImgFailed] = useState(false);
  const preset = parsePreset(player?.avatar);
  if (preset) return preset.kind === "avatar" ? <AvatarSvg def={preset.def} size={size} className={className} /> : <EmblemSvg def={preset.def} size={size} className={className} />;
  if (player?.avatar && !isPresetRef(player.avatar) && !imgFailed) return <img src={player.avatar} alt="" onError={() => setImgFailed(true)} style={{ width: size, height: size, minWidth: size }} className={cn("rounded-full object-cover", className)} />;
  const n = player?.nickname || "?";
  const h = hueOf(n);
  return (
    <div style={{ width: size, height: size, minWidth: size, background: `linear-gradient(145deg, hsl(${h} 65% 55%), hsl(${(h + 30) % 360} 70% 32%))`, fontSize: Math.max(8, size * 0.38) }}
      className={cn("rounded-full flex items-center justify-center font-display font-extrabold text-white border border-white/20", className)}>
      {n.slice(0, 1).toUpperCase()}
    </div>
  );
}

/* ---------------- Pickers ---------------- */
export function EmblemPicker({ value, onChange, onUpload, testPrefix = "emblem-picker" }) {
  const fileRef = useRef(null);
  const custom = value && !isPresetRef(value);
  return (
    <div data-testid={testPrefix}>
      <div className="grid grid-cols-8 gap-2">
        {TEAM_EMBLEMS.map((e) => {
          const v = `emblem:${e.id}`;
          const sel = value === v;
          return (
            <button type="button" key={e.id} title={e.name} onClick={() => onChange(v)} data-testid={`${testPrefix}-item-${e.id}`}
              className={cn("relative aspect-square rounded-xl border flex items-center justify-center transition-[background-color,border-color,box-shadow] duration-150",
                sel ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.12)] shadow-[0_0_0_3px_hsl(var(--primary)/0.18)]" : "border-[hsl(var(--border))] bg-[hsl(var(--surface-2))] hover:bg-[hsl(var(--surface-3))] hover:border-[hsl(var(--border-strong))]")}>
              <EmblemSvg def={e} size={40} />
              {sel && <span className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-[hsl(var(--primary))] flex items-center justify-center"><Check className="h-3 w-3 text-black" strokeWidth={3} /></span>}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2 mt-3">
        {onUpload && (
          <>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) onUpload(f); e.target.value = ""; }} data-testid={`${testPrefix}-file-input`} />
            <button type="button" onClick={() => fileRef.current?.click()} data-testid={`${testPrefix}-upload-button`}
              className={cn("h-8 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors", custom ? "border-[hsl(var(--primary))] text-white bg-[hsl(var(--primary)/0.12)]" : "border-[hsl(var(--border))] bg-[hsl(var(--surface-2))] hover:bg-[hsl(var(--surface-3))] text-[hsl(var(--muted-foreground))] hover:text-white")}>
              <Upload className="h-3.5 w-3.5" /> {custom ? "Своё лого загружено" : "Загрузить своё лого"}
            </button>
          </>
        )}
        {value && (
          <button type="button" onClick={() => onChange(null)} data-testid={`${testPrefix}-clear-button`} className="h-8 px-3 rounded-lg text-xs text-[hsl(var(--muted-foreground))] hover:text-white inline-flex items-center gap-1.5 hover:bg-[hsl(var(--surface-2))]">
            <X className="h-3.5 w-3.5" /> Без эмблемы (буквы)
          </button>
        )}
      </div>
    </div>
  );
}

export function AvatarPicker({ value, onChange, testPrefix = "avatar-picker" }) {
  return (
    <div className="grid grid-cols-9 gap-1.5" data-testid={testPrefix}>
      {PLAYER_AVATARS.map((a) => {
        const v = `avatar:${a.id}`;
        const sel = value === v;
        return (
          <button type="button" key={a.id} title={a.name} onClick={() => onChange(sel ? null : v)} data-testid={`${testPrefix}-item-${a.id}`}
            className={cn("aspect-square rounded-full flex items-center justify-center p-0.5 transition-shadow duration-150", sel ? "shadow-[0_0_0_2px_hsl(var(--primary))]" : "hover:shadow-[0_0_0_2px_hsl(var(--border-strong))]")}>
            <AvatarSvg def={a} size={34} />
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Status ---------------- */
const PILL = {
  pending: ["Ожидание", "bg-[hsl(var(--surface-3))] text-[hsl(var(--muted-foreground))] border-[hsl(var(--border-strong))]"],
  ready: ["Готов", "bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))] border-[hsl(var(--success)/0.35)]"],
  veto: ["Вето", "bg-[hsl(var(--primary-2)/0.12)] text-[hsl(var(--primary-2))] border-[hsl(var(--primary-2)/0.4)]"],
  ready_to_launch: ["К запуску", "bg-[hsl(var(--primary)/0.16)] text-[hsl(var(--primary))] border-[hsl(var(--primary)/0.5)]"],
  live: ["LIVE", "bg-[hsl(var(--live)/0.14)] text-[hsl(var(--live))] border-[hsl(var(--live)/0.45)]"],
  paused: ["Пауза", "bg-[hsl(var(--warning)/0.12)] text-[hsl(var(--warning))] border-[hsl(var(--warning)/0.4)]"],
  awaiting_confirmation: ["Ждёт подтв.", "bg-[hsl(var(--warning)/0.18)] text-amber-200 border-[hsl(var(--warning)/0.6)]"],
  finished: ["Завершён", "bg-[hsl(var(--surface-3))] text-[hsl(var(--foreground)/0.85)] border-[hsl(var(--border-strong))]"],
  bye: ["BYE", "bg-[hsl(var(--surface-3))] text-[hsl(var(--muted-foreground))] border-transparent"],
  dead: ["—", "bg-[hsl(var(--surface-2))] text-[hsl(var(--muted-foreground))] border-transparent"],
  draft: ["Черновик", "bg-[hsl(var(--surface-3))] text-[hsl(var(--muted-foreground))] border-[hsl(var(--border-strong))]"],
  running: ["Идёт", "bg-[hsl(var(--primary)/0.12)] text-[hsl(var(--primary))] border-[hsl(var(--primary)/0.4)]"],
};

export function StatusPill({ status, className }) {
  const [label, cls] = PILL[status] || [status, "bg-[hsl(var(--surface-3))] border-transparent"];
  return (
    <span data-testid="status-pill" className={cn("shrink-0 inline-flex items-center gap-1.5 rounded-md border px-1.5 h-5 text-[10px] font-bold uppercase tracking-[0.08em] whitespace-nowrap", cls, className)}>
      {(status === "live" || status === "running") && <span className={cn("h-1.5 w-1.5 rounded-full live-dot", status === "live" ? "bg-[hsl(var(--live))]" : "bg-[hsl(var(--primary))]")} />}
      {label}
    </span>
  );
}

export function SideBadge({ side, className }) {
  if (!side || side === "knife") return <span className={cn("shrink-0 inline-flex items-center rounded px-1.5 h-5 text-[10px] font-bold bg-[hsl(var(--surface-3))] text-[hsl(var(--muted-foreground))]", className)}>KNIFE</span>;
  return (
    <span className={cn("shrink-0 inline-flex items-center rounded px-1.5 h-5 text-[10px] font-bold border", side === "CT" ? "border-[hsl(var(--ct)/0.5)] bg-[hsl(var(--ct)/0.15)] ct-text" : "border-[hsl(var(--t)/0.5)] bg-[hsl(var(--t)/0.15)] t-text", className)}>
      {side}
    </span>
  );
}

/* ---------------- Layout primitives ---------------- */
export function Empty({ icon: Icon, title, text, children, compact }) {
  return (
    <div className={cn("panel flex flex-col items-center justify-center text-center px-6", compact ? "py-8" : "py-16")} data-testid="empty-state">
      {Icon && <div className="h-12 w-12 rounded-2xl bg-[hsl(var(--surface-2))] border border-[hsl(var(--border))] flex items-center justify-center mb-4"><Icon className="h-5 w-5 text-[hsl(var(--muted-foreground))]" /></div>}
      <div className="t-card">{title}</div>
      {text && <div className="text-sm text-[hsl(var(--muted-foreground))] mt-1.5 max-w-md">{text}</div>}
      {children && <div className="mt-6 flex gap-2">{children}</div>}
    </div>
  );
}

/** crumbs: [{label, to}] */
export function PageHeader({ title, subtitle, children, crumbs, eyebrow, leading }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pb-6 mb-6 border-b border-[hsl(var(--border))] accent-line" data-testid="page-header">
      <div className="min-w-0 flex-1 basis-[420px] flex items-center gap-4">
        {leading}
        <div className="min-w-0">
          {crumbs?.length > 0 && (
            <div className="flex items-center gap-1 text-xs text-[hsl(var(--muted-foreground))] mb-2 min-w-0">
              {crumbs.map((c, i) => (
                <span key={i} className="inline-flex items-center gap-1 min-w-0">
                  {c.to ? <Link to={c.to} title={c.label} className="truncate max-w-[320px] hover:text-white transition-colors">{c.label}</Link> : <span title={c.label} className="truncate max-w-[320px]">{c.label}</span>}
                  <ChevronRight className="h-3 w-3 opacity-60 shrink-0" />
                </span>
              ))}
            </div>
          )}
          {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
          <h1 className="t-page line-clamp-2 break-words" title={typeof title === "string" ? title : undefined}>{title}</h1>
          {subtitle && <div className="text-sm text-[hsl(var(--muted-foreground))] mt-1.5 max-w-3xl">{subtitle}</div>}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center justify-end gap-2 max-w-full">{children}</div>}
    </div>
  );
}

export function Panel({ title, icon: Icon, description, right, children, className, bodyClass, testId, tone }) {
  return (
    <section className={cn("panel", className)} data-testid={testId}>
      {(title || right) && (
        <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3.5 border-b border-[hsl(var(--border))]">
          <div className="min-w-0">
            <div className={cn("t-section flex items-center gap-2", tone || "text-[hsl(var(--foreground)/0.92)]")}>{Icon && <Icon className="h-4 w-4 opacity-80" />}{title}</div>
            {description && <div className="text-xs text-[hsl(var(--muted-foreground))] mt-1">{description}</div>}
          </div>
          {right && <div className="flex items-center gap-2 shrink-0">{right}</div>}
        </div>
      )}
      <div className={cn("p-5", bodyClass)}>{children}</div>
    </section>
  );
}

export function Field({ label, hint, children, className, error }) {
  return (
    <label className={cn("block", className)}>
      {label && <span className="t-label block mb-1.5">{label}</span>}
      {children}
      {error ? <span className="block text-xs text-red-300 mt-1.5">{error}</span> : hint ? <span className="block text-xs text-[hsl(var(--subtle-foreground))] mt-1.5">{hint}</span> : null}
    </label>
  );
}

/** options: [[value, label, sub?]] */
export function Segmented({ value, onChange, options, size = "md", testPrefix, className, disabled }) {
  return (
    <div className={cn("inline-flex rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--surface-0))] p-1 gap-1", disabled && "opacity-50 pointer-events-none", className)}>
      {options.map(([v, l]) => (
        <button key={String(v)} type="button" onClick={() => onChange(v)} data-testid={testPrefix ? `${testPrefix}-${v}` : undefined}
          className={cn("rounded-md font-semibold transition-colors duration-150 whitespace-nowrap", size === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3.5 text-sm",
            value === v ? "bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] shadow-[0_2px_10px_hsl(var(--primary)/0.3)]" : "text-[hsl(var(--muted-foreground))] hover:text-white hover:bg-[hsl(var(--surface-2))]")}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function StatTile({ icon: Icon, label, value, hint, to, progress, accent, testId }) {
  const inner = (
    <div className={cn("panel p-5 h-full transition-colors duration-150", to && "hover:border-[hsl(var(--primary)/0.45)]")} data-testid={testId}>
      <div className="flex items-center justify-between">
        <span className="eyebrow">{label}</span>
        <span className="h-8 w-8 rounded-lg bg-[hsl(var(--surface-2))] border border-[hsl(var(--border))] flex items-center justify-center"><Icon className={cn("h-4 w-4", accent || "text-[hsl(var(--muted-foreground))]")} /></span>
      </div>
      <div className={cn("t-kpi mt-3", accent)}>{value}</div>
      {hint && <div className="text-xs text-[hsl(var(--muted-foreground))] mt-2">{hint}</div>}
      {progress !== undefined && <div className="mt-3 h-1.5 rounded-full bg-[hsl(var(--surface-3))] overflow-hidden"><div className="h-full brand-gradient-x transition-[width] duration-500" style={{ width: `${progress * 100}%` }} /></div>}
    </div>
  );
  return to ? <Link to={to} className="block">{inner}</Link> : inner;
}

export function Loading({ label = "Загрузка…" }) {
  return <div className="px-8 py-10 flex items-center gap-2 text-[hsl(var(--muted-foreground))]" data-testid="loading-state"><Loader2 className="h-4 w-4 animate-spin" /> {label}</div>;
}

export function KV({ k, v, mono }) {
  return <div className="flex items-center justify-between gap-3 py-1.5 text-sm"><span className="text-[hsl(var(--muted-foreground))]">{k}</span><span className={cn("text-right", mono && "font-mono")}>{v}</span></div>;
}
