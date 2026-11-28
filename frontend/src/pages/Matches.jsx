import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Swords } from "lucide-react";
import { PageHeader, StatusPill, TeamLogo, Empty } from "@/components/common";
import { useApi } from "@/lib/live";
import { seriesScore, mapMeta } from "@/lib/cs2";
import { cn } from "@/lib/utils";

const FILTERS = [
  ["all", "Все"], ["active", "Активные"], ["ready", "Готовы"], ["pending", "Ожидание"], ["finished", "Завершены"],
];

export default function Matches() {
  const { tid } = useParams();
  const nav = useNavigate();
  const { data: matches } = useApi(`/tournaments/${tid}/matches`, { types: ["bracket", "match", "teams"], filter: (m) => m.tournament_id === tid });
  const { data: servers } = useApi("/servers", { poll: 30000 });
  const [f, setF] = useState("all");
  const list = (matches || []).filter((m) => !["dead", "bye"].includes(m.status)).filter((m) =>
    f === "all" ? true : f === "active" ? ["live", "paused", "awaiting_confirmation", "veto", "ready_to_launch"].includes(m.status) : m.status === f);
  return (
    <div className="px-8 py-8 max-w-[1760px]">
      <PageHeader title="Матчи" subtitle={`Все серии турнира в порядке игры · показано ${list.length}`}>
        <div className="flex gap-1 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--surface-1))] p-1">
          {FILTERS.map(([k, l]) => <button key={k} onClick={() => setF(k)} data-testid={`matches-filter-${k}`} className={cn("h-8 px-3.5 rounded-md text-xs font-semibold transition-colors", f === k ? "bg-[hsl(var(--primary))] text-black" : "text-[hsl(var(--muted-foreground))] hover:text-white hover:bg-[hsl(var(--surface-2))]")}>{l}</button>)}
        </div>
      </PageHeader>
      {!list.length ? <Empty icon={Swords} title="Нет матчей" text="Запустите сетку или смените фильтр" /> : (
        <div className="panel overflow-hidden" data-testid="matches-table">
          <div className="grid grid-cols-[64px_minmax(110px,170px)_minmax(220px,1fr)_56px_minmax(90px,180px)_minmax(80px,130px)_124px] gap-4 px-4 h-10 items-center eyebrow !text-[10px] border-b border-[hsl(var(--border))] surface-0">
            <span>Код</span><span>Стадия</span><span className="flex justify-between"><span>Команды</span><span>Счёт</span></span><span>BO</span><span>Карты</span><span>Сервер</span><span>Статус</span>
          </div>
          {list.map((m) => {
            const sc = seriesScore(m);
            return (
              <div key={m.id} onClick={() => nav(`/m/${m.id}`)} className="grid grid-cols-[64px_minmax(110px,170px)_minmax(220px,1fr)_56px_minmax(90px,180px)_minmax(80px,130px)_124px] gap-4 px-4 py-2.5 items-center border-b border-[hsl(var(--border)/0.6)] last:border-0 hover:bg-[hsl(var(--surface-2))] transition-colors cursor-pointer" data-testid="matches-table-row">
                <span className="font-mono text-xs font-semibold">{m.code}</span>
                <span className="text-xs leading-snug line-clamp-2 text-[hsl(var(--muted-foreground))]">{m.label || (m.bracket === "lower" ? `Нижняя · Р${m.round}` : `Раунд ${m.round}`)}</span>
                <span className="min-w-0 space-y-1">
                  {[0, 1].map((i) => {
                    const t = m.teams?.[i];
                    const win = m.winner_team_id && t?.id === m.winner_team_id;
                    return (
                      <span key={i} className="flex items-center gap-2.5 min-w-0">
                        <TeamLogo team={t} size={22} />
                        <span className={cn("truncate text-sm font-semibold", !t && "italic font-normal text-[hsl(var(--muted-foreground))]", m.winner_team_id && !win && t && "text-[hsl(var(--muted-foreground))]")} title={t?.name}>{t?.name || "TBD"}</span>
                        <span className={cn("ml-auto pl-2 t-score text-base w-6 text-right shrink-0", win && "text-[hsl(var(--primary))]")}>{m.status === "pending" ? "–" : sc[i]}</span>
                      </span>
                    );
                  })}
                </span>
                <span className="text-xs font-semibold">BO{m.best_of}</span>
                <span className="text-xs leading-snug line-clamp-2 text-[hsl(var(--muted-foreground))]">{(m.maps || []).map((x) => mapMeta(x.map).name).join(", ") || "—"}</span>
                <span className="text-xs truncate" title={(servers || []).find((s) => s.id === m.server_id)?.name}>{(servers || []).find((s) => s.id === m.server_id)?.name || "—"}</span>
                <StatusPill status={m.status} className="justify-self-start" />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
