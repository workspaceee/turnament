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
          <div className="grid grid-cols-[70px_200px_1fr_90px_1fr_70px_1fr_140px_130px] gap-3 px-4 h-10 items-center eyebrow !text-[10px] border-b border-[hsl(var(--border))] surface-0">
            <span>Код</span><span>Стадия</span><span className="text-right">Команда 1</span><span className="text-center">Счёт</span><span>Команда 2</span><span>BO</span><span>Карты</span><span>Сервер</span><span>Статус</span>
          </div>
          {list.map((m) => {
            const sc = seriesScore(m);
            return (
              <div key={m.id} onClick={() => nav(`/m/${m.id}`)} className="grid grid-cols-[70px_200px_1fr_90px_1fr_70px_1fr_140px_130px] gap-3 px-4 h-14 items-center border-b border-[hsl(var(--border)/0.6)] last:border-0 hover:bg-[hsl(var(--surface-2))] transition-colors cursor-pointer" data-testid="matches-table-row">
                <span className="font-mono text-xs font-semibold">{m.code}</span>
                <span className="text-xs truncate text-[hsl(var(--muted-foreground))]">{m.label || (m.bracket === "lower" ? `Нижняя · Р${m.round}` : `Раунд ${m.round}`)}</span>
                <span className="flex items-center gap-2 justify-end min-w-0"><span className="truncate font-semibold">{m.teams?.[0]?.name || "TBD"}</span><TeamLogo team={m.teams?.[0]} size={26} /></span>
                <span className="t-score text-lg text-center">{m.status === "pending" ? "—" : `${sc[0]} : ${sc[1]}`}</span>
                <span className="flex items-center gap-2 min-w-0"><TeamLogo team={m.teams?.[1]} size={26} /><span className="truncate font-semibold">{m.teams?.[1]?.name || "TBD"}</span></span>
                <span className="text-xs font-semibold">BO{m.best_of}</span>
                <span className="text-xs truncate text-[hsl(var(--muted-foreground))]">{(m.maps || []).map((x) => mapMeta(x.map).name).join(", ") || "—"}</span>
                <span className="text-xs truncate">{(servers || []).find((s) => s.id === m.server_id)?.name || "—"}</span>
                <StatusPill status={m.status} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
