import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Rocket, Terminal, Trophy, RotateCcw, CheckCircle2, XCircle, MonitorPlay, Tv, Radio, Map as MapIcon, Server as ServerIcon, Pause, Play, Bot, Info, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import VetoPanel from "@/components/VetoPanel";
import ResultDialog from "@/components/ResultDialog";
import HoldButton from "@/components/HoldButton";
import MapTile from "@/components/MapTile";
import { StatusPill, TeamLogo, SideBadge } from "@/components/common";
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

  if (!m) return <div className="p-8 text-[hsl(var(--muted-foreground))]">Загрузка…</div>;
  const A = m.teams?.[0], B = m.teams?.[1];
  const sc = seriesScore(m);
  const playable = A && B && !A.bye && !B.bye;
  const srvId = m.server_id || m.tournament?.default_server_id;
  const srv = (servers || []).find((s) => s.id === srvId);
  const st = SERVER_STATE[srv?.runtime?.state] || SERVER_STATE.offline;
  const vetoDone = m.veto?.state?.status === "completed";
  const started = ["live", "paused", "awaiting_confirmation", "finished"].includes(m.status);
  const showVeto = playable && !started && m.status !== "ready_to_launch" ? true : (m.veto && !vetoDone && !started);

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

  return (
    <div className="px-8 py-6 max-w-[1760px]">
      <div className="flex items-center justify-between mb-4">
        <Link to={`/t/${m.tournament_id}/bracket`} className="text-sm text-[hsl(var(--muted-foreground))] hover:text-white inline-flex items-center gap-1.5" data-testid="match-back-link"><ArrowLeft className="h-4 w-4" /> К сетке</Link>
        <div className="flex items-center gap-2">
          <a href={`/overlay/match/${mid}`} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost" data-testid="match-overlay-score-link"><MonitorPlay className="h-4 w-4 mr-1.5" /> Оверлей счёта</Button></a>
          <a href={`/overlay/veto/${mid}`} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost" data-testid="match-overlay-veto-link"><MonitorPlay className="h-4 w-4 mr-1.5" /> Оверлей вето</Button></a>
          <a href={`/show/veto/${mid}`} target="_blank" rel="noreferrer"><Button size="sm" data-testid="match-show-veto-link"><Tv className="h-4 w-4 mr-1.5" /> Вето на большой экран</Button></a>
        </div>
      </div>

      {/* scoreboard header */}
      <div className="panel hero-glow p-6 mb-6" data-testid="match-header">
        <div className="flex items-center justify-between text-xs text-[hsl(var(--muted-foreground))] mb-3">
          <span className="font-mono">{m.code} · {m.label || (m.bracket === "lower" ? `Нижняя сетка, раунд ${m.round}` : `Раунд ${m.round}`)} · {m.tournament?.name}</span>
          <div className="flex items-center gap-2">
            {!m.veto && !m.result && !started ? (
              [1, 3, 5].map((b) => <button key={b} onClick={() => patch({ best_of: b }, `Формат: BO${b}`)} data-testid={`match-bo-${b}`} className={cn("h-6 px-2 rounded text-[11px] font-bold border", m.best_of === b ? "border-[hsl(var(--primary))] text-white bg-[hsl(var(--primary)/0.15)]" : "border-[hsl(var(--border))] hover:text-white")}>BO{b}</button>)
            ) : <span className="font-bold">BO{m.best_of}</span>}
            <StatusPill status={m.status} />
          </div>
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-8">
          <TeamBig team={A} right winner={m.result && m.result.winner_slot === 0} />
          <div className="text-center">
            <div className="font-mono tabular-nums text-6xl font-semibold tracking-tight" data-testid="match-series-score">{sc[0]}<span className="text-[hsl(var(--muted-foreground))] mx-2">:</span>{sc[1]}</div>
            {m.live && ["live", "paused"].includes(m.status) && (
              <div className="mt-2 inline-flex items-center gap-2 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-1 text-sm" data-testid="match-live-score">
                <span className="h-2 w-2 rounded-full bg-red-400 live-dot" /> Карта {(m.live.map_number || 0) + 1}: <span className="font-mono tabular-nums">{m.live.score_a}:{m.live.score_b}</span>
              </div>
            )}
            {m.result?.type === "walkover" && <div className="mt-2 text-xs text-amber-300">Техническая победа</div>}
          </div>
          <TeamBig team={B} winner={m.result && m.result.winner_slot === 1} />
        </div>
      </div>

      {m.pending_result && (
        <div className="mb-6 rounded-xl border border-amber-400/60 bg-amber-400/10 p-5 flex items-center gap-5" data-testid="match-pending-result-banner">
          <Radio className="h-6 w-6 text-amber-300" />
          <div className="flex-1">
            <div className="font-semibold">MatchZy сообщил итог серии: <span className="font-mono">{m.pending_result.series_score?.[0]}:{m.pending_result.series_score?.[1]}</span> — победитель {m.teams?.[m.pending_result.winner_slot]?.name}</div>
            <div className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">{(m.pending_result.maps || []).map((x, i) => `${mapMeta(x.map).name} ${x.score_a}:${x.score_b}`).join(" · ")} · получено {fmtTime(m.pending_result.received_at)}</div>
          </div>
          <Button variant="ghost" onClick={async () => { const r = await call("post", `/matches/${mid}/dismiss-pending`, {}).catch(() => null); if (r) setData(r); }} data-testid="match-dismiss-pending-button"><XCircle className="h-4 w-4 mr-1.5" /> Отклонить</Button>
          <Button variant="secondary" onClick={() => setResult(true)} data-testid="match-edit-pending-button"><Pencil className="h-4 w-4 mr-1.5" /> Исправить</Button>
          <Button onClick={() => run(`/matches/${mid}/confirm`, {}, { success: "Результат подтверждён — сетка обновлена", onDone: reload })} className="bg-amber-400 text-black hover:bg-amber-300" data-testid="match-confirm-result-button"><CheckCircle2 className="h-4 w-4 mr-1.5" /> Подтвердить и продвинуть</Button>
        </div>
      )}

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-8 space-y-6">
          {!playable && <div className="panel p-6 text-sm text-[hsl(var(--muted-foreground))] flex items-center gap-2"><Info className="h-4 w-4" /> {m.status === "bye" ? "Это bye — команда проходит автоматически." : "Ожидаем обе команды — они появятся после предыдущих матчей."}</div>}
          {playable && showVeto && <VetoPanel match={m} onChange={setData} />}
          {playable && (
            <div className="panel p-5" data-testid="match-maps-panel">
              <div className="flex items-center justify-between mb-4">
                <div className="text-xs uppercase tracking-[0.14em] text-[hsl(var(--muted-foreground))] flex items-center gap-2"><MapIcon className="h-4 w-4" /> Карты серии</div>
                <div className="flex gap-2">
                  {!started && <Button size="sm" variant="ghost" onClick={() => setMapsDlg(true)} data-testid="match-set-maps-button">Задать карты вручную</Button>}
                </div>
              </div>
              {!m.maps?.length ? <div className="text-sm text-[hsl(var(--muted-foreground))]">Карты появятся после вето (или задайте вручную).</div> : (
                <div className="grid grid-cols-5 gap-3">
                  {m.maps.map((mp, i) => (
                    <div key={i} className="space-y-2" data-testid="match-map-card">
                      <MapTile map={mp.map} compact disabled state={mp.picked_by === null || mp.picked_by === undefined ? "decider" : "pick"} by={mp.picked_by === 0 ? "ct" : mp.picked_by === 1 ? "t" : null} />
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[hsl(var(--muted-foreground))]">Карта {i + 1}</span>
                        <span className="flex items-center gap-1">{A?.tag || A?.name?.slice(0, 4)} <SideBadge side={mp.a_start} /></span>
                      </div>
                      <div className={cn("rounded-md border px-2 py-1.5 text-center font-mono tabular-nums", mp.status === "finished" ? "border-emerald-500/30 bg-emerald-500/5" : "border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))]")}>
                        {mp.status === "finished" ? `${mp.score_a} : ${mp.score_b}` : mp.status === "skipped" ? "не игралась" : "— : —"}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {m.live?.events?.length > 0 && (
            <div className="panel p-5" data-testid="match-live-feed">
              <div className="text-xs uppercase tracking-[0.14em] text-[hsl(var(--muted-foreground))] mb-3 flex items-center gap-2"><Radio className="h-4 w-4" /> События MatchZy</div>
              <div className="space-y-1 max-h-64 overflow-auto font-mono text-xs">
                {m.live.events.map((e, i) => <div key={i} className="flex gap-3"><span className="text-[hsl(var(--muted-foreground))]">{fmtTime(e.ts).split(", ")[1]}</span><span className="ct-text w-28">{e.event}</span><span>{e.summary}</span></div>)}
              </div>
            </div>
          )}
        </div>

        <div className="col-span-4 space-y-6">
          {playable && (
            <div className="panel p-5" data-testid="match-result-panel">
              <div className="text-xs uppercase tracking-[0.14em] text-[hsl(var(--muted-foreground))] mb-3 flex items-center gap-2"><Trophy className="h-4 w-4" /> Результат</div>
              <div className="flex flex-col gap-2">
                <Button onClick={() => setResult(true)} data-testid="match-enter-result-button"><Trophy className="h-4 w-4 mr-1.5" /> {m.result ? "Изменить счёт" : "Ввести итоговый счёт"}</Button>
                {(m.result || m.veto || started || m.status === "ready_to_launch") && (
                  <HoldButton tone="warn" onConfirm={() => run(`/matches/${mid}/reset`, {}, { success: "Матч сброшен — можно переиграть", onDone: reload })} testId="match-reset-hold-button"><RotateCcw className="h-4 w-4" /> Переиграть пару (сброс)</HoldButton>
                )}
              </div>
            </div>
          )}

          {playable && m.status !== "finished" && (
            <div className="panel p-5" data-testid="match-server-panel">
              <div className="text-xs uppercase tracking-[0.14em] text-[hsl(var(--muted-foreground))] mb-3 flex items-center gap-2"><ServerIcon className="h-4 w-4" /> Сервер</div>
              <select value={m.server_id || ""} onChange={(e) => e.target.value ? patch({ server_id: e.target.value }, "Сервер назначен") : patch({ clear_server: true }, "Сервер отвязан")} className="h-9 w-full rounded-md border border-[hsl(var(--input))] bg-[hsl(var(--surface-2))] px-2 text-sm" data-testid="match-server-select">
                <option value="">{m.tournament?.default_server_id ? "По умолчанию турнира" : "— выберите сервер —"}</option>
                {(servers || []).map((s) => <option key={s.id} value={s.id}>{s.name} · {(SERVER_STATE[s.runtime?.state] || SERVER_STATE.offline).label}{s.current_match && s.current_match.id !== mid ? ` · занят ${s.current_match.code}` : ""}</option>)}
              </select>
              {srv && (
                <div className="mt-3 rounded-lg bg-[hsl(var(--surface-0))] border border-[hsl(var(--border))] p-3 text-xs space-y-1">
                  <div className="flex items-center gap-2"><span className={cn("h-2 w-2 rounded-full", st.dot)} /> {st.label} · <span className="font-mono">{srv.host}:{srv.port}</span></div>
                  <div className="text-[hsl(var(--muted-foreground))]">Карта: {srv.runtime?.map || "—"} · игроков {srv.runtime?.players ?? 0} · ботов {srv.runtime?.bots ?? 0}</div>
                  {srv.runtime?.last_error && <div className="text-red-300">{srv.runtime.last_error}</div>}
                </div>
              )}
              {srv && (
                <>
                  <div className="mt-4 text-[11px] text-[hsl(var(--muted-foreground))]">Адрес панели для MatchZy (сервер должен до него достучаться). Пусто — текущий адрес.</div>
                  <Input value={panelUrl} onChange={(e) => setPanelUrl(e.target.value.trim())} placeholder="http://192.168.1.10:8001" className="mt-1 h-9 font-mono text-xs" data-testid="match-panel-url-input" />
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <Button disabled={launching || (m.maps?.length || 0) < m.best_of} onClick={() => launch("matchzy")} data-testid="match-launch-matchzy-button" title={(m.maps?.length || 0) < m.best_of ? "Сначала завершите вето" : ""}><Rocket className="h-4 w-4 mr-1.5" /> MatchZy</Button>
                    <Button variant="secondary" disabled={launching} onClick={() => launch("rcon")} data-testid="match-launch-rcon-button"><Terminal className="h-4 w-4 mr-1.5" /> RCON + пресет</Button>
                  </div>
                  {launchLog && (
                    <div className="mt-3 rounded-md bg-[hsl(var(--surface-0))] border border-[hsl(var(--border))] p-2 font-mono text-[11px] max-h-40 overflow-auto space-y-0.5" data-testid="match-launch-log">
                      {launchLog.map((x, i) => <div key={i} className={x.ok ? "text-white/80" : "text-red-300"}>{x.ok ? "✓" : "✖"} {x.command}{!x.ok && ` — ${x.error}`}</div>)}
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-2 mt-4">
                    <Button size="sm" variant="secondary" onClick={() => qa("pause", "Пауза")} data-testid="match-quick-pause"><Pause className="h-3.5 w-3.5 mr-1" /> Пауза</Button>
                    <Button size="sm" variant="secondary" onClick={() => qa("unpause", "Пауза снята")} data-testid="match-quick-unpause"><Play className="h-3.5 w-3.5 mr-1" /> Снять</Button>
                    <Button size="sm" variant="secondary" onClick={() => qa("kick_bots", "Боты кикнуты")} data-testid="match-quick-kickbots"><Bot className="h-3.5 w-3.5 mr-1" /> Боты</Button>
                  </div>
                  <Button variant="ghost" size="sm" className="w-full mt-2" onClick={() => nav(`/servers/${srv.id}?match=${mid}`)} data-testid="match-open-console-button"><Terminal className="h-4 w-4 mr-1.5" /> Полная RCON-панель и бэкапы</Button>
                </>
              )}
              {!servers?.length && <div className="mt-3 text-xs text-[hsl(var(--muted-foreground))]">Нет серверов — <Link to="/servers" className="text-[hsl(var(--primary))]">добавьте сервер</Link>.</div>}
            </div>
          )}
          {playable && (
            <div className="panel p-5">
              <div className="text-xs uppercase tracking-[0.14em] text-[hsl(var(--muted-foreground))] mb-3">Составы</div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                {[A, B].map((t, i) => (
                  <div key={i}>
                    <div className="font-semibold mb-1.5 truncate">{t.name}</div>
                    {(t.players || []).map((p) => <div key={p.id} className="text-xs truncate text-[hsl(var(--muted-foreground))]">{p.role === "captain" ? "★ " : ""}<span className="text-white/90">{p.nickname}</span>{p.role === "coach" ? " (тренер)" : p.role === "sub" ? " (зап.)" : ""}</div>)}
                    {!t.players?.length && <div className="text-xs text-[hsl(var(--muted-foreground))]">нет игроков</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <ResultDialog match={m} open={result} onOpenChange={setResult} onDone={reload} />
      <MapsDialog m={m} open={mapsDlg} onOpenChange={setMapsDlg} onSaved={setData} />
    </div>
  );
}

function TeamBig({ team, right, winner }) {
  return (
    <div className={cn("flex items-center gap-4", right && "flex-row-reverse text-right")}>
      <div className={cn("rounded-xl p-0.5", winner && "shadow-[0_0_0_2px_rgb(52,211,153),0_0_30px_rgba(52,211,153,0.35)]")}><TeamLogo team={team} size={72} /></div>
      <div className="min-w-0">
        <div className="font-display text-3xl font-bold truncate">{team ? (team.bye ? "BYE" : team.name) : "TBD"}</div>
        {team?.seed && <div className="text-xs text-[hsl(var(--muted-foreground))] font-mono">посев #{team.seed}</div>}
        {winner && <div className="text-xs text-emerald-300 font-semibold mt-0.5">Победитель</div>}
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
        <DialogHeader><DialogTitle className="font-display">Карты серии без вето</DialogTitle><DialogDescription>Сторона указывается для команды {m.teams?.[0]?.name}.</DialogDescription></DialogHeader>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[70px_1fr_130px] gap-2 items-center">
              <span className="text-sm text-[hsl(var(--muted-foreground))]">Карта {i + 1}</span>
              <select value={r.map} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, map: e.target.value } : x)))} className="h-9 rounded-md border border-[hsl(var(--input))] bg-[hsl(var(--surface-2))] px-2 text-sm" data-testid={`maps-dialog-map-${i}`}>
                <option value="">—</option>{pool.map((p) => <option key={p} value={p}>{mapMeta(p).name}</option>)}
              </select>
              <select value={r.a_start} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, a_start: e.target.value } : x)))} className="h-9 rounded-md border border-[hsl(var(--input))] bg-[hsl(var(--surface-2))] px-2 text-sm" data-testid={`maps-dialog-side-${i}`}>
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
