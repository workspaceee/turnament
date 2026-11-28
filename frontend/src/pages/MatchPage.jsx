import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Rocket, Terminal, Trophy, RotateCcw, CheckCircle2, XCircle, MonitorPlay, Tv, Radio, Map as MapIcon, Server as ServerIcon, Pause, Play, Bot, Info, Pencil, Check, SlidersHorizontal, Users, Crown, Lock , AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import VetoPanel from "@/components/VetoPanel";
import ResultDialog from "@/components/ResultDialog";
import HoldButton from "@/components/HoldButton";
import MapTile from "@/components/MapTile";
import { StatusPill, TeamLogo, PlayerAvatar, SideBadge, Panel, Field, Loading } from "@/components/common";
import { useCascade } from "@/components/Cascade";
import { useApi } from "@/lib/live";
import { call } from "@/lib/api";
import { mapMeta, seriesScore, SERVER_STATE, fmtTime, ALL_MAPS } from "@/lib/cs2";
import { cn } from "@/lib/utils";

export default function MatchPage() {
  const { mid } = useParams();
  const nav = useNavigate();
  const run = useCascade();
  const { data: m, setData, reload } = useApi(`/matches/${mid}`, { types: ["match", "bracket"], filter: (x) => x.match_id === mid || x.type === "bracket", poll: 10000 });
  const { data: servers } = useApi("/servers", { types: ["servers", "server"] });
  useEffect(() => {
    if (m?.tournament_id) window.dispatchEvent(new CustomEvent("cs2:tournament", { detail: m.tournament_id }));
  }, [m?.tournament_id]);
  const [result, setResult] = useState(false);
  const [mapsDlg, setMapsDlg] = useState(false);
  const [panelUrl, setPanelUrl] = useState(localStorage.getItem("cs2panel.panelUrl") || "");
  const [launching, setLaunching] = useState(false);
  const [launchLog, setLaunchLog] = useState(null);

  if (!m) return <Loading />;
  const A = m.teams?.[0], B = m.teams?.[1];
  const sc = seriesScore(m);
  const playable = A && B && !A.bye && !B.bye;
  const srvId = m.server_id || m.tournament?.default_server_id;
  const srv = (servers || []).find((s) => s.id === srvId);
  const st = SERVER_STATE[srv?.runtime?.state] || SERVER_STATE.offline;
  const vetoDone = m.veto?.state?.status === "completed";
  const started = ["live", "paused", "awaiting_confirmation", "finished"].includes(m.status);
  const showVeto = playable && !started && m.status !== "ready_to_launch" ? true : (m.veto && !vetoDone && !started);
  const mapsReady = (m.maps?.length || 0) >= m.best_of;
  const boLocked = !!(m.veto || m.result || started);

  const patch = async (body, msg) => {
    const r = await call("patch", `/matches/${mid}`, body, { success: msg }).catch(() => null);
    if (r) setData(r);
  };
  const launch = async (mode) => {
    setLaunching(true);
    if (panelUrl) localStorage.setItem("cs2panel.panelUrl", panelUrl);
    const r = await call("post", `/matches/${mid}/launch`, { server_id: srvId, mode, panel_url: mode === "matchzy" && panelUrl ? panelUrl : null }).catch(() => null);
    setLaunching(false);
    if (r) {
      setLaunchLog(r.results);
      r.ok ? toast.success(mode === "matchzy" ? "Конфиг матча отправлен в MatchZy" : "Матч запущен через RCON") : toast.error("Запуск прерван — см. журнал команд");
      reload();
    }
  };
  const qa = async (action, label) => {
    const r = await call("post", `/servers/${srvId}/action`, { action }).catch(() => null);
    if (r) r.ok ? toast.success(label) : toast.error(`RCON: ${r.error}`);
  };

  const noMatchzy = srv?.capabilities?.matchzy === false;
  const srvOffline = !!srv && srv.runtime?.state !== "online";
  const steps = [
    { id: "veto", label: "Вето карт", sub: vetoDone || mapsReady ? `${m.maps.length} ${plural(m.maps.length, "карта", "карты", "карт")}` : m.veto ? "идёт" : m.status === "finished" ? "без вето" : "не начато", done: vetoDone || mapsReady || started || m.status === "finished" },
    { id: "server", label: "Сервер", sub: srv ? srv.name : m.status === "finished" ? "не использовался" : "не выбран", done: started || m.status === "finished" },
    { id: "game", label: "Игра", sub: ["live", "paused"].includes(m.status) ? (m.status === "paused" ? "пауза" : "в эфире") : started ? "сыграна" : "—", done: ["awaiting_confirmation", "finished"].includes(m.status) },
    { id: "result", label: "Результат", sub: m.status === "finished" ? `${sc[0]}:${sc[1]}` : m.status === "awaiting_confirmation" ? "ждёт подтверждения" : "—", done: m.status === "finished" },
  ];
  const cur = steps.findIndex((s) => !s.done);

  return (
    <div className="px-8 py-6 max-w-[1680px]">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <Link to={`/t/${m.tournament_id}/bracket`} className="text-sm text-[hsl(var(--muted-foreground))] hover:text-white inline-flex items-center gap-1.5 transition-colors" data-testid="match-back-link"><ArrowLeft className="h-4 w-4" /> К сетке</Link>
        <div className="flex flex-wrap items-center gap-2">
          <a href={`/overlay/match/${mid}`} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost" data-testid="match-overlay-score-link"><MonitorPlay className="h-4 w-4" /> Оверлей счёта</Button></a>
          <a href={`/overlay/veto/${mid}`} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost" data-testid="match-overlay-veto-link"><MonitorPlay className="h-4 w-4" /> Оверлей вето</Button></a>
          <a href={`/show/veto/${mid}`} target="_blank" rel="noreferrer"><Button size="sm" variant="secondary" data-testid="match-show-veto-link"><Tv className="h-4 w-4" /> Вето на большой экран</Button></a>
        </div>
      </div>

      {/* scoreboard */}
      <div className="panel hero-glow noise overflow-hidden mb-4" data-testid="match-header">
        <div className="flex items-center justify-between gap-4 px-6 h-11 border-b border-[hsl(var(--border))] text-xs">
          <span className="flex items-center gap-2 min-w-0 text-[hsl(var(--muted-foreground))]"><span className="font-mono font-semibold text-white shrink-0">{m.code}</span><span className="shrink-0">·</span><span className="shrink-0">{m.label || (m.bracket === "lower" ? `Нижняя сетка, раунд ${m.round}` : `Раунд ${m.round}`)}</span><span className="shrink-0">·</span><span className="truncate" title={m.tournament?.name}>{m.tournament?.name}</span></span>
          <span className="flex items-center gap-2 shrink-0"><span className="font-bold font-mono">BO{m.best_of}</span><StatusPill status={m.status} /></span>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-6 xl:gap-10 px-6 xl:px-8 py-7">
          <TeamBig team={A} right winner={m.result && m.result.winner_slot === 0} />
          <div className="text-center min-w-[170px]">
            <div className="t-score text-[64px]" data-testid="match-series-score">
              <span className={cn(m.result?.winner_slot === 0 && "text-emerald-300")}>{sc[0]}</span>
              <span className="text-[hsl(var(--subtle-foreground))] mx-3">:</span>
              <span className={cn(m.result?.winner_slot === 1 && "text-emerald-300")}>{sc[1]}</span>
            </div>
            {m.live && ["live", "paused"].includes(m.status) && (
              <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[hsl(var(--live)/0.45)] bg-[hsl(var(--live)/0.1)] px-3 h-8 text-sm" data-testid="match-live-score">
                <span className="h-2 w-2 rounded-full bg-[hsl(var(--live))] live-dot" /> Карта {(m.live.map_number || 0) + 1}: <span className="font-mono font-semibold tabular-nums">{m.live.score_a}:{m.live.score_b}</span>
              </div>
            )}
            {m.result?.type === "walkover" && <div className="mt-2 text-xs font-semibold text-amber-300">Техническая победа</div>}
          </div>
          <TeamBig team={B} winner={m.result && m.result.winner_slot === 1} />
        </div>
      </div>

      {/* workflow stepper */}
      {playable && (
        <div className="grid grid-cols-4 gap-2 mb-6" data-testid="match-stepper">
          {steps.map((s, i) => (
            <div key={s.id} data-testid={`match-step-${s.id}`} className={cn("relative rounded-xl border px-4 h-[58px] flex items-center gap-3 overflow-hidden",
              s.done ? "border-[hsl(var(--success)/0.3)] bg-[hsl(var(--success)/0.06)]" : i === cur ? "border-[hsl(var(--primary)/0.55)] bg-[hsl(var(--primary)/0.08)]" : "border-[hsl(var(--border))] bg-[hsl(var(--surface-1))]")}>
              <span className={cn("h-7 w-7 rounded-full flex items-center justify-center text-xs font-extrabold font-display shrink-0",
                s.done ? "bg-[hsl(var(--success))] text-black" : i === cur ? "bg-[hsl(var(--primary))] text-black" : "bg-[hsl(var(--surface-3))] text-[hsl(var(--muted-foreground))]")}>{s.done ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}</span>
              <div className="min-w-0"><div className={cn("text-sm font-semibold truncate", !s.done && i !== cur && "text-[hsl(var(--muted-foreground))]")}>{s.label}</div><div className="text-xs text-[hsl(var(--muted-foreground))] truncate">{s.sub}</div></div>
              {i === cur && <span className="absolute bottom-0 left-0 right-0 h-0.5 brand-gradient-x" />}
            </div>
          ))}
        </div>
      )}

      {m.pending_result && (
        <div className="mb-6 rounded-2xl border border-amber-400/60 bg-[hsl(42_60%_9%)] p-5 flex flex-wrap items-center gap-x-5 gap-y-3 shadow-[0_0_0_4px_rgba(251,191,36,0.06)]" data-testid="match-pending-result-banner">
          <div className="h-11 w-11 rounded-xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center shrink-0"><Radio className="h-5 w-5 text-amber-300" /></div>
          <div className="flex-1 min-w-[280px]">
            <div className="font-semibold break-words">MatchZy сообщил итог серии: <span className="font-mono">{m.pending_result.series_score?.[0]}:{m.pending_result.series_score?.[1]}</span> — победитель {m.teams?.[m.pending_result.winner_slot]?.name}</div>
            <div className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">{(m.pending_result.maps || []).map((x) => `${mapMeta(x.map).name} ${x.score_a}:${x.score_b}`).join(" · ")} · получено {fmtTime(m.pending_result.received_at)}</div>
          </div>
          <Button variant="ghost" onClick={async () => { const r = await call("post", `/matches/${mid}/dismiss-pending`, {}).catch(() => null); if (r) setData(r); }} data-testid="match-dismiss-pending-button"><XCircle className="h-4 w-4" /> Отклонить</Button>
          <Button variant="secondary" onClick={() => setResult(true)} data-testid="match-edit-pending-button"><Pencil className="h-4 w-4" /> Исправить</Button>
          <Button onClick={() => run(`/matches/${mid}/confirm`, {}, { success: "Результат подтверждён — сетка обновлена", onDone: reload })} className="bg-amber-400 text-black hover:bg-amber-300" data-testid="match-confirm-result-button"><CheckCircle2 className="h-4 w-4" /> Подтвердить и продвинуть</Button>
        </div>
      )}

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-8 space-y-6 min-w-0">
          {!playable && <div className="panel p-6 text-sm text-[hsl(var(--muted-foreground))] flex items-center gap-3"><Info className="h-5 w-5" /> {m.status === "bye" ? "Это bye — команда проходит автоматически." : "Ожидаем обе команды — они появятся после предыдущих матчей."}</div>}
          {playable && showVeto && <VetoPanel match={m} onChange={setData} />}
          {playable && (
            <Panel title="Карты серии" icon={MapIcon} testId="match-maps-panel"
              right={!started && <Button size="sm" variant="ghost" onClick={() => setMapsDlg(true)} data-testid="match-set-maps-button"><Pencil className="h-3.5 w-3.5" /> Задать вручную</Button>}>
              {!m.maps?.length ? <div className="text-sm text-[hsl(var(--muted-foreground))] py-2">Карты появятся после вето — или задайте их вручную без вето.</div> : (
                <div className={cn("grid gap-4", m.maps.length >= 5 ? "grid-cols-5" : m.maps.length === 1 ? "grid-cols-2" : "grid-cols-3")}>
                  {m.maps.map((mp, i) => {
                    const live = m.live && ["live", "paused"].includes(m.status) && (m.live.map_number || 0) === i;
                    return (
                      <div key={i} className="space-y-2" data-testid="match-map-card">
                        <MapTile map={mp.map} compact disabled state={!m.veto ? null : mp.picked_by === null || mp.picked_by === undefined ? "decider" : "pick"} by={mp.picked_by === 0 ? "ct" : mp.picked_by === 1 ? "t" : null} />
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[hsl(var(--muted-foreground))] shrink-0">Карта {i + 1}</span>
                          <span className="flex items-center gap-1.5 min-w-0 text-[hsl(var(--muted-foreground))]"><span className="truncate max-w-[70px]">{A?.tag || A?.name?.slice(0, 4)}</span> <SideBadge side={mp.a_start} /></span>
                        </div>
                        <div className={cn("rounded-lg border h-9 flex items-center justify-center t-score text-base",
                          mp.status === "finished" ? "border-emerald-500/30 bg-emerald-500/5" : live ? "border-[hsl(var(--live)/0.5)] bg-[hsl(var(--live)/0.08)] text-[hsl(var(--live))]" : "border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))]")}>
                          {mp.status === "finished" ? `${mp.score_a} : ${mp.score_b}` : live ? `${m.live.score_a} : ${m.live.score_b}` : mp.status === "skipped" ? <span className="text-xs font-normal">не игралась</span> : "— : —"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>
          )}
          {m.live?.events?.length > 0 && (
            <Panel title="События MatchZy" icon={Radio} testId="match-live-feed">
              <div className="space-y-1 max-h-64 overflow-auto font-mono text-xs">
                {m.live.events.map((e, i) => <div key={i} className="flex gap-3 py-0.5"><span className="text-[hsl(var(--muted-foreground))] shrink-0">{fmtTime(e.ts).split(", ")[1]}</span><span className="ct-text w-28 shrink-0 truncate">{e.event}</span><span className="min-w-0 break-words">{e.summary}</span></div>)}
              </div>
            </Panel>
          )}
        </div>

        <div className="col-span-4 space-y-6 min-w-0">
          {playable && (
            <Panel title="Результат" icon={Trophy} testId="match-result-panel">
              <div className="flex flex-col gap-2">
                <Button className="h-11" onClick={() => setResult(true)} data-testid="match-enter-result-button"><Trophy className="h-4 w-4" /> {m.result ? "Изменить счёт" : "Ввести счёт серии"}</Button>
                {(m.result || m.veto || started || m.status === "ready_to_launch") && (
                  <HoldButton tone="warn" className="h-10" onConfirm={() => run(`/matches/${mid}/reset`, {}, { success: "Матч сброшен — можно переиграть", onDone: reload })} testId="match-reset-hold-button" title="Удерживайте, чтобы сбросить вето, сервер и счёт"><RotateCcw className="h-4 w-4" /> Переиграть пару</HoldButton>
                )}
                {(m.result || m.veto || started || m.status === "ready_to_launch") && <div className="text-[11px] text-[hsl(var(--muted-foreground))] text-center">Удерживайте кнопку — вето, сервер и счёт сбросятся</div>}
              </div>
            </Panel>
          )}

          {playable && (
            <Panel title="Параметры матча" icon={SlidersHorizontal} testId="match-settings-panel">
              <div className="space-y-4">
                <Field label="Формат серии" hint={boLocked ? "Меняется до начала вето. Сбросьте матч, чтобы изменить." : undefined}>
                  <div className={cn("grid grid-cols-3 gap-1 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--surface-0))] p-1", boLocked && "opacity-60")}>
                    {[1, 3, 5].map((b) => (
                      <button key={b} type="button" disabled={boLocked} onClick={() => patch({ best_of: b }, `Формат: BO${b}`)} data-testid={`match-bo-${b}`}
                        className={cn("h-8 rounded-md text-sm font-bold transition-colors inline-flex items-center justify-center gap-1", m.best_of === b ? "bg-[hsl(var(--primary))] text-black" : "text-[hsl(var(--muted-foreground))] hover:text-white hover:bg-[hsl(var(--surface-2))] disabled:hover:bg-transparent")}>
                        {boLocked && m.best_of === b && <Lock className="h-3 w-3" />}BO{b}
                      </button>
                    ))}
                  </div>
                </Field>
                {m.status !== "finished" && (
                  <Field label="Сервер матча">
                    <select value={m.server_id || ""} onChange={(e) => e.target.value ? patch({ server_id: e.target.value }, "Сервер назначен") : patch({ clear_server: true }, "Сервер отвязан")} className="select-native h-10" data-testid="match-server-select">
                      <option value="">{m.tournament?.default_server_id ? "По умолчанию турнира" : "— выберите сервер —"}</option>
                      {(servers || []).map((s) => <option key={s.id} value={s.id}>{s.name} · {(SERVER_STATE[s.runtime?.state] || SERVER_STATE.offline).label}{s.current_match && s.current_match.id !== mid ? ` · занят ${s.current_match.code}` : ""}</option>)}
                    </select>
                  </Field>
                )}
              </div>
            </Panel>
          )}

          {playable && m.status !== "finished" && (
            <Panel title="Запуск и управление" icon={ServerIcon} testId="match-server-panel">
              {!servers?.length && <div className="text-sm text-[hsl(var(--muted-foreground))]">Нет серверов — <Link to="/servers" className="text-[hsl(var(--primary))] hover:underline">добавьте сервер</Link>.</div>}
              {servers?.length > 0 && !srv && <div className="text-sm text-[hsl(var(--muted-foreground))]">Выберите сервер в «Параметрах матча».</div>}
              {srv && (
                <>
                  <div className="panel-inset p-3 text-xs space-y-1">
                    <div className="flex items-center gap-2 text-sm min-w-0"><span className={cn("h-2 w-2 rounded-full shrink-0", st.dot)} /> <span className="font-semibold truncate" title={srv.name}>{srv.name}</span> <span className="text-[hsl(var(--muted-foreground))] shrink-0">· {st.label}</span></div>
                    <div className="font-mono text-[hsl(var(--muted-foreground))] break-all">{srv.host}:{srv.port} · {srv.runtime?.map || "—"} · {srv.runtime?.players ?? 0} игр. / {srv.runtime?.bots ?? 0} бот.</div>
                    {srv.runtime?.last_error && <div className="text-red-300 break-words">{srv.runtime.last_error}</div>}
                  </div>
                  {!noMatchzy && (
                    <Field label="Адрес панели для MatchZy" hint="Сервер должен до него достучаться. Пусто — текущий адрес." className="mt-4">
                      <Input value={panelUrl} onChange={(e) => setPanelUrl(e.target.value.trim())} placeholder="http://192.168.1.10:8001" className="h-9 font-mono text-xs" data-testid="match-panel-url-input" />
                    </Field>
                  )}
                  <div className="grid grid-cols-2 gap-2 mt-4">
                    <Button className="h-11" disabled={launching || !mapsReady || noMatchzy || srvOffline} onClick={() => launch("matchzy")} data-testid="match-launch-matchzy-button" title={srvOffline ? "Сервер не в сети" : noMatchzy ? "На сервере не установлен MatchZy" : !mapsReady ? "Сначала завершите вето" : ""}><Rocket className="h-4 w-4" /> MatchZy</Button>
                    <Button className="h-11" variant="secondary" disabled={launching || srvOffline} title={srvOffline ? "Сервер не в сети" : undefined} onClick={() => launch("rcon")} data-testid="match-launch-rcon-button"><Terminal className="h-4 w-4" /> RCON + пресет</Button>
                  </div>
                  {srvOffline && <div className="text-[11px] text-red-300 mt-2 flex gap-1.5" data-testid="match-server-offline-hint"><AlertTriangle className="h-3.5 w-3.5 shrink-0" /> Сервер не в сети — запуск недоступен. {srv.runtime?.last_error || ""}</div>}
                  {noMatchzy ? (
                    <div className="text-[11px] text-amber-200/90 mt-2 flex gap-1.5" data-testid="match-no-matchzy-hint"><AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300" /> На этом сервере нет MatchZy — запускайте через «RCON + пресет», счёт серии введите вручную.</div>
                  ) : !mapsReady && <div className="text-[11px] text-amber-200/90 mt-2">Запуск через MatchZy станет доступен после вето ({m.maps?.length || 0}/{m.best_of} карт).</div>}
                  {launchLog && (
                    <div className="mt-3 panel-inset p-2 font-mono text-[11px] max-h-40 overflow-auto space-y-0.5" data-testid="match-launch-log">
                      {launchLog.map((x, i) => <div key={i} className={cn("break-words", x.ok ? (x.warning ? "text-amber-300" : "text-white/80") : "text-red-300")}>{x.ok ? (x.warning ? "⚠" : "✓") : "✖"} {x.command}{!x.ok && ` — ${x.error}`}{x.ok && x.warning && ` — ${x.warning}`}</div>)}
                    </div>
                  )}
                  <div className="eyebrow mt-5 mb-2">Быстрые команды</div>
                  <div className="grid grid-cols-3 gap-2">
                    <Button size="sm" variant="secondary" onClick={() => qa("pause", "Пауза")} data-testid="match-quick-pause"><Pause className="h-3.5 w-3.5" /> Пауза</Button>
                    <Button size="sm" variant="secondary" onClick={() => qa("unpause", "Пауза снята")} data-testid="match-quick-unpause"><Play className="h-3.5 w-3.5" /> Снять</Button>
                    <Button size="sm" variant="secondary" onClick={() => qa("kick_bots", "Боты кикнуты")} data-testid="match-quick-kickbots"><Bot className="h-3.5 w-3.5" /> Боты</Button>
                  </div>
                  <Button variant="ghost" size="sm" className="w-full mt-2" onClick={() => nav(`/servers/${srv.id}?match=${mid}`)} data-testid="match-open-console-button"><Terminal className="h-4 w-4" /> Полная RCON-панель и бэкапы</Button>
                </>
              )}
            </Panel>
          )}

          {playable && (
            <Panel title="Составы" icon={Users} bodyClass="p-0">
              <div className="grid grid-cols-2 divide-x divide-[hsl(var(--border))]">
                {[A, B].map((t, i) => (
                  <div key={i} className="p-4 min-w-0">
                    <div className="flex items-center gap-2 mb-3"><TeamLogo team={t} size={22} /><span className="font-semibold text-sm truncate" title={t.name}>{t.name}</span></div>
                    <div className="space-y-1.5">
                      {(t.players || []).map((p) => (
                        <div key={p.id} className="flex items-center gap-2 text-xs min-w-0">
                          <PlayerAvatar player={p} size={20} />
                          <span className="truncate font-medium" title={p.nickname}>{p.nickname}</span>
                          {p.role === "captain" && <Crown className="h-3 w-3 text-amber-300 shrink-0" />}
                          {(p.role === "coach" || p.role === "sub") && <span className="shrink-0 text-[10px] text-[hsl(var(--muted-foreground))]">{p.role === "coach" ? "трен." : "зап."}</span>}
                        </div>
                      ))}
                      {!t.players?.length && <div className="text-xs text-[hsl(var(--muted-foreground))]">нет игроков</div>}
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      </div>
      <ResultDialog match={m} open={result} onOpenChange={setResult} onDone={reload} />
      <MapsDialog m={m} open={mapsDlg} onOpenChange={setMapsDlg} onSaved={setData} />
    </div>
  );
}

const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };

const nameSize = (n = "") => (n.length > 44 ? "text-[18px]" : n.length > 34 ? "text-[20px]" : n.length > 22 ? "text-[24px]" : n.length > 14 ? "text-[27px]" : "text-[30px]");

function TeamBig({ team, right, winner }) {
  return (
    <div className={cn("flex items-center gap-5 min-w-0", right && "flex-row-reverse text-right")}>
      <div className={cn("rounded-2xl p-1 shrink-0 transition-shadow", winner && "shadow-[0_0_0_2px_rgb(52,211,153),0_0_36px_rgba(52,211,153,0.35)]")}><TeamLogo team={team} size={84} /></div>
      <div className="min-w-0">
        <div title={team?.name} className={cn("font-display leading-tight font-extrabold tracking-tight line-clamp-2 [overflow-wrap:anywhere]", nameSize(team?.name))}>{team ? (team.bye ? "BYE" : team.name) : "TBD"}</div>
        <div className={cn("flex flex-wrap items-center gap-2 mt-1.5", right && "justify-end")}>
          {team?.tag && <span className="t-meta truncate max-w-[140px]">{team.tag}</span>}
          {team?.seed && <span className="text-[11px] font-mono rounded bg-[hsl(var(--surface-3))] px-1.5 py-0.5 text-[hsl(var(--muted-foreground))]">посев #{team.seed}</span>}
          {winner && <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">Победитель</span>}
        </div>
      </div>
    </div>
  );
}

function MapsDialog({ m, open, onOpenChange, onSaved }) {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    if (open) setRows(Array.from({ length: m.best_of }, (_, i) => ({ map: m.maps?.[i]?.map || m.tournament?.map_pool?.[i] || "", a_start: m.maps?.[i]?.a_start || "knife" })));
  }, [open, m]);
  const pool = [...new Set([...(m.tournament?.map_pool || []), ...ALL_MAPS])];
  const save = async () => {
    const r = await call("put", `/matches/${m.id}/maps`, { maps: rows.filter((r) => r.map) }, { success: "Карты серии заданы" }).catch(() => null);
    if (r) { onSaved(r); onOpenChange(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-[hsl(var(--surface-1))]" data-testid="match-maps-dialog">
        <DialogHeader><DialogTitle className="t-h2">Карты серии без вето</DialogTitle><DialogDescription>Стартовая сторона указывается для команды {m.teams?.[0]?.name}.</DialogDescription></DialogHeader>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[70px_1fr_120px] gap-2 items-center">
              <span className="text-sm font-semibold text-[hsl(var(--muted-foreground))]">Карта {i + 1}</span>
              <select value={r.map} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, map: e.target.value } : x)))} className="select-native" data-testid={`maps-dialog-map-${i}`}>
                <option value="">—</option>{pool.map((p) => <option key={p} value={p}>{mapMeta(p).name}</option>)}
              </select>
              <select value={r.a_start} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, a_start: e.target.value } : x)))} className="select-native" data-testid={`maps-dialog-side-${i}`}>
                <option value="knife">Нож</option><option value="CT">CT</option><option value="T">T</option>
              </select>
            </div>
          ))}
        </div>
        <DialogFooter><Button variant="ghost" onClick={() => onOpenChange(false)}>Отмена</Button><Button onClick={save} data-testid="maps-dialog-save-button">Сохранить</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
