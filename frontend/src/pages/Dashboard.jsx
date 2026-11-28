import { Link, useNavigate, useParams } from "react-router-dom";
import { Settings2, Download, Play, GitBranch, Users, Swords, Server, Radio, AlertCircle, CheckCircle2, ArrowRight, RotateCcw, Trophy, Medal, Check, Map as MapIcon, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { PageHeader, StatusPill, TeamLogo, Panel, StatTile, Loading } from "@/components/common";
import HoldButton from "@/components/HoldButton";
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
  if (!t) return <Loading />;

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
  const minTeams = t.format === "double" ? 4 : 2;

  const steps = [
    { id: "teams", title: "Команды", text: `${t.team_count} добавлено`, done: t.team_count >= minTeams, to: `/t/${tid}/teams`, icon: Users },
    { id: "settings", title: "Настройки", text: `BO${t.default_bo} · пул ${t.map_pool.length} карт`, done: t.map_pool.length >= 5, to: `/t/${tid}/settings`, icon: Settings2 },
    { id: "seed", title: "Посев и старт", text: t.status === "draft" ? "ещё не запущена" : "сетка запущена", done: t.status !== "draft", to: `/t/${tid}/bracket`, icon: GitBranch },
    { id: "play", title: "Матчи", text: ms.length ? `${done} из ${ms.length} сыграно` : "—", done: ms.length > 0 && done === ms.length, to: `/t/${tid}/matches`, icon: Swords },
    { id: "final", title: "Итоги", text: t.status === "finished" ? "турнир завершён" : "после финала", done: t.status === "finished", icon: Trophy },
  ];
  const currentStep = steps.findIndex((s) => !s.done);

  return (
    <div className="px-8 py-8 max-w-[1680px]">
      <PageHeader title={t.name} eyebrow={<span className="inline-flex items-center gap-2"><StatusPill status={t.status} /> {t.format === "double" ? "Double Elimination" : "Single Elimination"} · BO{t.default_bo}</span>}>
        <Button variant="secondary" onClick={() => nav(`/t/${tid}/settings`)} data-testid="dashboard-settings-button"><Settings2 className="h-4 w-4" /> Настройки</Button>
        <Button variant="secondary" onClick={exportJson} data-testid="dashboard-export-button"><Download className="h-4 w-4" /> Экспорт</Button>
        {t.status !== "draft" && <HoldButton onConfirm={async () => { await call("post", `/tournaments/${tid}/reset-bracket`, {}, { success: "Сетка сброшена (можно отменить в Журнале)" }); reload(); }} testId="dashboard-reset-bracket-hold-button"><RotateCcw className="h-4 w-4" /> Сброс сетки</HoldButton>}
        {t.status === "draft" ? (
          <Button onClick={() => nav(`/t/${tid}/bracket`)} data-testid="dashboard-go-seeding-button"><Play className="h-4 w-4" /> Посев и старт</Button>
        ) : (
          <Button onClick={() => nav(`/t/${tid}/bracket`)} data-testid="dashboard-open-bracket-button"><GitBranch className="h-4 w-4" /> Открыть сетку</Button>
        )}
      </PageHeader>

      {/* workflow */}
      <div className="panel p-2 mb-6 grid grid-cols-5 gap-2" data-testid="dashboard-workflow">
        {steps.map((s, i) => {
          const cur = i === currentStep;
          const inner = (
            <div className={cn("h-full rounded-xl px-4 py-3.5 flex items-center gap-3 transition-colors",
              cur ? "bg-[hsl(var(--primary)/0.1)] border border-[hsl(var(--primary)/0.45)]" : "border border-transparent", s.to && "hover:bg-[hsl(var(--surface-2))]")}>
              <span className={cn("h-9 w-9 rounded-full flex items-center justify-center shrink-0 border font-display font-extrabold text-sm",
                s.done ? "bg-[hsl(var(--success)/0.15)] border-[hsl(var(--success)/0.5)] text-emerald-300" : cur ? "bg-[hsl(var(--primary))] border-transparent text-black" : "bg-[hsl(var(--surface-2))] border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))]")}>
                {s.done ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}
              </span>
              <div className="min-w-0">
                <div className={cn("text-sm font-semibold leading-tight", !s.done && !cur && "text-[hsl(var(--muted-foreground))]")}>{s.title}</div>
                <div className="text-xs text-[hsl(var(--muted-foreground))] leading-snug mt-0.5 line-clamp-2" title={s.text}>{s.text}</div>
              </div>
              {cur && s.to && <ChevronRight className="h-4 w-4 ml-auto shrink-0 text-[hsl(var(--primary))]" />}
            </div>
          );
          return s.to ? <Link key={s.id} to={s.to} data-testid={`workflow-step-${s.id}`}>{inner}</Link> : <div key={s.id} data-testid={`workflow-step-${s.id}`}>{inner}</div>;
        })}
      </div>

      <div className="grid grid-cols-4 gap-4 mb-6">
        <StatTile icon={Users} label="Команд" value={t.team_count} hint="Управление составами →" to={`/t/${tid}/teams`} testId="stat-teams" />
        <StatTile icon={Swords} label="Матчей сыграно" value={`${done}/${ms.length}`} progress={ms.length ? done / ms.length : 0} testId="stat-matches" />
        <StatTile icon={Radio} label="Идут сейчас" value={live.length} accent={live.length ? "text-[hsl(var(--live))]" : ""} hint={attention.length ? `${attention.length} ждут подтверждения` : "Нет неподтверждённых итогов"} testId="stat-live" />
        <StatTile icon={Server} label="Серверов онлайн" value={`${online}/${servers?.length || 0}`} hint="Статус и RCON →" to="/servers" testId="stat-servers" />
      </div>

      {t.status === "draft" && (
        <div className="panel hero-glow p-6 mb-6 flex items-center justify-between gap-6" data-testid="dashboard-draft-banner">
          <div>
            <div className="t-h2">Турнир в черновике</div>
            <div className="text-sm text-[hsl(var(--muted-foreground))] mt-1.5">Добавьте команды, проверьте настройки, расставьте посев и запустите сетку. После старта сетку всё равно можно редактировать.</div>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button variant="secondary" onClick={() => nav(`/t/${tid}/teams`)} data-testid="draft-teams-button"><Users className="h-4 w-4" /> Команды</Button>
            <Button onClick={() => nav(`/t/${tid}/bracket`)} data-testid="draft-seeding-button">Посев <ArrowRight className="h-4 w-4" /></Button>
          </div>
        </div>
      )}

      {t.status === "finished" && placements.length > 0 && (
        <div className="panel hero-glow p-6 mb-6" data-testid="dashboard-podium">
          <div className="t-h2 flex items-center gap-2 mb-5"><Trophy className="h-5 w-5 text-amber-300" /> Итоги турнира</div>
          <div className="grid grid-cols-4 gap-4">
            {placements.map(([id, p], i) => (
              <motion.div key={id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
                className={cn("rounded-2xl border p-4 flex items-center gap-4", p === 1 ? "border-amber-300/60 bg-amber-300/10" : "border-[hsl(var(--border))] bg-[hsl(var(--surface-2))]")}>
                <TeamLogo team={teamById[id]} size={48} />
                <div className="min-w-0">
                  <div className={cn("text-xs font-semibold inline-flex items-center gap-1", p === 1 ? "text-amber-300" : p === 2 ? "text-zinc-300" : "text-orange-400")}><Medal className="h-3.5 w-3.5" /> {p} место</div>
                  <div className="t-card truncate">{teamById[id]?.name}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-8 space-y-6">
          {attention.length > 0 && (
            <Panel title="Требуют подтверждения" icon={AlertCircle} tone="text-amber-300" className="border-amber-400/40" bodyClass="p-3 space-y-2" description="MatchZy прислал итог — проверьте и подтвердите, чтобы сетка продвинулась.">
              {attention.map((m) => <MatchRow key={m.id} m={m} servers={servers} cta="Подтвердить результат" />)}
            </Panel>
          )}
          <Panel title="Идут сейчас" icon={Radio} tone={live.length ? "text-[hsl(var(--live))]" : undefined} bodyClass="p-3 space-y-2" right={live.length > 0 && <span className="text-xs font-mono text-[hsl(var(--muted-foreground))]">{live.length}</span>}>
            {live.length ? live.map((m) => <MatchRow key={m.id} m={m} servers={servers} />) : <Hint>Нет активных матчей. Запустите матч из блока «Готовы к игре».</Hint>}
          </Panel>
          <Panel title="Готовы к игре" icon={CheckCircle2} tone="text-[hsl(var(--success))]" bodyClass="p-3 space-y-2" right={ready.length > 0 && <span className="text-xs font-mono text-[hsl(var(--muted-foreground))]">{ready.length}</span>}>
            {ready.length ? ready.map((m) => <MatchRow key={m.id} m={m} servers={servers} cta={m.status === "ready" ? "Начать вето" : m.status === "veto" ? "Продолжить вето" : "Запустить"} />) : <Hint>{t.status === "draft" ? "Сетка ещё не запущена." : "Нет матчей, готовых к игре — ждём результатов текущих."}</Hint>}
          </Panel>
        </div>
        <div className="col-span-4 space-y-6">
          <Panel title="Серверы" icon={Server} bodyClass="p-3 space-y-2" right={<Link to="/servers" className="text-xs font-medium text-[hsl(var(--primary))] hover:underline">Все →</Link>}>
            {!servers?.length && (
              <div className="text-center py-6">
                <div className="text-sm text-[hsl(var(--muted-foreground))]">Серверов пока нет</div>
                <Button size="sm" className="mt-3" onClick={() => nav("/servers")} data-testid="dashboard-add-server-button">Добавить CS2-сервер</Button>
              </div>
            )}
            {(servers || []).map((s) => {
              const st = SERVER_STATE[s.runtime?.state] || SERVER_STATE.offline;
              return (
                <Link key={s.id} to={`/servers/${s.id}`} className="row-card flex items-center gap-3 px-3 py-2.5" data-testid="dashboard-server-row">
                  <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", st.dot)} />
                  <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{s.name}</div><div className="t-meta truncate">{s.runtime?.map ? mapMeta(s.runtime.map).name : st.label} · {s.runtime?.players ?? 0} игр.</div></div>
                  {s.current_match && <span className="text-[11px] font-mono rounded bg-[hsl(var(--surface-3))] px-1.5 py-0.5">{s.current_match.code}</span>}
                </Link>
              );
            })}
          </Panel>
          <Panel title="Конфигурация" icon={MapIcon} right={<Link to={`/t/${tid}/settings`} className="text-xs font-medium text-[hsl(var(--primary))] hover:underline" data-testid="dashboard-config-edit-link">Изменить →</Link>}>
            <div className="flex flex-wrap gap-1.5">
              {t.map_pool.map((m) => <span key={m} className="inline-flex items-center gap-1.5 h-7 pl-1 pr-2.5 rounded-md bg-[hsl(var(--surface-2))] border border-[hsl(var(--border))] text-xs font-medium">{mapMeta(m).icon ? <img src={mapMeta(m).icon} alt="" className="h-5 w-5" /> : <span className="w-1" />}{mapMeta(m).name}</span>)}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              <div className="panel-inset px-3 py-2"><div className="text-[hsl(var(--muted-foreground))]">Таймер вето</div><div className="font-mono font-semibold mt-0.5 text-sm">{t.veto_timer} с</div></div>
              <div className="panel-inset px-3 py-2"><div className="text-[hsl(var(--muted-foreground))]">Десайдер</div><div className="font-semibold mt-0.5 text-sm">{t.decider_side === "knife" ? "Нож" : t.decider_side === "team_a_side" ? "Выбирает A" : "Выбирает B"}</div></div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}

const Hint = ({ children }) => <div className="text-sm text-[hsl(var(--muted-foreground))] px-3 py-4">{children}</div>;

export function MatchRow({ m, servers, cta }) {
  const nav = useNavigate();
  const sc = seriesScore(m);
  const srv = (servers || []).find((s) => s.id === m.server_id);
  const live = m.live;
  const isLive = ["live", "paused"].includes(m.status) && live;
  return (
    <div className="row-card group flex items-center gap-4 px-4 py-2.5 cursor-pointer" onClick={() => nav(`/m/${m.id}`)} data-testid="dashboard-match-row">
      <div className="w-12 shrink-0"><div className="font-mono text-xs font-semibold">{m.code}</div><div className="text-[10px] text-[hsl(var(--muted-foreground))]">BO{m.best_of}</div></div>
      <div className="flex-1 min-w-0 space-y-1">
        {[0, 1].map((i) => {
          const t = m.teams?.[i];
          const val = isLive ? (i === 0 ? live.score_a : live.score_b) : sc[i];
          const win = m.winner_team_id && t?.id === m.winner_team_id;
          return (
            <div key={i} className="flex items-center gap-2.5 min-w-0">
              <TeamLogo team={t} size={22} />
              <span className={cn("truncate text-sm font-semibold", !t && "italic font-normal text-[hsl(var(--muted-foreground))]")} title={t?.name}>{t?.name || "TBD"}</span>
              <span className={cn("ml-auto pl-2 t-score text-base w-7 text-right shrink-0", isLive && "text-[hsl(var(--live))]", win && "text-[hsl(var(--primary))]")}>{val ?? 0}</span>
            </div>
          );
        })}
      </div>
      <span className="hidden xl:inline-flex text-xs text-[hsl(var(--muted-foreground))] w-24 shrink-0 items-center gap-1.5 min-w-0" title={srv?.name}><Server className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{srv ? srv.name : "—"}</span></span>
      <StatusPill status={m.status} className="shrink-0" />
      {cta && <Button size="sm" variant="secondary" className="shrink-0 group-hover:bg-[hsl(var(--primary))] group-hover:text-black" data-testid="dashboard-match-cta">{cta}</Button>}
    </div>
  );
}
