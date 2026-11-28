import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import { Check, Lock, Maximize, Minimize, Volume2, VolumeX, ArrowLeft, Shield, Crosshair, Timer, Swords } from "lucide-react";
import { TeamLogo } from "@/components/common";
import { useApi } from "@/lib/live";
import { mapMeta } from "@/lib/cs2";
import { cn } from "@/lib/utils";

/* Big-screen (projector / TV) veto show: real CS2 map art + cinematic step animations. Read-only, live via WebSocket. */

const TEAM_COLOR = { A: "hsl(var(--primary))", B: "hsl(30 14% 92%)" };
const DUR = { intro: 3400, ban: 2700, pick: 3200, side: 3000, decider: 3400 };

// ---------------- sound (WebAudio synth, no files)
let actx = null;
function audio() {
  if (!actx) {
    try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { actx = null; }
  }
  return actx;
}
function play(kind) {
  const ctx = audio();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  const t = ctx.currentTime;
  const tone = (f0, f1, dur, type = "sine", vol = 0.25, delay = 0) => {
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t + delay); o.frequency.exponentialRampToValueAtTime(f1, t + delay + dur);
    g.gain.setValueAtTime(0.0001, t + delay); g.gain.exponentialRampToValueAtTime(vol, t + delay + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
    o.connect(g); g.connect(ctx.destination); o.start(t + delay); o.stop(t + delay + dur + 0.05);
  };
  if (kind === "ban") { tone(140, 40, 0.55, "sine", 0.5); tone(900, 200, 0.18, "square", 0.05); }
  else if (kind === "pick") { tone(220, 660, 0.35, "triangle", 0.25); tone(440, 880, 0.5, "sine", 0.18, 0.12); }
  else if (kind === "side") { tone(330, 330, 0.12, "square", 0.08); tone(495, 495, 0.25, "square", 0.08, 0.12); }
  else if (kind === "decider") { tone(110, 55, 1.0, "sawtooth", 0.12); tone(660, 990, 0.6, "sine", 0.15, 0.3); }
  else if (kind === "intro") { tone(80, 160, 0.9, "sine", 0.35); }
}

// ---------------- veto derivation
function derive(m) {
  const v = m?.veto;
  if (!v) return null;
  const st = v.state;
  const teamOf = (letter) => (letter ? m.teams?.[letter === "A" ? v.a_slot : 1 - v.a_slot] : null);
  const mapState = {};
  let pickNo = 0;
  st.steps.forEach((s, i) => {
    if (!s.done || !s.map || s.type === "side") return;
    const next = st.steps[i + 1];
    let sideA = null;
    if (next && next.type === "side") sideA = next.done ? (next.team === "A" ? next.side : next.side === "CT" ? "T" : "CT") : "pending";
    if (s.type !== "ban") pickNo += 1;
    mapState[s.map] = { type: s.type, team: s.team, sideA: s.type === "ban" ? null : sideA || "knife", order: s.type === "ban" ? null : pickNo };
  });
  const cur = st.steps.find((s) => !s.done) || null;
  return { v, st, A: teamOf("A"), B: teamOf("B"), teamOf, mapState, cur, done: st.status === "completed" };
}

const flip = (s) => (s === "CT" ? "T" : s === "T" ? "CT" : s);
const sideLabel = (s) => (s === "pending" ? "…" : !s || s === "knife" ? "нож" : s);

