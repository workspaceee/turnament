import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Lock, MoreHorizontal, Server as ServerIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { TeamLogo, StatusPill } from "./common";
import { cn } from "@/lib/utils";

const CARD_W = 264;

/**
 * Bracket renderer. Columns per round; connectors drawn in SVG from measured DOM rects,
 * so the layout stays correct for any size / byes / zoom.
 */
export default function BracketView({ matches, teams = [], servers = [], onOpen, editable, swapPick, onSlotClick, menu, zoom = 1, overlay = false }) {
  const groups = useMemo(() => {
    const by = (b) => matches.filter((m) => m.bracket === b);
    const cols = (list) => {
      const rounds = [...new Set(list.map((m) => m.round))].sort((a, b) => a - b);
      return rounds.map((r) => list.filter((m) => m.round === r).sort((a, b) => a.position - b.position));
    };
    const upper = cols(by("upper"));
    const lower = cols(by("lower"));
    const finals = [...by("grand"), ...by("third")];
    return { upper, lower, finals };
  }, [matches]);

  const isDouble = groups.lower.length > 0;
  const hasThird = matches.some((m) => m.bracket === "third");
  const srvName = (id) => servers.find((s) => s.id === id)?.name;

  const colTitle = (list, i, kind) => {
    const m = list[i]?.[0];
    if (m?.label && list[i].length === 1) return m.label;
    if (kind === "upper") {
      const left = list.length - i;
      if (!isDouble) return left === 1 ? "Финал" : left === 2 ? "Полуфинал" : left === 3 ? "Четвертьфинал" : `Раунд ${i + 1}`;
      return `Верхняя · Р${i + 1}`;
    }
    return `Нижняя · Р${i + 1}`;
  };

  return (
    <div style={{ transform: `scale(${zoom})`, transformOrigin: "0 0" }} className="inline-block">
      <Section title={isDouble ? "Верхняя сетка" : null} cols={groups.upper} extra={!isDouble && hasThird ? groups.finals.filter((m) => m.bracket === "third") : null}
        colTitle={(i) => colTitle(groups.upper, i, "upper")} card={(m) => <Card key={m.id} m={m} {...{ onOpen, editable, swapPick, onSlotClick, menu, srvName, overlay }} />} matches={matches} />
      {isDouble && (
        <>
          <Section title="Нижняя сетка" cols={groups.lower} colTitle={(i) => colTitle(groups.lower, i, "lower")} card={(m) => <Card key={m.id} m={m} {...{ onOpen, editable, swapPick, onSlotClick, menu, srvName, overlay }} />} matches={matches} />
          <Section title="Гранд-финал" cols={[groups.finals.filter((m) => m.bracket === "grand")]} colTitle={() => ""} flat card={(m) => <Card key={m.id} m={m} {...{ onOpen, editable, swapPick, onSlotClick, menu, srvName, overlay }} />} matches={matches} />
        </>
      )}
    </div>
  );
}

function Section({ title, cols, colTitle, card, extra, flat, matches }) {
  const wrap = useRef(null);
  const [lines, setLines] = useState([]);
  const measure = useCallback(() => {
    const el = wrap.current;
    if (!el) return;
    const base = el.getBoundingClientRect();
    const scale = base.width / el.offsetWidth || 1;
    const pos = {};
    el.querySelectorAll("[data-mcode]").forEach((n) => {
      const r = n.getBoundingClientRect();
      pos[n.dataset.mcode] = { x1: (r.left - base.left) / scale, x2: (r.right - base.left) / scale, y: (r.top - base.top + r.height / 2) / scale };
    });
    const out = [];
    matches.forEach((m) => {
      if (!m.winner_to || !pos[m.code] || !pos[m.winner_to.match]) return;
      const a = pos[m.code], b = pos[m.winner_to.match];
      if (b.x1 <= a.x2) return;
      const mid = a.x2 + (b.x1 - a.x2) / 2;
      out.push({ d: `M${a.x2},${a.y} H${mid} V${b.y} H${b.x1}`, done: m.status === "finished" || m.status === "bye", dead: m.status === "dead" });
    });
    setLines(out);
  }, [matches]);
  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [measure]);

  return (
    <div className="mb-10">
      {title && <div className="t-section text-[hsl(var(--muted-foreground))] mb-4 flex items-center gap-3"><span className="h-px w-6 bg-[hsl(var(--primary))]" />{title}</div>}
      <div ref={wrap} className="relative flex gap-14">
        <svg className="absolute inset-0 pointer-events-none overflow-visible" width="100%" height="100%">
          {lines.map((l, i) => (
            <path key={i} d={l.d} fill="none" stroke={l.done ? "hsl(24 96% 54% / 0.6)" : "hsl(220 11% 24%)"} strokeWidth={1.75} strokeLinejoin="round" opacity={l.dead ? 0.25 : 1} />
          ))}
        </svg>
        {cols.map((col, i) => (
          <div key={i} className="flex flex-col" style={{ width: CARD_W }}>
            {!flat && <div className="eyebrow !text-[10px] mb-3 h-6 truncate flex items-center rounded-md bg-[hsl(var(--surface-1))] border border-[hsl(var(--border))] px-2.5">{colTitle(i)}</div>}
            <div className="flex flex-col justify-around flex-1 gap-4">{col.map(card)}</div>
          </div>
        ))}
        {extra?.length > 0 && (
          <div className="flex flex-col justify-end" style={{ width: CARD_W }}>
            <div className="eyebrow !text-[10px] mb-3 h-6 flex items-center rounded-md bg-[hsl(var(--surface-1))] border border-[hsl(var(--border))] px-2.5">Матч за 3-е место</div>
            {extra.map(card)}
          </div>
        )}
      </div>
    </div>
  );
}

