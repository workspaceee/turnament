import { useEffect, useMemo, useRef, useState } from "react";
import { Coins, Undo2, RotateCcw, Timer, Shield, Crosshair, Trophy } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import MapTile from "./MapTile";
import { TeamLogo, SideBadge } from "./common";
import { call } from "@/lib/api";
import { mapMeta } from "@/lib/cs2";
import { cn } from "@/lib/utils";

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.18].forEach((d) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.15, ctx.currentTime + d);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d + 0.15);
      o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.16);
    });
  } catch (_) {}
}

/** Premier-style veto. readOnly=true for OBS overlay. Team A = moves first; colors: A = CT blue, B = T orange. */
export default function VetoPanel({ match, onChange, readOnly = false }) {
  const v = match.veto;
  const [now, setNow] = useState(Date.now());
  const beeped = useRef(null);
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(iv);
  }, []);

  const teamOf = (letter) => {
    if (!v) return null;
    const slot = letter === "A" ? v.a_slot : 1 - v.a_slot;
    return match.teams?.[slot];
  };
  const cur = useMemo(() => v?.state?.steps?.find((s) => !s.done) || null, [v]);
  const remaining = v ? v.timer - Math.floor((now - new Date(v.step_started_at).getTime()) / 1000) : 0;
  useEffect(() => {
    if (!readOnly && cur && remaining <= 0 && beeped.current !== cur.index) {
      beeped.current = cur.index;
      beep();
    }
  }, [remaining, cur, readOnly]);

  const act = async (path, body) => {
    const r = await call("post", `/matches/${match.id}/veto/${path}`, body).catch(() => null);
    if (r) onChange?.(r);
  };

  // ---- not started
  if (!v) {
    if (readOnly) return <div className="text-center text-white/70 py-10">Вето ещё не началось</div>;
    const pool = match.tournament?.map_pool || [];
    return (
      <div className="panel p-6" data-testid="veto-start-panel">
        <div className="flex items-start justify-between gap-6">
          <div>
            <div className="t-h2">Вето карт · BO{match.best_of}</div>
            <div className="text-sm text-[hsl(var(--muted-foreground))] mt-1 max-w-xl">
              {match.best_of === 1 && "Команды по очереди банят карты (A→B→A→B→A→B), оставшаяся карта — десайдер, сторона ножом."}
              {match.best_of === 3 && "Ban A → Ban B → Pick A (B выбирает сторону) → Pick B (A выбирает сторону) → Ban A → Ban B → десайдер ножом."}
              {match.best_of === 5 && "Ban A → Ban B → четыре пика по очереди (соперник выбирает сторону) → десайдер ножом."}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">{pool.map((m) => <span key={m} className="text-xs font-medium rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--surface-2))] px-2 h-6 inline-flex items-center">{mapMeta(m).name}</span>)}</div>
          </div>
        </div>
        <div className="mt-6 t-label mb-2">Кто ходит первым (команда A)</div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => act("start", { first: "coin" })} data-testid="veto-start-coin-button" className="brand-gradient text-black font-semibold hover:brightness-110"><Coins className="h-4 w-4 mr-1.5" /> Подбросить монетку</Button>
          <Button variant="secondary" onClick={() => act("start", { first: "seed" })} data-testid="veto-start-seed-button">Выше посев</Button>
          <Button variant="secondary" onClick={() => act("start", { first: "slot0" })} data-testid="veto-start-slot0-button" className="max-w-full min-w-0" title={match.teams?.[0]?.name}><span className="truncate">Первым: {match.teams?.[0]?.name}</span></Button>
          <Button variant="secondary" onClick={() => act("start", { first: "slot1" })} data-testid="veto-start-slot1-button" className="max-w-full min-w-0" title={match.teams?.[1]?.name}><span className="truncate">Первым: {match.teams?.[1]?.name}</span></Button>
        </div>
      </div>
    );
  }

  const st = v.state;
  const A = teamOf("A"), B = teamOf("B");
  const done = st.status === "completed";
  const mapState = {};
  st.steps.forEach((s, i) => {
    if (!s.done || !s.map) return;
    if (s.type === "ban" || s.type === "pick" || s.type === "decider") {
      const next = st.steps[i + 1];
      let side = null;
      if (next && next.type === "side" && next.done) side = next.team === "A" ? next.side : next.side === "CT" ? "T" : "CT"; // side of team A
      if (s.type !== "ban" && !side) side = "knife";
      mapState[s.map] = { type: s.type, team: s.team, sideA: side };
    }
  });
  const curTeam = cur?.team ? teamOf(cur.team) : null;
  const order = st.steps.filter((s) => s.type !== "side");

  return (
    <div className={cn("rounded-2xl overflow-hidden", readOnly ? "overlay-surface p-6" : "panel p-6 hero-glow")} data-testid="veto-panel">
      {/* header */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-6">
        <TeamHead team={A} letter="A" active={cur?.team === "A"} color="ct" />
        <div className="text-center min-w-[200px] max-w-[300px]">
          {v.coin !== null && v.coin !== undefined && <div className="text-[11px] text-[hsl(var(--muted-foreground))] mb-1 flex items-center justify-center gap-1 min-w-0" title={A?.name}><Coins className="h-3 w-3 shrink-0" /><span className="truncate">Монетка: первым ходит {A?.name}</span></div>}
          <AnimatePresence mode="wait">
            <motion.div key={cur?.index ?? "done"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              {done ? (
                <div className="font-display text-2xl font-bold text-primary inline-flex items-center gap-2"><Trophy className="h-5 w-5" /> Вето завершено</div>
              ) : (
                <>
                  <div className={cn("font-display text-3xl font-bold uppercase tracking-wide", cur?.type === "ban" ? "text-red-300" : cur?.type === "pick" ? "text-primary" : "text-white")} data-testid="veto-current-step">
                    {cur?.type === "ban" ? "Ban" : cur?.type === "pick" ? "Pick" : cur?.type === "side" ? "Выбор стороны" : "Decider"}
                  </div>
                  <div className="text-sm mt-0.5 truncate" title={curTeam?.name}><span className={cur?.team === "A" ? "ct-text" : "t-text"}>{curTeam?.name}</span></div>
                </>
              )}
            </motion.div>
          </AnimatePresence>
          {!done && (
            <motion.div animate={remaining <= 10 ? { opacity: [1, 0.5, 1] } : { opacity: 1 }} transition={remaining <= 10 ? { repeat: Infinity, duration: 1 } : {}}
              className={cn("mt-2 inline-flex items-center gap-1.5 font-mono tabular-nums text-2xl", remaining <= 0 ? "text-red-400" : remaining <= 10 ? "text-amber-300" : "text-white/80")} data-testid="veto-timer">
              <Timer className="h-4 w-4" /> {remaining <= 0 ? "ВРЕМЯ!" : `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`}
            </motion.div>
          )}
        </div>
        <TeamHead team={B} letter="B" active={cur?.team === "B"} color="t" right />
      </div>

      {/* sequence */}
      <div className="mt-5 flex items-center justify-center gap-1.5 flex-wrap" data-testid="veto-sequence">
        {order.map((s) => (
          <div key={s.index} className={cn("h-7 px-2.5 rounded-md text-[11px] font-semibold uppercase flex items-center gap-1 border",
            s.done ? "bg-[hsl(var(--surface-3))] border-transparent text-white/80" : cur && cur.index === s.index ? "border-white/70 text-white" : "border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))]",
            s.type === "ban" && s.done && "text-red-300", s.type === "pick" && s.done && "text-primary")}>
            <span className={s.team === "A" ? "ct-text" : s.team === "B" ? "t-text" : ""}>{s.team || "★"}</span>
            {s.type === "decider" ? "Decider" : s.type}
            {s.done && s.map && <span className="normal-case font-normal text-white/60">· {mapMeta(s.map).name}</span>}
          </div>
        ))}
      </div>

      {/* side choice */}
      {!done && cur?.type === "side" && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-6 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--surface-0))] p-5 text-center" data-testid="veto-side-choice">
          <div className="text-sm text-[hsl(var(--muted-foreground))] break-words"><span className={cur.team === "A" ? "ct-text" : "t-text"}>{curTeam?.name}</span> выбирает стартовую сторону на карте</div>
          <div className="font-display text-2xl font-bold mt-1">{mapMeta(st.steps[cur.index - 1]?.map).name}</div>
          {!readOnly && (
            <div className="mt-4 flex justify-center gap-3">
              <button data-testid="veto-side-ct-button" onClick={() => act("action", { team: cur.team, side: "CT" })} className="w-44 h-16 rounded-xl border-2 border-[hsl(var(--ct))] bg-[hsl(var(--ct)/0.12)] hover:bg-[hsl(var(--ct)/0.25)] transition-colors font-display text-xl font-bold ct-text inline-flex items-center justify-center gap-2"><Shield className="h-5 w-5" /> CT</button>
              <button data-testid="veto-side-t-button" onClick={() => act("action", { team: cur.team, side: "T" })} className="w-44 h-16 rounded-xl border-2 border-[hsl(var(--t))] bg-[hsl(var(--t)/0.12)] hover:bg-[hsl(var(--t)/0.25)] transition-colors font-display text-xl font-bold t-text inline-flex items-center justify-center gap-2"><Crosshair className="h-5 w-5" /> T</button>
            </div>
          )}
        </motion.div>
      )}

      {/* maps */}
      <div className={cn("mt-6 grid gap-3", readOnly ? (st.pool.length <= 7 ? "grid-cols-7" : "grid-cols-5") : "grid-cols-4")}>
        {st.pool.map((m) => {
          const ms = mapState[m];
          const clickable = !readOnly && !done && cur && (cur.type === "ban" || cur.type === "pick") && !ms;
          const byColor = ms && ms.type !== "decider" ? (ms.team === "A" ? "ct" : "t") : null;
          return (
            <div key={m} className="space-y-1.5">
              <MapTile map={m} state={ms?.type} by={byColor} side={ms?.sideA && ms.type !== "ban" ? ms.sideA : null} disabled={!clickable} highlight={clickable}
                onClick={() => clickable && act("action", { team: cur.team, map: m })} testId={`veto-map-tile-${m}`} />
              <div className="text-[11px] text-center text-[hsl(var(--muted-foreground))] h-4 truncate">
                {ms ? (ms.type === "decider" ? "десайдер" : `${ms.type === "ban" ? "бан" : "пик"}: ${teamOf(ms.team)?.name || ""}`) : clickable ? (cur.type === "ban" ? "нажмите, чтобы забанить" : "нажмите, чтобы пикнуть") : ""}
              </div>
            </div>
          );
        })}
      </div>

      {/* result */}
      {done && (
        <div className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3" data-testid="veto-final-maps">
          {(match.maps || []).map((fm, i) => (
            <div key={i} className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--surface-0))] p-3 min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-[hsl(var(--muted-foreground))] truncate" title={fm.picked_by === 0 || fm.picked_by === 1 ? match.teams?.[fm.picked_by]?.name : undefined}>Карта {i + 1} · {fm.picked_by === 0 || fm.picked_by === 1 ? `пик ${match.teams?.[fm.picked_by]?.name}` : "десайдер"}</div>
              <div className="font-display text-lg font-semibold">{mapMeta(fm.map).name}</div>
              <div className="text-xs mt-1 flex items-center gap-1.5 min-w-0"><span className="truncate" title={match.teams?.[0]?.name}>{match.teams?.[0]?.name}:</span> <SideBadge side={fm.a_start} /></div>
            </div>
          ))}
        </div>
      )}

      {!readOnly && (
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => act("undo")} disabled={!st.steps.some((s) => s.done)} data-testid="veto-undo-button"><Undo2 className="h-4 w-4 mr-1" /> Отменить ход</Button>
          <Button variant="ghost" size="sm" onClick={() => act("reset")} data-testid="veto-reset-button"><RotateCcw className="h-4 w-4 mr-1" /> Сбросить вето</Button>
        </div>
      )}
    </div>
  );
}

function TeamHead({ team, letter, active, color, right }) {
  return (
    <div className={cn("flex items-center gap-4 min-w-0", right && "flex-row-reverse text-right")} data-testid={`veto-team-${letter}`}>
      <div className={cn("rounded-xl p-0.5 shrink-0 transition-shadow", active && (color === "ct" ? "shadow-[0_0_0_2px_hsl(var(--ct)),0_0_30px_hsl(var(--ct)/0.5)]" : "shadow-[0_0_0_2px_hsl(var(--t)),0_0_30px_hsl(var(--t)/0.5)]"))}>
        <TeamLogo team={team} size={56} />
      </div>
      <div className="min-w-0">
        <div className={cn("text-[10px] uppercase tracking-[0.2em] font-semibold", color === "ct" ? "ct-text" : "t-text")}>Команда {letter}</div>
        <div title={team?.name} className={cn("font-display font-extrabold leading-tight tracking-tight line-clamp-2 break-words", (team?.name || "").length > 24 ? "text-lg" : "text-2xl")}>{team?.name || "TBD"}</div>
        {active && <div className="text-xs text-white/70 mt-0.5">сейчас ходит</div>}
      </div>
    </div>
  );
}
