import { useState } from "react";
import { Check, X, AlertTriangle, RefreshCw, Puzzle, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/api";
import { fmtTime } from "@/lib/cs2";
import { cn } from "@/lib/utils";

/** What the game server supports, detected by POST /servers/{id}/probe. */
export const CAP_ITEMS = [
  { key: "metamod", label: "Metamod", hint: "загрузчик плагинов" },
  { key: "css", label: "CounterStrikeSharp", hint: "нужен для MatchZy" },
  { key: "matchzy", label: "MatchZy", hint: "автозапуск серии и счёт в реальном времени" },
  { key: "gotv", label: "GOTV", hint: "запись демо (tv_enable 1)" },
  { key: "round_backups", label: "Бэкапы раундов", hint: "откат раунда (-allow_round_backup_files)" },
];

const known = (caps) => !!caps && typeof caps.matchzy === "boolean";

export function capWarnings(caps) {
  if (!known(caps)) return [];
  const w = [];
  if (caps.matchzy === false) w.push("MatchZy не установлен — запускайте матчи кнопкой «RCON + пресет», счёт вводите вручную.");
  if (caps.gotv === false) w.push("GOTV выключен (tv_enable 0) — запись демо не начнётся.");
  if (caps.round_backups === false) w.push("Бэкапы раундов выключены — для отката раунда добавьте -allow_round_backup_files в параметры запуска.");
  if (caps.workshop_blocked) w.push("Хостинг блокирует host_workshop_map — доступны только стандартные карты.");
  return w;
}

export function CapChips({ caps, className }) {
  if (!known(caps)) return null;
  return (
    <div className={cn("flex flex-wrap gap-1.5", !caps.reachable && "opacity-70", className)} data-testid="server-cap-chips" title={!caps.reachable ? "Последние известные данные — сервер сейчас не отвечает" : undefined}>
      {CAP_ITEMS.map((c) => {
        const ok = !!caps[c.key];
        return (
          <span key={c.key} title={c.hint} data-testid={`server-cap-${c.key}`}
            className={cn("inline-flex items-center gap-1 h-6 px-2 rounded-md border text-[11px] font-semibold whitespace-nowrap",
              ok ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300" : "border-[hsl(var(--border))] bg-[hsl(var(--surface-2))] text-[hsl(var(--muted-foreground))]")}>
            {ok ? <Check className="h-3 w-3" strokeWidth={3} /> : <X className="h-3 w-3" strokeWidth={3} />}{c.label}
          </span>
        );
      })}
      {caps.workshop_blocked && <span className="inline-flex items-center gap-1 h-6 px-2 rounded-md border border-amber-400/30 bg-amber-400/10 text-amber-300 text-[11px] font-semibold whitespace-nowrap" data-testid="server-cap-workshop-blocked"><AlertTriangle className="h-3 w-3" /> Workshop заблокирован</span>}
    </div>
  );
}

export default function ServerCapsPanel({ server, onProbed }) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const caps = server.capabilities;
  const probe = async () => {
    setBusy(true);
    const r = await call("post", `/servers/${server.id}/probe`, {}).catch(() => null);
    setBusy(false);
    if (r) {
      r.reachable ? toast.success("Сервер проверен", { description: r.matchzy ? "MatchZy найден" : "MatchZy не найден" }) : toast.error("Сервер недоступен", { description: r.error });
      onProbed?.(r);
    }
  };
  const warns = capWarnings(caps);
  const plugins = [...(caps?.plugins?.meta || []).map((p) => ({ ...p, kind: "Metamod" })), ...(caps?.plugins?.css || []).map((p) => ({ ...p, kind: "CSS" }))];
  return (
    <div className="panel p-5 mb-5" data-testid="server-caps-panel">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="t-section flex items-center gap-2"><Puzzle className="h-3.5 w-3.5" /> Возможности сервера</div>
          <div className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
            {caps?.checked_at ? <>{caps.reachable === false && caps.ok_at ? <>Последняя успешная проверка {fmtTime(caps.ok_at)}</> : <>Проверено {fmtTime(caps.checked_at)}</>}{caps.version && <> · CS2 <span className="font-mono">{caps.version.split(" ")[0]}</span></>}{caps.hostname && <> · <span className="text-white/80">{caps.hostname}</span></>}</> : "Ещё не проверялся — нажмите «Проверить сервер»."}
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={probe} disabled={busy} data-testid="server-probe-button"><RefreshCw className={cn("h-3.5 w-3.5", busy && "animate-spin")} /> {busy ? "Проверяем…" : "Проверить сервер"}</Button>
      </div>
      {caps && caps.reachable === false && <div className="mt-3 text-sm text-red-300 flex gap-2" data-testid="server-caps-offline"><AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" /> <span>Сервер сейчас не отвечает: {caps.error}{known(caps) && " — ниже последние известные данные."}</span></div>}
      <CapChips caps={caps} className="mt-4" />
      {warns.length > 0 && (
        <ul className="mt-4 space-y-1.5" data-testid="server-caps-warnings">
          {warns.map((w) => <li key={w} className="flex gap-2 text-xs text-amber-200/90"><AlertTriangle className="h-3.5 w-3.5 mt-px shrink-0 text-amber-300" /> {w}</li>)}
        </ul>
      )}
      {plugins.length > 0 && (
        <div className="mt-4">
          <button type="button" onClick={() => setOpen((o) => !o)} className="text-xs font-semibold text-[hsl(var(--muted-foreground))] hover:text-white inline-flex items-center gap-1 transition-colors" data-testid="server-plugins-toggle">
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} /> Плагины на сервере ({plugins.length})
          </button>
          {open && (
            <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-1.5" data-testid="server-plugins-list">
              {plugins.map((p) => (
                <div key={p.kind + p.name} className="panel-inset px-3 py-2 flex items-center gap-2 min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[hsl(var(--muted-foreground))] shrink-0">{p.kind}</span>
                  <span className="text-xs font-medium truncate" title={p.name}>{p.name}</span>
                  <span className="ml-auto font-mono text-[10px] text-[hsl(var(--muted-foreground))] shrink-0 max-w-[90px] truncate" title={p.version}>{p.version}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
