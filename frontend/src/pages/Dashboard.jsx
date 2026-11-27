import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Settings, Download, Play, GitBranch, Users, Swords, Server, Radio, AlertCircle, CheckCircle2, ArrowRight, RotateCcw, Trophy, Medal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, StatusPill, TeamLogo, Empty } from "@/components/common";
import HoldButton from "@/components/HoldButton";
import TournamentSettings from "@/components/TournamentSettings";
import { useApi } from "@/lib/live";
import { call, http } from "@/lib/api";
import { mapMeta, seriesScore, SERVER_STATE } from "@/lib/cs2";
import { cn } from "@/lib/utils";

export default function Dashboard() {
  const { tid } = useParams();
  const nav = useNavigate();
  const { data: t, reload } = useApi(`/tournaments/${tid}`, { types: ["bracket", "teams"], filter: (m) => m.tournament_id === tid });
  const { data: matches } = useApi(`/tournaments/${tid}/matches`, { types: ["bracket", "match", "teams"], filter: (m) => m.tournament_id === tid });
  const { data: servers } = useApi("/servers", { types: ["servers", "server", "match"] });
  const { data: teams } = useApi(`/tournaments/${tid}/teams`, { types: ["teams"], filter: (m) => m.tournament_id === tid });
  const [settings, setSettings] = useState(false);
  if (!t) return <div className="p-8 text-[hsl(var(--muted-foreground))]">Загрузка…</div>;

  const ms = (matches || []).filter((m) => !["dead", "bye"].includes(m.status));
  const by = (st) => ms.filter((m) => st.includes(m.status));
  const attention = by(["awaiting_confirmation"]);
  const live = by(["live", "paused"]);
  const ready = by(["ready", "veto", "ready_to_launch"]);
  const done = by(["finished"]).length;
  const online = (servers || []).filter((s) => s.runtime?.state === "online").length;

  const exportJson = async () => {
    const d = (await http.get(`/tournaments/${tid}/export`)).data;
    const blob = new Blob([JSON.stringify(d, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${t.name.replace(/\W+/g, "_")}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };
  const placements = Object.entries(t.placements || {}).sort((a, b) => a[1] - b[1]);
  const teamById = Object.fromEntries((teams || []).map((x) => [x.id, x]));

  return (
    <div className="px-8 py-8 max-w-[1760px]">
      <div className="hero-glow rounded-2xl -mx-2 px-2 pt-2">
        <PageHeader title={t.name} subtitle={<span className="flex items-center gap-2"><StatusPill status={t.status} /> {t.format === "double" ? "Double Elimination" : "Single Elimination"} · пул {t.map_pool.length} карт</span>}>
          <Button variant="secondary" onClick={() => setSettings(true)} data-testid="dashboard-settings-button"><Settings className="h-4 w-4 mr-1.5" /> Настройки</Button>
          <Button variant="secondary" onClick={exportJson} data-testid="dashboard-export-button"><Download className="h-4 w-4 mr-1.5" /> Экспорт</Button>
          {t.status !== "draft" && <HoldButton onConfirm={async () => { await call("post", `/tournaments/${tid}/reset-bracket`, {}, { success: "Сетка сброшена (можно отменить в Журнале)" }); reload(); }} testId="dashboard-reset-bracket-hold-button"><RotateCcw className="h-4 w-4" /> Сброс сетки</HoldButton>}
          {t.status === "draft" ? (
            <Button onClick={() => nav(`/t/${tid}/bracket`)} data-testid="dashboard-go-seeding-button"><Play className="h-4 w-4 mr-1.5" /> Посев и старт</Button>
          ) : (
            <Button onClick={() => nav(`/t/${tid}/bracket`)} data-testid="dashboard-open-bracket-button"><GitBranch className="h-4 w-4 mr-1.5" /> Сетка</Button>
          )}
        </PageHeader>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-6">
        <Stat icon={Users} label="Команд" value={t.team_count} to={`/t/${tid}/teams`} testId="stat-teams" />
        <Stat icon={Swords} label="Матчей сыграно" value={`${done}/${ms.length}`} progress={ms.length ? done / ms.length : 0} testId="stat-matches" />
        <Stat icon={Radio} label="Идут сейчас" value={live.length} accent={live.length ? "text-red-300" : ""} testId="stat-live" />
        <Stat icon={Server} label="Серверов онлайн" value={`${online}/${servers?.length || 0}`} to="/servers" testId="stat-servers" />
      </div>

      {t.status === "draft" && (
        <div className="panel p-6 mb-6 flex items-center justify-between" data-testid="dashboard-draft-banner">
          <div>
            <div className="font-display text-lg font-semibold">Турнир в черновике</div>
            <div className="text-sm text-[hsl(var(--muted-foreground))] mt-1">1) Добавьте команды → 2) расставьте посев → 3) запустите сетку. После старта сетку всё равно можно редактировать.</div>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => nav(`/t/${tid}/teams`)} data-testid="draft-teams-button"><Users className="h-4 w-4 mr-1.5" /> Команды</Button>
            <Button onClick={() => nav(`/t/${tid}/bracket`)} data-testid="draft-seeding-button">Посев <ArrowRight className="h-4 w-4 ml-1.5" /></Button>
          </div>
        </div>
      )}

      {t.status === "finished" && placements.length > 0 && (
        <div className="panel p-6 mb-6 hero-glow" data-testid="dashboard-podium">
          <div className="font-display text-lg font-semibold flex items-center gap-2 mb-4"><Trophy className="h-5 w-5 text-amber-300" /> Итоги турнира</div>
          <div className="grid grid-cols-4 gap-4">
            {placements.map(([id, p]) => (
              <div key={id} className={cn("rounded-xl border p-4 flex items-center gap-3", p === 1 ? "border-amber-300/60 bg-amber-300/10" : "border-[hsl(var(--border))] bg-[hsl(var(--surface-2))]")}>
                <Medal className={cn("h-6 w-6", p === 1 ? "text-amber-300" : p === 2 ? "text-zinc-300" : "text-orange-400")} />
                <TeamLogo team={teamById[id]} size={36} />
                <div><div className="text-xs text-[hsl(var(--muted-foreground))]">{p} место</div><div className="font-semibold">{teamById[id]?.name}</div></div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-8 space-y-6">
          {attention.length > 0 && (
            <Block title="Требуют подтверждения" icon={AlertCircle} tone="text-amber-300">
              {attention.map((m) => <MatchRow key={m.id} m={m} servers={servers} cta="Подтвердить результат" />)}
            </Block>
          )}
          <Block title="Идут сейчас" icon={Radio} tone="text-red-300">
            {live.length ? live.map((m) => <MatchRow key={m.id} m={m} servers={servers} />) : <div className="text-sm text-[hsl(var(--muted-foreground))] px-1">Нет активных матчей</div>}
          </Block>
          <Block title="Готовы к игре" icon={CheckCircle2} tone="text-sky-300">
            {ready.length ? ready.map((m) => <MatchRow key={m.id} m={m} servers={servers} cta={m.status === "ready" ? "Начать вето" : m.status === "veto" ? "Продолжить вето" : "Запустить"} />) : <div className="text-sm text-[hsl(var(--muted-foreground))] px-1">{t.status === "draft" ? "Сетка ещё не запущена" : "Нет матчей, готовых к игре"}</div>}
          </Block>
        </div>
        <div className="col-span-4 space-y-6">
          <Block title="Серверы" icon={Server} right={<Link to="/servers" className="text-xs text-[hsl(var(--primary))]">Все →</Link>}>
            {!servers?.length && <Empty title="Серверов нет" text="Добавьте CS2-сервер с RCON"><Button size="sm" onClick={() => nav("/servers")}>Добавить</Button></Empty>}
            {(servers || []).map((s) => {
              const st = SERVER_STATE[s.runtime?.state] || SERVER_STATE.offline;
              return (
                <Link key={s.id} to={`/servers/${s.id}`} className="flex items-center gap-3 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--surface-2))] px-3 py-2.5 hover:border-[hsl(var(--ring)/0.4)] transition-colors" data-testid="dashboard-server-row">
                  <span className={cn("h-2.5 w-2.5 rounded-full", st.dot)} />
                  <div className="flex-1 min-w-0"><div className="text-sm font-medium truncate">{s.name}</div><div className="text-[11px] text-[hsl(var(--muted-foreground))] font-mono">{s.runtime?.map ? mapMeta(s.runtime.map).name : st.label} · {s.runtime?.players ?? 0} игр.</div></div>
                  {s.current_match && <span className="text-[11px] font-mono text-[hsl(var(--muted-foreground))]">{s.current_match.code}</span>}
                </Link>
              );
            })}
          </Block>
        </div>
      </div>
      <TournamentSettings t={t} open={settings} onOpenChange={setSettings} onSaved={reload} />
    </div>
  );
}

function Stat({ icon: Icon, label, value, to, progress, accent, testId }) {
  const inner = (
    <div className="panel p-5 h-full hover:border-[hsl(var(--ring)/0.35)] transition-colors" data-testid={testId}>
      <div className="flex items-center justify-between text-[hsl(var(--muted-foreground))]"><span className="text-xs uppercase tracking-wider">{label}</span><Icon className="h-4 w-4" /></div>
      <div className={cn("font-display text-4xl font-semibold mt-2 tabular-nums", accent)}>{value}</div>
      {progress !== undefined && <div className="mt-3 h-1.5 rounded-full bg-[hsl(var(--surface-3))] overflow-hidden"><div className="h-full bg-gradient-to-r from-[hsl(var(--ct))] to-[hsl(var(--t))]" style={{ width: `${progress * 100}%` }} /></div>}
    </div>
  );
  return to ? <Link to={to}>{inner}</Link> : inner;
}

function Block({ title, icon: Icon, tone, children, right }) {
  return (
    <div className="panel p-5">
      <div className="flex items-center justify-between mb-3">
        <div className={cn("text-xs uppercase tracking-[0.14em] flex items-center gap-2", tone || "text-[hsl(var(--muted-foreground))]")}><Icon className="h-4 w-4" /> {title}</div>
        {right}
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

export function MatchRow({ m, servers, cta }) {
  const nav = useNavigate();
  const sc = seriesScore(m);
  const srv = (servers || []).find((s) => s.id === m.server_id);
  const live = m.live;
  return (
    <div className="flex items-center gap-4 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--surface-2))] px-4 py-3 hover:border-[hsl(var(--ring)/0.4)] transition-colors cursor-pointer" onClick={() => nav(`/m/${m.id}`)} data-testid="dashboard-match-row">
      <span className="font-mono text-xs text-[hsl(var(--muted-foreground))] w-12">{m.code}</span>
      <div className="flex items-center gap-2 flex-1 justify-end min-w-0"><span className="truncate font-medium">{m.teams?.[0]?.name}</span><TeamLogo team={m.teams?.[0]} size={26} /></div>
      <div className="font-mono tabular-nums text-lg w-20 text-center">
        {["live", "paused"].includes(m.status) && live ? <span className="text-red-300">{live.score_a}:{live.score_b}</span> : `${sc[0]}:${sc[1]}`}
      </div>
      <div className="flex items-center gap-2 flex-1 min-w-0"><TeamLogo team={m.teams?.[1]} size={26} /><span className="truncate font-medium">{m.teams?.[1]?.name}</span></div>
      <span className="text-xs text-[hsl(var(--muted-foreground))] w-12">BO{m.best_of}</span>
      <span className="text-xs text-[hsl(var(--muted-foreground))] w-28 truncate">{srv ? srv.name : "—"}</span>
      <StatusPill status={m.status} />
      {cta && <Button size="sm" variant="secondary" data-testid="dashboard-match-cta">{cta}</Button>}
    </div>
  );
}