export default function ShowVeto() {
  const { mid } = useParams();
  const { data: m, error } = useApi(`/matches/${mid}`, { types: ["match"], filter: (x) => x.match_id === mid, poll: 4000 });
  const d = useMemo(() => derive(m), [m]);
  const [queue, setQueue] = useState([]);
  const [sound, setSound] = useState(true);
  const [fs, setFs] = useState(false);
  const [idle, setIdle] = useState(false);
  const prev = useRef({ count: null, started: null });
  const soundRef = useRef(sound);
  soundRef.current = sound;

  // preload map art
  useEffect(() => {
    (d?.st?.pool || m?.tournament?.map_pool || []).forEach((id) => { const meta = mapMeta(id); [meta.img, meta.icon].forEach((u) => { if (u) { const i = new Image(); i.src = u; } }); });
  }, [d?.st?.pool, m?.tournament?.map_pool]);

  // detect new veto steps -> queue takeovers
  useEffect(() => {
    if (!m) return;
    const started = m.veto?.started_at || null;
    const count = m.veto ? m.veto.state.steps.filter((s) => s.done).length : 0;
    const p = prev.current;
    if (p.count === null) { prev.current = { count, started }; return; }
    const ev = [];
    if (started && started !== p.started) {
      ev.push({ kind: "intro", key: `intro-${started}` });
      p.count = 0;
    }
    if (m.veto && count > p.count) {
      m.veto.state.steps.slice(p.count, count).forEach((s) => ev.push({ kind: s.type, step: s, key: `${started}-${s.index}` }));
    } else if (count < p.count) {
      setQueue([]);
    }
    if (!m.veto) setQueue([]);
    if (ev.length) setQueue((q) => [...q, ...ev]);
    prev.current = { count, started };
  }, [m]);

  const current = queue[0];
  useEffect(() => {
    if (!current) return;
    if (soundRef.current) play(current.kind);
    const t = setTimeout(() => setQueue((q) => q.slice(1)), DUR[current.kind] || 2800);
    return () => clearTimeout(t);
  }, [current]);

  // controls auto-hide + cursor
  useEffect(() => {
    let t;
    const wake = () => { setIdle(false); clearTimeout(t); t = setTimeout(() => setIdle(true), 2500); };
    wake();
    window.addEventListener("mousemove", wake);
    const onFs = () => setFs(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => { clearTimeout(t); window.removeEventListener("mousemove", wake); document.removeEventListener("fullscreenchange", onFs); };
  }, []);

  const toggleFs = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  }, []);

  const boardDone = d?.done && !current;

  return (
    <MotionConfig reducedMotion="user">
    <div className={cn("fixed inset-0 overflow-hidden bg-[hsl(0_0%_2%)] text-white select-none", idle && "cursor-none")} data-testid="show-veto-page">
      <Backdrop d={d} />

      {/* controls */}
      <div className={cn("absolute right-5 top-5 z-[60] flex items-center gap-2 transition-opacity duration-300", idle ? "opacity-0" : "opacity-100")}>
        <Link to={`/m/${mid}`} className="h-10 px-3 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center gap-1.5 text-sm" data-testid="show-veto-back-link"><ArrowLeft className="h-4 w-4" /> К матчу</Link>
        <button onClick={() => { audio(); setSound((x) => !x); }} className="h-10 w-10 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center" aria-label="Звук" data-testid="show-veto-sound-toggle">{sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}</button>
        <button onClick={toggleFs} className="h-10 px-3 rounded-lg bg-[hsl(var(--primary))] text-black font-semibold inline-flex items-center gap-1.5 text-sm" data-testid="show-veto-fullscreen-button">{fs ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />} {fs ? "Выйти" : "На весь экран"}</button>
      </div>

      {error && !m && <Center title="Нет связи с панелью" text={error} />}
      {m && !d && <Waiting m={m} />}
      {d && !boardDone && <Board m={m} d={d} dim={!!current} />}
      {d && boardDone && <FinalLineup m={m} d={d} />}

      <AnimatePresence>{current && d && <Takeover key={current.key} ev={current} d={d} m={m} />}</AnimatePresence>
    </div>
    </MotionConfig>
  );
}

function Backdrop({ d }) {
  const last = d ? [...d.st.steps].reverse().find((s) => s.done && s.map && s.type !== "ban") : null;
  const img = last ? mapMeta(last.map).img : null;
  return (
    <div className="absolute inset-0">
      <AnimatePresence>
        {img && (
          <motion.img key={img} src={img} alt="" initial={{ opacity: 0, scale: 1.1 }} animate={{ opacity: 0.22, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.2 }}
            className="absolute inset-0 h-full w-full object-cover blur-[6px]" />
        )}
      </AnimatePresence>
      <div className="absolute inset-0 bg-[radial-gradient(1200px_circle_at_50%_-10%,hsl(var(--primary)/0.18),transparent_60%)]" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/60 to-black" />
    </div>
  );
}

function Center({ title, text }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
      <div className="font-display text-[3vw] font-bold">{title}</div>
      {text && <div className="text-white/60 text-[1.2vw] mt-2">{text}</div>}
    </div>
  );
}

function MetaLine({ m, className }) {
  return (
    <div className={cn("flex items-center justify-center gap-[0.5em] uppercase whitespace-nowrap min-w-0", className)}>
      <span className="truncate" title={m.tournament?.name}>{m.tournament?.name}</span>
      <span className="shrink-0">· {m.code} · BO{m.best_of}</span>
    </div>
  );
}

