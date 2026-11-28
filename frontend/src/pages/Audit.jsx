import { useParams } from "react-router-dom";
import { Undo2, ScrollText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader, Empty } from "@/components/common";
import { useApi } from "@/lib/live";
import { call } from "@/lib/api";
import { fmtTime } from "@/lib/cs2";
import { cn } from "@/lib/utils";

export default function Audit() {
  const { tid } = useParams();
  const { data, reload } = useApi(`/tournaments/${tid}/audit`, { types: ["audit"], filter: (m) => m.tournament_id === tid });
  const lastUndoable = (data || []).find((a) => a.undoable && !a.undone);
  const undo = async () => {
    const r = await call("post", `/tournaments/${tid}/undo`, {}).catch(() => null);
    if (r) { toast.success(`Отменено: ${r.undone}`); reload(); }
  };
  return (
    <div className="px-8 py-8 max-w-[1760px]">
      <PageHeader title="Журнал действий" subtitle="Все изменения сетки, результатов и опасные RCON-команды. Изменения сетки можно отменять последовательно.">
        <Button onClick={undo} disabled={!lastUndoable} data-testid="audit-undo-button" className="max-w-[440px] min-w-0" title={lastUndoable?.summary}><Undo2 className="h-4 w-4 shrink-0" /> <span className="truncate">Отменить: {lastUndoable ? lastUndoable.summary : "—"}</span></Button>
      </PageHeader>
      {!data?.length ? <Empty icon={ScrollText} title="Журнал пуст" /> : (
        <div className="panel overflow-hidden" data-testid="audit-table">
          {data.map((a) => (
            <div key={a.id} className={cn("grid grid-cols-[170px_190px_1fr_120px] gap-4 px-4 py-2.5 border-b border-[hsl(var(--border)/0.6)] last:border-0 text-sm items-center", a.undone && "opacity-45 line-through")} data-testid="audit-row">
              <span className="font-mono text-xs text-[hsl(var(--muted-foreground))]">{fmtTime(a.ts)}</span>
              <span className="font-mono text-xs ct-text">{a.action}</span>
              <span>{a.summary}{a.meta?.invalidated?.length > 0 && <span className="text-xs text-amber-300 ml-2">сброшено: {a.meta.invalidated.join(", ")}</span>}</span>
              <span className="text-xs text-right text-[hsl(var(--muted-foreground))]">{a.undone ? "отменено" : a.undoable ? "можно отменить" : ""}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