function Card({ m, onOpen, editable, swapPick, onSlotClick, menu, srvName, overlay }) {
  const dead = m.status === "dead";
  const res = m.result;
  const live = m.live && ["live", "paused"].includes(m.status) ? m.live : null;
  const score = (i) => {
    if (res) return res.series_score?.[i];
    if (live && m.best_of === 1) return i === 0 ? live.score_a : live.score_b;
    const maps = m.maps || [];
    const w = maps.filter((x) => x.winner_slot === i).length;
    return maps.some((x) => x.status === "finished") ? w : null;
  };
  return (
    <div
      data-mcode={m.code}
      data-testid="bracket-match-card"
      className={cn(
        "relative rounded-xl border bg-[hsl(var(--surface-1))] overflow-hidden transition-[border-color,box-shadow] duration-150 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.6)]",
        dead ? "opacity-25 border-dashed border-[hsl(var(--border))]" : "border-[hsl(var(--border-strong))] hover:border-[hsl(var(--primary)/0.55)]",
        m.status === "live" && "border-[hsl(var(--live)/0.6)] shadow-[0_0_0_3px_hsl(var(--live)/0.12)]",
        m.status === "awaiting_confirmation" && "border-amber-400/70 shadow-[0_0_0_3px_rgba(251,191,36,0.1)]",
        ["ready", "ready_to_launch", "veto"].includes(m.status) && "border-[hsl(var(--primary)/0.4)]",
        overlay && "overlay-surface"
      )}
    >
      <div className="flex items-center gap-2 px-3 h-7 border-b border-[hsl(var(--border))] bg-[hsl(var(--surface-0))] text-[10px]">
        <button onClick={() => !dead && onOpen?.(m)} className="font-mono font-semibold whitespace-nowrap text-[hsl(var(--foreground)/0.8)] hover:text-[hsl(var(--primary))]" data-testid={`bracket-open-${m.code}`}>{m.code}</button>
        <span className="font-mono text-[hsl(var(--muted-foreground))]">BO{m.best_of}</span>
        {m.server_id && srvName(m.server_id) && <span className="inline-flex items-center gap-1 text-[hsl(var(--muted-foreground))] truncate max-w-[70px]"><ServerIcon className="h-3 w-3" />{srvName(m.server_id)}</span>}
        <span className="ml-auto"><StatusPill status={m.status} /></span>
        {menu && !dead && !overlay && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="h-5 w-5 inline-flex items-center justify-center rounded hover:bg-[hsl(var(--surface-3))]" data-testid={`bracket-menu-${m.code}`}><MoreHorizontal className="h-3.5 w-3.5" /></button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">{menu(m)}</DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {[0, 1].map((i) => {
        const t = m.teams?.[i];
        const slot = m.slots[i];
        const isWinner = m.winner_team_id && slot.team_id === m.winner_team_id && m.status === "finished";
        const isLoser = m.status === "finished" && !isWinner;
        const picked = swapPick && swapPick.match_id === m.id && swapPick.slot === i;
        const canPick = editable && t && !t.bye && !["live", "paused", "awaiting_confirmation"].includes(m.status);
        const sc = score(i);
        return (
          <div
            key={i}
            onClick={() => (canPick ? onSlotClick?.(m, i) : !dead && onOpen?.(m))}
            data-testid={`bracket-slot-${m.code}-${i}`}
            className={cn(
              "relative flex items-center gap-2.5 pl-3 h-10 cursor-pointer select-none transition-colors",
              i === 0 && "border-b border-[hsl(var(--border)/0.7)]",
              picked && "bg-[hsl(var(--ct)/0.2)] ring-1 ring-inset ring-[hsl(var(--ct))]",
              canPick && !picked && "hover:bg-[hsl(var(--surface-2))]",
              !canPick && !dead && "hover:bg-[hsl(var(--surface-2)/0.6)]",
              isLoser && "opacity-50"
            )}
          >
            {isWinner && <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-emerald-400" />}
            <TeamLogo team={t} size={22} />
            <span title={t?.name} className={cn("flex-1 min-w-0 truncate text-[13px] font-medium", !t && "text-[hsl(var(--muted-foreground))] italic font-normal", t?.bye && "text-[hsl(var(--muted-foreground))]", isWinner && "font-bold text-white")}>
              {t ? (t.bye ? "BYE" : t.name) : "TBD"}
            </span>
            {t?.seed && !t.bye && <span className="text-[10px] font-mono text-[hsl(var(--subtle-foreground))]">#{t.seed}</span>}
            {slot.locked && <Lock className="h-3 w-3 text-amber-300" title="Зафиксировано вручную" />}
            <span className={cn("w-9 h-full flex items-center justify-center t-score text-sm border-l border-[hsl(var(--border)/0.7)]", isWinner ? "text-emerald-300 bg-emerald-400/10" : "text-[hsl(var(--muted-foreground))] bg-[hsl(var(--surface-0)/0.6)]")}>{sc ?? ""}</span>
          </div>
        );
      })}
    </div>
  );
}

export { DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent, DropdownMenuLabel };
