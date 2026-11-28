import { useEffect, useRef, useState } from "react";
import { Bot, Pause, Play, Flame, FlameKindling, Swords, RotateCcw, Repeat, Map as MapIcon, History, MessageSquare, Video, VideoOff, Send, Terminal, Clock, Copy, Zap, RefreshCw, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import HoldButton from "./HoldButton";
import { call } from "@/lib/api";
import { useApi } from "@/lib/live";
import { mapMeta, ALL_MAPS, fmtTime } from "@/lib/cs2";
import { cn } from "@/lib/utils";

const Q = ({ icon: Icon, children, onClick, testId, tone, disabled, title }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={title}
    data-testid={testId}
    className={cn(
      "h-9 inline-flex items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors duration-150 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed",
      tone === "ct" ? "border-[hsl(var(--ct)/0.4)] bg-[hsl(var(--ct)/0.08)] hover:bg-[hsl(var(--ct)/0.18)]" :
      tone === "t" ? "border-[hsl(var(--t)/0.4)] bg-[hsl(var(--t)/0.08)] hover:bg-[hsl(var(--t)/0.18)]" :
      "border-[hsl(var(--border))] bg-[hsl(var(--surface-2))] hover:bg-[hsl(var(--surface-3))]"
    )}
  >
    <Icon className="h-4 w-4 opacity-80" />
    {children}
  </button>
);

/** One-click RCON control + live console. vars = {team1, team2, map} for presets. */
export default function RconPanel({ server, mapPool, vars = {}, compact = false }) {
  const sid = server.id;
  const [mapSel, setMapSel] = useState(mapPool?.[0] || "de_mirage");
  const [workshop, setWorkshop] = useState("");
  const [say, setSay] = useState("");
  const [backups, setBackups] = useState(null);
  const [loadingB, setLoadingB] = useState(false);
  const [backupsWarn, setBackupsWarn] = useState(null);
  const caps = server.capabilities || {};
  const { data: presets } = useApi("/presets", { poll: 0 });
  const [presetId, setPresetId] = useState("");

  const action = async (a, arg, label) => {
    const r = await call("post", `/servers/${sid}/action`, { action: a, arg }).catch(() => null);
    if (!r) return;
    if (r.ok && r.warning) toast.warning(label || r.command, { description: r.warning });
    else if (r.ok) toast.success(label || r.command, { description: r.response ? r.response.slice(0, 160) : undefined });
    else toast.error(`RCON: ${r.error}`);
    return r;
  };
  const runPreset = async (p) => {
    if (!p) return;
    const r = await call("post", `/servers/${sid}/preset`, { preset_id: p.id, team1: vars.team1 || "", team2: vars.team2 || "", map: vars.map || "" }).catch(() => null);
    if (!r) return;
    const warned = r.results.filter((x) => x.warning);
    if (r.ok && warned.length) toast.warning(`Пресет «${p.name}» применён с предупреждениями`, { description: warned[0].warning });
    else if (r.ok) toast.success(`Пресет «${p.name}» применён`, { description: `${r.results.length} команд` });
    else toast.error(`Остановлено на: ${r.results[r.results.length - 1]?.command}`, { description: r.results[r.results.length - 1]?.error });
  };
  const findPreset = (re) => (presets || []).find((p) => re.test(p.name));
  const loadBackups = async () => {
    setLoadingB(true);
    const r = await call("get", `/servers/${sid}/backups`).catch(() => null);
    setLoadingB(false);
    if (r) { setBackups(r.files); setBackupsWarn(r.disabled ? r.warning : null); }
  };
  const pool = [...new Set([...(mapPool || []), ...ALL_MAPS])];

  return (
    <div className={cn("grid gap-4", compact ? "grid-cols-1" : "grid-cols-12")} data-testid="rcon-panel">
      <div className={cn("space-y-4", compact ? "" : "col-span-5")}>
        <Section title="Быстрые действия" icon={Zap}>
          <div className="flex flex-wrap gap-2">
            <Q icon={Bot} onClick={() => action("kick_bots", null, "Боты кикнуты")} testId="rcon-kick-bots-button">Кик ботов</Q>
            <Q icon={Pause} onClick={() => action("pause", null, "Пауза (в следующий фризтайм)")} testId="rcon-pause-button" tone="t">Пауза</Q>
            <Q icon={Play} onClick={() => action("unpause", null, "Пауза снята")} testId="rcon-unpause-button" tone="ct">Снять паузу</Q>
            <Q icon={Flame} onClick={() => action("warmup_start", null, "Разминка запущена")} testId="rcon-warmup-start-button">Разминка</Q>
            <Q icon={FlameKindling} onClick={() => action("warmup_end", null, "Разминка завершена")} testId="rcon-warmup-end-button">Завершить разминку</Q>
            <Q icon={Swords} onClick={() => runPreset(findPreset(/нож|knife/i))} testId="rcon-knife-button">Ножевой раунд</Q>
            <Q icon={Play} onClick={() => runPreset(findPreset(/live/i))} testId="rcon-live-button">Live</Q>
            <Q icon={Clock} onClick={() => action("timeout_ct", null, "Тайм-аут CT")} testId="rcon-timeout-ct-button" tone="ct">Тайм-аут CT</Q>
            <Q icon={Clock} onClick={() => action("timeout_t", null, "Тайм-аут T")} testId="rcon-timeout-t-button" tone="t">Тайм-аут T</Q>
            <Q icon={Video} disabled={caps.gotv === false} title={caps.gotv === false ? "GOTV выключен на сервере (tv_enable 0)" : undefined} onClick={() => action("record_start", `${(vars.match || "demo")}_${Date.now()}`.replace(/\W+/g, "_"), "Запись демо начата")} testId="rcon-record-start-button">Запись демо</Q>
            <Q icon={VideoOff} disabled={caps.gotv === false} title={caps.gotv === false ? "GOTV выключен на сервере (tv_enable 0)" : undefined} onClick={() => action("record_stop", null, "Запись остановлена")} testId="rcon-record-stop-button">Стоп демо</Q>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <HoldButton onConfirm={() => action("restart", null, "Матч перезапущен")} testId="server-restart-hold-button" title="Удерживайте, чтобы перезапустить матч"><RotateCcw className="h-4 w-4" /> Рестарт матча · удерживайте</HoldButton>
            <HoldButton tone="warn" onConfirm={() => action("swap_teams", null, "Команды поменяны сторонами")} testId="server-swap-teams-hold-button"><Repeat className="h-4 w-4" /> Смена сторон</HoldButton>
          </div>
        </Section>

        <Section title="Смена карты" icon={MapIcon}>
          <div className="flex gap-2">
            <select data-testid="rcon-map-select" value={mapSel} onChange={(e) => setMapSel(e.target.value)} className="select-native flex-1">
              {pool.map((m) => <option key={m} value={m}>{mapMeta(m).name} · {m}</option>)}
            </select>
            <HoldButton tone="warn" onConfirm={() => action("changelevel", mapSel, `Смена карты: ${mapSel}`)} testId="rcon-changelevel-hold-button">changelevel</HoldButton>
          </div>
          <div className="flex gap-2 mt-2">
            <Input value={workshop} disabled={caps.workshop_blocked} onChange={(e) => setWorkshop(e.target.value.replace(/\D/g, ""))} placeholder={caps.workshop_blocked ? "Workshop-карты заблокированы хостингом" : "Workshop ID карты"} className="h-9 font-mono" data-testid="rcon-workshop-input" />
            <HoldButton tone="warn" disabled={!workshop || caps.workshop_blocked} onConfirm={() => action("workshop_map", workshop, `Workshop карта ${workshop}`)} testId="rcon-workshop-hold-button">Workshop</HoldButton>
          </div>
        </Section>

        <Section title="Откат раунда (бэкапы)" icon={History} right={<Button size="sm" variant="ghost" onClick={loadBackups} disabled={loadingB} data-testid="rcon-backups-load-button"><RefreshCw className={cn("h-3.5 w-3.5 mr-1", loadingB && "animate-spin")} /> Загрузить</Button>}>
          {backups === null ? (
            <div className="text-xs text-[hsl(var(--muted-foreground))]">Нажмите «Загрузить» — список из <code>mp_backup_restore_list_files</code>. Восстановление: пауза → restore → матч остаётся на паузе.</div>
          ) : backupsWarn ? (
            <div className="text-xs text-amber-200/90 flex gap-2" data-testid="rcon-backups-disabled"><AlertTriangle className="h-3.5 w-3.5 mt-px shrink-0 text-amber-300" /> {backupsWarn}</div>
          ) : backups.length === 0 ? (
            <div className="text-xs text-amber-300">Бэкапов нет. Включите <code>mp_backup_round_auto 1</code> <Button size="sm" variant="link" className="h-auto p-0 text-xs" onClick={() => action("backups_enable", null, "Автобэкапы включены")}>включить</Button></div>
          ) : (
            <div className="max-h-56 overflow-auto space-y-1.5 pr-1" data-testid="rcon-backups-list">
              {[...backups].reverse().map((f) => {
                const n = (f.match(/(\d+)\.txt$/) || [])[1];
                return (
                  <div key={f} className="flex items-center gap-2 rounded-md bg-[hsl(var(--surface-0))] border border-[hsl(var(--border))] px-2.5 py-1.5">
                    <span className="text-sm">Раунд {n !== undefined ? +n + 1 : "?"}</span>
                    <span className="font-mono text-[11px] text-[hsl(var(--muted-foreground))] flex-1 truncate">{f}</span>
                    <HoldButton className="h-7 text-xs" onConfirm={() => action("restore", f, `Восстановлено из ${f} — матч на паузе`)} testId={`rcon-restore-${f}`}>Откат</HoldButton>
                  </div>
                );
              })}
            </div>
          )}
        </Section>

        <Section title="Чат и пресеты" icon={MessageSquare}>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (say.trim()) { action("say", say.trim(), "Сообщение отправлено"); setSay(""); } }}>
            <Input value={say} onChange={(e) => setSay(e.target.value)} placeholder="say — сообщение в чат сервера" className="h-9" data-testid="rcon-say-input" />
            <Button type="submit" variant="secondary" data-testid="rcon-say-send-button"><Send className="h-4 w-4" /></Button>
          </form>
          <div className="flex gap-2 mt-2">
            <select data-testid="rcon-preset-select" value={presetId} onChange={(e) => setPresetId(e.target.value)} className="select-native flex-1">
              <option value="">Выберите пресет конфига…</option>
              {(presets || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <Button variant="secondary" disabled={!presetId} onClick={() => runPreset((presets || []).find((p) => p.id === presetId))} data-testid="rcon-preset-run-button">Применить</Button>
          </div>
        </Section>
      </div>
      <div className={compact ? "" : "col-span-7"}>
        <Console sid={sid} tall={!compact} />
      </div>
    </div>
  );
}

function Section({ title, icon: Icon, children, right }) {
  return (
    <div className="panel p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="t-section flex items-center gap-2"><Icon className="h-3.5 w-3.5" /> {title}</div>
        {right}
      </div>
      {children}
    </div>
  );
}

export function Console({ sid, tall }) {
  const { data: log, reload } = useApi(`/servers/${sid}/log?limit=150`, { types: ["server"], filter: (m) => m.server_id === sid, poll: 0 });
  const [cmd, setCmd] = useState("");
  const [hist, setHist] = useState(() => JSON.parse(localStorage.getItem("rcon.hist") || "[]"));
  const [hi, setHi] = useState(-1);
  const [busy, setBusy] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [log]);

  const send = async (e) => {
    e?.preventDefault();
    const c = cmd.trim();
    if (!c) return;
    setBusy(true);
    const nh = [c, ...hist.filter((x) => x !== c)].slice(0, 50);
    setHist(nh);
    localStorage.setItem("rcon.hist", JSON.stringify(nh));
    setHi(-1);
    setCmd("");
    await call("post", `/servers/${sid}/rcon`, { command: c }).catch(() => null);
    setBusy(false);
    reload();
  };
  const onKey = (e) => {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      const n = Math.min(hi + 1, hist.length - 1);
      if (n >= 0) { setHi(n); setCmd(hist[n]); }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      const n = hi - 1;
      setHi(n);
      setCmd(n >= 0 ? hist[n] : "");
    }
  };
  const last = log?.[log.length - 1];

  return (
    <div className="panel flex flex-col overflow-hidden" data-testid="rcon-console" style={{ height: tall ? "calc(100vh - 230px)" : 420, minHeight: 360 }}>
      <div className="flex items-center justify-between px-4 h-11 border-b border-[hsl(var(--border))]">
        <div className="t-section flex items-center gap-2"><Terminal className="h-3.5 w-3.5" /> RCON-консоль</div>
        <Button size="sm" variant="ghost" disabled={!last} onClick={() => { navigator.clipboard?.writeText(last?.response || ""); toast.success("Скопировано"); }} data-testid="rcon-copy-last-button"><Copy className="h-3.5 w-3.5 mr-1" /> Копировать ответ</Button>
      </div>
      <div ref={box} className="flex-1 overflow-auto surface-0 p-4 font-mono text-xs leading-5 space-y-2" data-testid="rcon-console-output">
        {!log?.length && <div className="text-[hsl(var(--muted-foreground))]">История пуста. Введите команду, например <span className="text-white">status</span>.</div>}
        {(log || []).map((l) => (
          <div key={l.id}>
            <div className="flex items-center gap-2">
              <span className="text-[hsl(var(--muted-foreground))]">{fmtTime(l.ts).split(", ")[1]}</span>
              <span className="ct-text">&gt; {l.command}</span>
              {l.source && l.source !== "console" && <span className="text-[10px] text-[hsl(var(--muted-foreground))]">[{l.source}]</span>}
              <span className="ml-auto text-[10px] text-[hsl(var(--muted-foreground))]">{l.ms}ms</span>
            </div>
            {l.response ? <div className="console-out text-white/80 pl-4 border-l border-[hsl(var(--border))] ml-1 mt-0.5 break-words">{l.response}</div> : l.ok ? <div className="pl-4 ml-1 mt-0.5 text-[hsl(var(--muted-foreground))]">✓ выполнено (сервер ничего не ответил)</div> : null}
            {!l.ok && <div className="text-red-300 pl-4 mt-0.5 break-words" data-testid="rcon-console-error">✖ {l.error}</div>}
            {l.ok && l.warning && <div className="text-amber-300 pl-4 mt-0.5 break-words" data-testid="rcon-console-warning">⚠ {l.warning}</div>}
          </div>
        ))}
      </div>
      <form onSubmit={send} className="flex gap-2 p-3 border-t border-[hsl(var(--border))]">
        <span className="font-mono text-sm ct-text self-center">&gt;</span>
        <Input value={cmd} onChange={(e) => setCmd(e.target.value)} onKeyDown={onKey} placeholder="Команда (↑/↓ — история)" className="font-mono h-9" data-testid="rcon-command-input" autoComplete="off" />
        <Button type="submit" disabled={busy} data-testid="rcon-send-command-button"><Send className="h-4 w-4 mr-1" /> Отправить</Button>
      </form>
    </div>
  );
}