function Waiting({ m }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center">
      <MetaLine m={m} className="text-[1vw] tracking-[0.4em] text-[hsl(var(--primary))] max-w-[80vw]" />
      <div className="mt-[3vh] flex items-center gap-[4vw]">
        <BigTeam team={m.teams?.[0]} color={TEAM_COLOR.A} />
        <div className="font-display text-[5vw] font-bold text-white/30">VS</div>
        <BigTeam team={m.teams?.[1]} color={TEAM_COLOR.B} />
      </div>
      <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 2 }} className="mt-[6vh] font-display text-[2vw] tracking-[0.3em] uppercase text-white/70">Скоро начнётся выбор карт</motion.div>
    </div>
  );
}

function BigTeam({ team, color }) {
  return (
    <div className="flex flex-col items-center gap-[1.5vh]">
      <div className="rounded-2xl p-1" style={{ boxShadow: `0 0 0 2px ${color}, 0 0 60px ${color}55` }}><TeamLogo team={team} size={Math.round(window.innerWidth * 0.09)} /></div>
      <div className={cn("font-display font-bold text-center leading-tight max-w-[34vw] line-clamp-2", (team?.name || "").length > 24 ? "text-[2.1vw]" : "text-[3vw]")}>{team?.name || "TBD"}</div>
    </div>
  );
}

// ---------------- board
function Board({ m, d, dim }) {
  const { st, A, B, cur, mapState, v } = d;
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(i); }, []);
  const remaining = Math.max(0, v.timer - Math.floor((now - new Date(v.step_started_at).getTime()) / 1000));
  const acting = cur?.team;
  const actColor = acting ? TEAM_COLOR[acting] : "#fff";
  const action = !cur ? "" : cur.type === "ban" ? "BAN" : cur.type === "pick" ? "PICK" : cur.type === "side" ? "ВЫБОР СТОРОНЫ" : "DECIDER";
  const sideMap = cur?.type === "side" ? st.steps[cur.index - 1]?.map : null;

  return (
    <motion.div animate={{ opacity: dim ? 0.25 : 1, scale: dim ? 0.98 : 1 }} transition={{ duration: 0.4 }} className="absolute inset-0 flex flex-col px-[3vw] pt-[3.5vh] pb-[3vh]" data-testid="show-veto-board">
      {/* header */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-[2vw]">
        <TeamBar team={A} letter="A" active={acting === "A"} />
        <div className="text-center w-[28vw] min-w-0">
          <MetaLine m={m} className="text-[0.85vw] tracking-[0.3em] text-white/50" />
          <AnimatePresence mode="wait">
            <motion.div key={cur?.index ?? "x"} initial={{ opacity: 0, y: 14, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.3 }}>
              <div className={cn("font-display font-bold leading-none mt-[1vh]", cur?.type === "side" ? "text-[2.6vw]" : "text-[4.6vw] tracking-[0.08em]")} style={{ color: cur?.type === "ban" ? "#f87171" : actColor }} data-testid="show-veto-action">{action}</div>
              <div className="text-[1.25vw] mt-[0.6vh] text-white/80 line-clamp-2">{cur?.type === "side" ? <><b style={{ color: actColor }}>{d.teamOf(acting)?.name}</b> выбирает сторону на {mapMeta(sideMap).name}</> : <>ход команды <b style={{ color: actColor }}>{d.teamOf(acting)?.name}</b></>}</div>
            </motion.div>
          </AnimatePresence>
          <div className={cn("mt-[1vh] inline-flex items-center gap-2 font-mono tabular-nums text-[1.6vw]", remaining <= 10 ? "text-red-400" : "text-white/70")}>
            <Timer className="h-[1.4vw] w-[1.4vw]" /> {remaining > 0 ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}` : "0:00"}
          </div>
        </div>
        <TeamBar team={B} letter="B" active={acting === "B"} right />
      </div>

      {/* posters */}
      <div className="flex-1 min-h-0 mt-[3vh] grid gap-[1.1vw]" style={{ gridTemplateColumns: `repeat(${st.pool.length}, minmax(0, 1fr))` }}>
        {st.pool.map((id, i) => (
          <Poster key={id} id={id} i={i} ms={mapState[id]} d={d}
            selectable={!!cur && (cur.type === "ban" || cur.type === "pick") && !mapState[id]} actColor={actColor} sideTarget={sideMap === id} />
        ))}
      </div>

      {/* timeline */}
      <div className="mt-[2.5vh] flex items-center justify-center gap-[0.5vw]" data-testid="show-veto-timeline">
        {st.steps.filter((s) => s.type !== "side").map((s) => {
          const isCur = cur && (cur.index === s.index || (cur.type === "side" && cur.index - 1 === s.index));
          const meta = s.map ? mapMeta(s.map) : null;
          return (
            <div key={s.index} className={cn("relative h-[5.2vh] min-w-[7.5vw] rounded-lg overflow-hidden border flex items-center gap-2 px-[0.7vw]",
              isCur ? "border-white/80" : s.done ? "border-white/10" : "border-white/10 border-dashed")}
              style={isCur ? { boxShadow: `0 0 24px ${actColor}66` } : undefined}>
              {meta?.img && <img src={meta.img} alt="" className={cn("absolute inset-0 h-full w-full object-cover", s.type === "ban" ? "grayscale opacity-25" : "opacity-45")} />}
              <div className="relative flex items-center gap-1.5 text-[0.8vw] font-bold uppercase">
                <span style={{ color: s.team ? TEAM_COLOR[s.team] : "#fff" }}>{s.team ? d.teamOf(s.team)?.tag || d.teamOf(s.team)?.name?.slice(0, 4) : "★"}</span>
                <span className={s.type === "ban" ? "text-red-300" : s.type === "pick" ? "text-[hsl(var(--primary-2))]" : "text-white"}>{s.type === "decider" ? "decider" : s.type}</span>
                {meta && <span className="normal-case font-semibold text-white/90">{meta.name}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

function TeamBar({ team, letter, active, right }) {
  const color = TEAM_COLOR[letter];
  const size = Math.round(window.innerWidth * 0.055);
  return (
    <div className={cn("flex items-center gap-[1.2vw] min-w-0", right && "flex-row-reverse text-right")} data-testid={`show-veto-team-${letter}`}>
      <motion.div className="rounded-2xl p-1 shrink-0" animate={active ? { boxShadow: [`0 0 0 2px ${color}, 0 0 20px ${color}55`, `0 0 0 2px ${color}, 0 0 60px ${color}aa`, `0 0 0 2px ${color}, 0 0 20px ${color}55`] } : { boxShadow: "0 0 0 1px rgba(255,255,255,0.12)" }}
        transition={active ? { repeat: Infinity, duration: 1.6 } : { duration: 0.3 }}>
        <TeamLogo team={team} size={size} />
      </motion.div>
      <div className="min-w-0">
        <div className="text-[0.8vw] uppercase tracking-[0.3em] font-semibold" style={{ color }}>Команда {letter}</div>
        <div title={team?.name} className={cn("font-display font-bold leading-tight line-clamp-2", (team?.name || "").length > 26 ? "text-[1.7vw]" : (team?.name || "").length > 16 ? "text-[2.1vw]" : "text-[2.6vw]")}>{team?.name || "TBD"}</div>
        <div className={cn("text-[0.9vw] font-semibold uppercase tracking-widest h-[1.4vw]", active ? "opacity-100" : "opacity-0")} style={{ color }}>● сейчас ходит</div>
      </div>
    </div>
  );
}

function Poster({ id, i, ms, d, selectable, actColor, sideTarget }) {
  const meta = mapMeta(id);
  const banned = ms?.type === "ban";
  const picked = ms && !banned;
  const team = ms?.team ? d.teamOf(ms.team) : null;
  const tColor = ms?.team ? TEAM_COLOR[ms.team] : "#fff";
  return (
    <motion.div layout initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0, scale: banned ? 0.94 : 1 }} transition={{ delay: i * 0.06, type: "spring", stiffness: 160, damping: 20 }}
      className="relative rounded-2xl overflow-hidden h-full border"
      style={{ borderColor: picked ? tColor : sideTarget ? "#fff" : "rgba(255,255,255,0.1)", boxShadow: picked ? `0 0 0 2px ${tColor}, 0 20px 60px ${tColor}44` : "0 20px 50px rgba(0,0,0,0.5)",
        background: `radial-gradient(120% 90% at 80% 10%, ${meta.c1} 0%, ${meta.c2} 70%)` }}
      data-testid={`show-veto-poster-${id}`}>
      {meta.img && <motion.img src={meta.img} alt={meta.name} draggable={false} className="absolute inset-0 h-full w-full object-cover"
        animate={{ filter: banned ? "grayscale(1) brightness(0.28)" : "grayscale(0) brightness(0.9)", scale: picked ? 1.08 : 1 }} transition={{ duration: 0.8 }} />}
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/90" />
      {selectable && <motion.div className="absolute inset-0 rounded-2xl" animate={{ boxShadow: [`inset 0 0 0 2px ${actColor}00`, `inset 0 0 0 2px ${actColor}cc`, `inset 0 0 0 2px ${actColor}00`] }} transition={{ repeat: Infinity, duration: 2, delay: i * 0.12 }} />}

      {meta.icon && <motion.img src={meta.icon} alt="" draggable={false} className="absolute left-1/2 top-[7%] -translate-x-1/2 w-[46%] drop-shadow-[0_10px_20px_rgba(0,0,0,0.7)]"
        animate={{ opacity: banned ? 0.35 : 1, filter: banned ? "grayscale(1)" : "grayscale(0)" }} />}

      {banned && (
        <>
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <motion.div initial={{ scaleX: 0, rotate: -62 }} animate={{ scaleX: 1, rotate: -62 }} transition={{ duration: 0.45, ease: "easeOut" }} className="absolute w-[220%] h-[0.5vh] bg-red-500/90 shadow-[0_0_20px_rgba(239,68,68,0.9)]" />
            <motion.div initial={{ scale: 2, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: -12 }} transition={{ type: "spring", stiffness: 260, damping: 14 }}
              className="relative rounded-lg border-[0.25vw] border-red-500 px-[0.9vw] py-[0.2vw] font-display text-[2vw] font-black text-red-400 tracking-widest bg-black/60">BAN</motion.div>
          </div>
        </>
      )}

      <div className="absolute left-0 right-0 bottom-0 p-[1vw]">
        {picked && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-[1vh] flex items-center gap-2">
            <span className="rounded-md px-2 py-0.5 text-[0.75vw] font-black uppercase tracking-wider text-black inline-flex items-center gap-1" style={{ background: ms.type === "decider" ? "#fff" : tColor }}>
              {ms.type === "decider" ? <Lock className="h-[0.8vw] w-[0.8vw]" /> : <Check className="h-[0.8vw] w-[0.8vw]" />}{ms.type === "decider" ? "Decider" : "Pick"}
            </span>
            <span className="text-[0.8vw] font-bold uppercase tracking-widest text-white/80">Карта {ms.order}</span>
          </motion.div>
        )}
        <div className={cn("font-display text-[1.9vw] font-bold leading-none drop-shadow-[0_3px_8px_rgba(0,0,0,0.9)]", banned && "text-white/45")}>{meta.name}</div>
        <div className="mt-[0.8vh] text-[0.8vw] h-[1.2vw] truncate" style={{ color: banned ? "#fca5a5" : tColor }}>
          {banned ? `бан · ${team?.name || ""}` : ms?.type === "pick" ? `пик · ${team?.name || ""}` : ms?.type === "decider" ? "решающая карта" : ""}
        </div>
        {picked && (
          <div className="mt-[1vh] grid grid-cols-2 gap-[0.4vw]">
            <SideChip team={d.A} side={ms.sideA} />
            <SideChip team={d.B} side={flip(ms.sideA)} />
          </div>
        )}
      </div>
    </motion.div>
  );
}

function SideChip({ team, side }) {
  const knife = !side || side === "knife" || side === "pending";
  return (
    <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}
      className={cn("rounded-md px-[0.4vw] py-[0.3vw] flex items-center gap-[0.35vw] text-[0.72vw] font-bold border",
        knife ? "border-white/20 bg-white/10" : side === "CT" ? "border-[hsl(var(--ct))] bg-[hsl(var(--ct)/0.25)]" : "border-[hsl(var(--t))] bg-[hsl(var(--t)/0.25)]")}>
      <TeamLogo team={team} size={Math.round(window.innerWidth * 0.011)} />
      <span className="truncate flex-1">{team?.tag || team?.name}</span>
      <span className={knife ? "text-white/70" : side === "CT" ? "ct-text" : "t-text"}>{sideLabel(side)}</span>
    </motion.div>
  );
}

// ---------------- cinematic takeover per step
function Takeover({ ev, d, m }) {
  const s = ev.step;
  const mapId = ev.kind === "side" ? d.st.steps[s.index - 1]?.map : s?.map;
  const meta = mapMeta(mapId);
  const team = s?.team ? d.teamOf(s.team) : null;
  const color = s?.team ? TEAM_COLOR[s.team] : "#fff";
  const dur = (DUR[ev.kind] || 2800) / 1000;
  const fromLeft = s?.team !== "B";

  if (ev.kind === "intro") {
    return (
      <motion.div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }} data-testid="show-veto-takeover">
        <motion.div initial={{ letterSpacing: "1.2em", opacity: 0 }} animate={{ letterSpacing: "0.4em", opacity: 1 }} transition={{ duration: 1.1 }} className="font-display text-[5vw] font-black text-[hsl(var(--primary))]">MAP VETO</motion.div>
        <div className="mt-[4vh] flex items-center gap-[5vw]">
          <motion.div initial={{ x: -200, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.4, type: "spring", stiffness: 120 }}><BigTeam team={d.A} color={TEAM_COLOR.A} /></motion.div>
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.8, type: "spring" }}><Swords className="h-[5vw] w-[5vw] text-white/40" /></motion.div>
          <motion.div initial={{ x: 200, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.4, type: "spring", stiffness: 120 }}><BigTeam team={d.B} color={TEAM_COLOR.B} /></motion.div>
        </div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3 }} className="mt-[5vh] text-[1.5vw] text-white/80 max-w-[80vw] text-center line-clamp-2">
          BO{m.best_of} · {d.v.coin !== null && d.v.coin !== undefined ? "монетка: " : ""}первым ходит <b style={{ color: TEAM_COLOR.A }}>{d.A?.name}</b>
        </motion.div>
      </motion.div>
    );
  }

  if (ev.kind === "side") {
    const chosen = s.side;
    const other = flip(chosen);
    const opp = d.teamOf(s.team === "A" ? "B" : "A");
    return (
      <motion.div className="absolute inset-0 z-50 overflow-hidden bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} data-testid="show-veto-takeover">
        {meta.img && <motion.img src={meta.img} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" initial={{ scale: 1.15 }} animate={{ scale: 1 }} transition={{ duration: dur }} />}
        <div className="absolute inset-0 grid grid-cols-2">
          {["CT", "T"].map((sd) => {
            const isChosen = sd === chosen;
            return (
              <motion.div key={sd} className={cn("relative flex flex-col items-center justify-center", sd === "CT" ? "bg-[hsl(var(--ct)/0.25)]" : "bg-[hsl(var(--t)/0.25)]")}
                initial={{ opacity: 0, x: sd === "CT" ? -120 : 120 }} animate={{ opacity: isChosen ? 1 : 0.45, x: 0, scale: isChosen ? 1.04 : 0.96 }} transition={{ delay: 0.2, duration: 0.6 }}>
                {sd === "CT" ? <Shield className="h-[9vw] w-[9vw] ct-text" /> : <Crosshair className="h-[9vw] w-[9vw] t-text" />}
                <div className={cn("font-display text-[8vw] font-black leading-none", sd === "CT" ? "ct-text" : "t-text")}>{sd}</div>
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} className="mt-[2vh] flex items-center gap-[1vw] text-[2vw] font-display font-bold max-w-[44vw] min-w-0">
                  <TeamLogo team={isChosen ? team : opp} size={Math.round(window.innerWidth * 0.035)} className="shrink-0" /> <span className="truncate">{(isChosen ? team : opp)?.name}</span>
                </motion.div>
              </motion.div>
            );
          })}
        </div>
        <motion.div initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="absolute top-[6vh] left-0 right-0 text-center">
          <div className="text-[1.2vw] uppercase tracking-[0.4em] text-white/70">выбор стороны · {meta.name}</div>
          <div className="mt-[1vh] text-[2.2vw] font-display font-bold px-[6vw] line-clamp-2"><span style={{ color }}>{team?.name}</span> начинает за <span className={chosen === "CT" ? "ct-text" : "t-text"}>{chosen}</span></div>
        </motion.div>
        <div className="absolute bottom-[6vh] left-0 right-0 text-center text-[1.1vw] text-white/60 px-[6vw] truncate">{opp?.name} — {other}</div>
      </motion.div>
    );
  }

  const word = ev.kind === "ban" ? "BAN" : ev.kind === "pick" ? "PICK" : "DECIDER";
  const wordColor = ev.kind === "ban" ? "#ef4444" : ev.kind === "pick" ? color : "#ffffff";
  const sub = ev.kind === "ban" ? `${team?.name} убирает карту` : ev.kind === "pick" ? `${team?.name} выбирает карту` : "решающая карта серии";
  return (
    <motion.div className="absolute inset-0 z-50 overflow-hidden bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.04 }} transition={{ duration: 0.35 }} data-testid="show-veto-takeover">
      {meta.img && (
        <motion.img src={meta.img} alt="" className="absolute inset-0 h-full w-full object-cover"
          initial={{ scale: 1.3, filter: "grayscale(0) brightness(0.8)" }}
          animate={{ scale: 1.02, filter: ev.kind === "ban" ? ["grayscale(0) brightness(0.8)", "grayscale(0) brightness(0.8)", "grayscale(1) brightness(0.3)"] : "grayscale(0) brightness(0.6)" }}
          transition={{ duration: dur, times: ev.kind === "ban" ? [0, 0.35, 0.6] : undefined, ease: "easeOut" }} />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-black/60" />
      <motion.div className="absolute inset-0 bg-white" initial={{ opacity: 0.55 }} animate={{ opacity: 0 }} transition={{ duration: 0.5 }} />
      {ev.kind === "decider" && <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.6, 0.25] }} transition={{ duration: 1.6 }} style={{ background: "radial-gradient(800px circle at 50% 45%, hsl(var(--primary)/0.45), transparent 60%)" }} />}

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {meta.icon && (
          <motion.img src={meta.icon} alt="" className="w-[14vw] drop-shadow-[0_20px_40px_rgba(0,0,0,0.8)]"
            initial={{ scale: 0.2, opacity: 0, rotate: -20 }} animate={{ scale: 1, opacity: 1, rotate: 0, filter: ev.kind === "ban" ? ["grayscale(0)", "grayscale(0)", "grayscale(1)"] : "grayscale(0)" }}
            transition={{ type: "spring", stiffness: 140, damping: 12, delay: 0.15, filter: { duration: dur, times: [0, 0.35, 0.6] } }} />
        )}
        <motion.div className="font-display text-[5vw] font-bold mt-[2vh] drop-shadow-[0_6px_20px_rgba(0,0,0,0.9)]" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.35 }}>{meta.name}</motion.div>
        <motion.div className="font-display font-black leading-none mt-[1vh] text-[11vw]" style={{ color: wordColor, textShadow: `0 0 60px ${wordColor}88` }}
          initial={{ scale: 2.4, opacity: 0, letterSpacing: "0.5em" }} animate={{ scale: 1, opacity: 1, letterSpacing: "0.12em" }} transition={{ delay: 0.55, type: "spring", stiffness: 200, damping: 16 }}>
          {word}
        </motion.div>
        {ev.kind === "ban" && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-[120%]" style={{ transform: "rotate(-14deg)" }}>
              <motion.div className="h-[1.4vh] bg-red-500 shadow-[0_0_40px_rgba(239,68,68,1)]" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.85, duration: 0.35, ease: "easeIn" }} style={{ originX: fromLeft ? 0 : 1 }} />
            </div>
          </div>
        )}
      </div>

      {team && (
        <motion.div className={cn("absolute bottom-[7vh] flex items-center gap-[1.2vw] max-w-[60vw]", fromLeft ? "left-[5vw]" : "right-[5vw] flex-row-reverse text-right")}
          initial={{ x: fromLeft ? -300 : 300, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.3, type: "spring", stiffness: 120, damping: 18 }}>
          <div className="rounded-2xl p-1 shrink-0" style={{ boxShadow: `0 0 0 2px ${color}, 0 0 40px ${color}88` }}><TeamLogo team={team} size={Math.round(window.innerWidth * 0.06)} /></div>
          <div className="min-w-0">
            <div className="text-[1vw] uppercase tracking-[0.3em] truncate" style={{ color }}>{sub}</div>
            <div className={cn("font-display font-bold leading-tight line-clamp-2", team.name.length > 26 ? "text-[2.2vw]" : "text-[3vw]")}>{team.name}</div>
          </div>
        </motion.div>
      )}
      {!team && <motion.div className="absolute bottom-[8vh] left-0 right-0 text-center text-[1.6vw] uppercase tracking-[0.4em] text-white/80" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}>{sub} · сторона — нож</motion.div>}
    </motion.div>
  );
}

// ---------------- final lineup
function FinalLineup({ m, d }) {
  const maps = (m.maps || []).length ? m.maps : [];
  const t0 = m.teams?.[0], t1 = m.teams?.[1];
  return (
    <div className="absolute inset-0 flex flex-col px-[4vw] pt-[5vh] pb-[5vh]" data-testid="show-veto-final">
      <div className="text-center">
        <MetaLine m={m} className="text-[1vw] tracking-[0.35em] text-white/50 max-w-[80vw] mx-auto" />
        <motion.div initial={{ opacity: 0, letterSpacing: "0.8em" }} animate={{ opacity: 1, letterSpacing: "0.25em" }} transition={{ duration: 0.9 }} className="font-display text-[3.4vw] font-black mt-[1vh]">КАРТЫ МАТЧА</motion.div>
        <div className="mt-[1.5vh] flex items-center justify-center gap-[2vw] text-[2vw] font-display font-bold">
          <span className="flex items-center gap-[0.8vw] min-w-0 max-w-[40vw]"><TeamLogo team={t0} size={Math.round(window.innerWidth * 0.032)} className="shrink-0" /><span className="truncate" title={t0?.name}>{t0?.name}</span></span>
          <span className="text-white/30 shrink-0">vs</span>
          <span className="flex items-center gap-[0.8vw] min-w-0 max-w-[40vw]"><span className="truncate" title={t1?.name}>{t1?.name}</span><TeamLogo team={t1} size={Math.round(window.innerWidth * 0.032)} className="shrink-0" /></span>
        </div>
      </div>
      <div className="flex-1 min-h-0 mt-[4vh] grid gap-[1.5vw] w-full mx-auto" style={{ gridTemplateColumns: `repeat(${Math.max(1, maps.length)}, minmax(0, 1fr))`, maxWidth: `${Math.max(1, maps.length) * (maps.length > 3 ? 19 : 31)}vw` }}>
        {maps.map((mp, i) => {
          const meta = mapMeta(mp.map);
          const pickTeam = mp.picked_by === 0 ? t0 : mp.picked_by === 1 ? t1 : null;
          const s0 = mp.a_start, s1 = flip(mp.a_start);
          return (
            <motion.div key={i} initial={{ opacity: 0, y: 60, rotateX: 20 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ delay: 0.3 + i * 0.25, type: "spring", stiffness: 110, damping: 18 }}
              className="relative rounded-3xl overflow-hidden border border-white/15 shadow-[0_30px_80px_rgba(0,0,0,0.6)]" style={{ background: `radial-gradient(120% 90% at 80% 10%, ${meta.c1} 0%, ${meta.c2} 70%)` }} data-testid="show-veto-final-map">
              {meta.img && <img src={meta.img} alt={meta.name} className="absolute inset-0 h-full w-full object-cover" />}
              <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/10 to-black/95" />
              <div className="absolute top-[3vh] left-[1.5vw] text-[1vw] font-black uppercase tracking-[0.3em] text-[hsl(var(--primary))]">Карта {i + 1}</div>
              {meta.icon && <img src={meta.icon} alt="" className="absolute right-[1.5vw] top-[2vh] w-[5vw] drop-shadow-xl" />}
              <div className="absolute left-0 right-0 bottom-0 p-[1.6vw]">
                <div className="font-display text-[3.4vw] font-bold leading-none">{meta.name}</div>
                <div className="mt-[1vh] text-[1.1vw] text-white/75 line-clamp-2">{pickTeam ? <>пик · <b className="text-white">{pickTeam.name}</b></> : "десайдер · сторона ножом"}</div>
                <div className="mt-[2vh] grid grid-cols-2 gap-[0.8vw]">
                  <FinalSide team={t0} side={s0} />
                  <FinalSide team={t1} side={s1} />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

function FinalSide({ team, side }) {
  const knife = !side || side === "knife";
  return (
    <div className={cn("rounded-xl px-[0.8vw] py-[0.8vh] flex items-center gap-[0.6vw] border min-w-0",
      knife ? "border-white/20 bg-black/50" : side === "CT" ? "border-[hsl(var(--ct))] bg-[hsl(var(--ct)/0.22)]" : "border-[hsl(var(--t))] bg-[hsl(var(--t)/0.22)]")}>
      <TeamLogo team={team} size={Math.round(window.innerWidth * 0.018)} className="shrink-0" />
      <span className="font-semibold text-[1vw] truncate flex-1 min-w-0" title={team?.name}>{team?.name}</span>
      <span className={cn("shrink-0 font-display font-black text-[1.4vw]", knife ? "text-white/70" : side === "CT" ? "ct-text" : "t-text")}>{knife ? "НОЖ" : side}</span>
    </div>
  );
}

