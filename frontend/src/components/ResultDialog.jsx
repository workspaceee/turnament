import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Plus, Trash2, Trophy } from "lucide-react";
import { TeamLogo } from "./common";
import { mapMeta, ALL_MAPS } from "@/lib/cs2";
import { useCascade } from "./Cascade";
import { cn } from "@/lib/utils";
import { call } from "@/lib/api";

/** Enter final series result: per-map score -> series winner computed automatically. */
export default function ResultDialog({ match, open, onOpenChange, onDone }) {
  const run = useCascade();
  const [tab, setTab] = useState("maps");
  const [rows, setRows] = useState([]);
  const [wo, setWo] = useState(null);
  const bo = match?.best_of || 1;

  useEffect(() => {
    if (!open || !match) return;
    const src = match.pending_result?.maps?.length ? match.pending_result.maps : match.maps || [];
    const base = src.length ? src.map((x) => ({ map: x.map || "", a: x.score_a ?? "", b: x.score_b ?? "" })) : [{ map: "", a: "", b: "" }];
    setRows(base.slice(0, bo));
    setWo(null);
    setTab("maps");
  }, [open, match, bo]);

  const calc = useMemo(() => {
    let wa = 0, wb = 0, bad = null;
    rows.forEach((r, i) => {
      if (r.a === "" || r.b === "") return;
      const a = +r.a, b = +r.b;
      if (a === b) bad = `Карта ${i + 1}: ничья невозможна`;
      else if (a > b) wa++; else wb++;
    });
    const need = Math.floor(bo / 2) + 1;
    const winner = wa >= need ? 0 : wb >= need ? 1 : null;
    return { wa, wb, winner, bad, need };
  }, [rows, bo]);

  if (!match) return null;
  const A = match.teams?.[0], B = match.teams?.[1];
  const set = (i, k, v) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  const submit = async () => {
    const body = tab === "walkover"
      ? { kind: "walkover", winner_slot: wo }
      : { kind: "normal", maps: rows.filter((r) => r.a !== "" && r.b !== "").map((r) => ({ map: r.map || null, score_a: +r.a, score_b: +r.b })) };
    const r = await run(`/matches/${match.id}/result`, body, { success: "Результат сохранён — сетка обновлена" });
    if (r) {
      onOpenChange(false);
      onDone?.(r);
    }
  };

  const filled = rows.filter((r) => r.a !== "" && r.b !== "");
  const canProgress = tab === "maps" && calc.winner === null && !calc.bad && filled.length > 0;
  const saveProgress = async () => {
    const body = { maps: rows.map((r) => ({ map: r.map || null, score_a: r.a === "" ? null : +r.a, score_b: r.b === "" ? null : +r.b })) };
    let r = null;
    try { r = await call("post", `/matches/${match.id}/progress`, body, { success: `Промежуточный счёт ${calc.wa}:${calc.wb} сохранён — матч продолжается` }); } catch { return; }
    if (r) {
      onOpenChange(false);
      onDone?.(r);
    }
  };

  const canSubmit = tab === "walkover" ? wo !== null : calc.winner !== null && !calc.bad && calc.wa + calc.wb <= bo;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-[hsl(var(--surface-1))]" data-testid="result-dialog">
        <DialogHeader>
          <DialogTitle className="t-h2">Результат матча {match.code} · BO{bo}</DialogTitle>
          <DialogDescription>Введите счёт по картам — победитель серии определится автоматически и продвинется по сетке.</DialogDescription>
        </DialogHeader>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="bg-[hsl(var(--surface-2))]">
            <TabsTrigger value="maps" data-testid="result-tab-maps">Счёт по картам</TabsTrigger>
            <TabsTrigger value="walkover" data-testid="result-tab-walkover">Тех. победа</TabsTrigger>
          </TabsList>
          <TabsContent value="maps" className="mt-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 mb-3 px-1">
              <div className="flex items-center gap-2 justify-end min-w-0"><span className="font-semibold text-sm leading-tight line-clamp-2 break-words text-right" title={A?.name}>{A?.name}</span><TeamLogo team={A} size={30} /></div>
              <div className={cn("font-mono text-2xl tabular-nums font-semibold px-3", calc.winner === null ? "text-[hsl(var(--muted-foreground))]" : "")} data-testid="result-series-score">
                {calc.wa} : {calc.wb}
              </div>
              <div className="flex items-center gap-2 min-w-0"><TeamLogo team={B} size={30} /><span className="font-semibold text-sm leading-tight line-clamp-2 break-words" title={B?.name}>{B?.name}</span></div>
            </div>
            <div className="space-y-2">
              {rows.map((r, i) => (
                <div key={i} className="grid grid-cols-[150px_1fr_auto_1fr_36px] gap-2 items-center">
                  <select
                    data-testid={`result-map-select-${i}`}
                    value={r.map}
                    onChange={(e) => set(i, "map", e.target.value)}
                    className="select-native"
                  >
                    <option value="">Карта {i + 1}</option>
                    {[...new Set([r.map, ...(match.tournament?.map_pool || []), ...ALL_MAPS].filter(Boolean))].map((m) => <option key={m} value={m}>{mapMeta(m).name}</option>)}
                  </select>
                  <Input data-testid={`result-score-a-${i}`} type="number" min={0} value={r.a} onChange={(e) => set(i, "a", e.target.value)} className={cn("text-center font-mono text-lg h-9", r.a !== "" && r.b !== "" && +r.a > +r.b && "border-primary/70")} placeholder="0" />
                  <span className="text-[hsl(var(--muted-foreground))]">:</span>
                  <Input data-testid={`result-score-b-${i}`} type="number" min={0} value={r.b} onChange={(e) => set(i, "b", e.target.value)} className={cn("text-center font-mono text-lg h-9", r.a !== "" && r.b !== "" && +r.b > +r.a && "border-primary/70")} placeholder="0" />
                  <Button size="icon" variant="ghost" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} disabled={rows.length === 1} data-testid={`result-remove-map-${i}`}><Trash2 className="h-4 w-4" /></Button>
                </div>
              ))}
            </div>
            {rows.length < bo && (
              <Button variant="ghost" size="sm" className="mt-2" onClick={() => setRows((rs) => [...rs, { map: match.maps?.[rs.length]?.map || "", a: "", b: "" }])} data-testid="result-add-map-button">
                <Plus className="h-4 w-4 mr-1" /> Карта
              </Button>
            )}
            <div className="mt-3 text-xs text-[hsl(var(--muted-foreground))]">
              {calc.bad ? <span className="text-red-300" data-testid="result-hint">{calc.bad}</span> : calc.winner === null ? <span data-testid="result-hint">Серия ещё не решена: для победы в BO{bo} нужно {calc.need} победы на картах. Можно сохранить текущий счёт — команда пройдёт дальше, когда серия завершится.</span> : <span className="text-primary inline-flex items-center gap-1 break-words" data-testid="result-hint"><Trophy className="h-3.5 w-3.5 shrink-0" /> Победитель: {calc.winner === 0 ? A?.name : B?.name}</span>}
            </div>
          </TabsContent>
          <TabsContent value="walkover" className="mt-4">
            <div className="text-sm text-[hsl(var(--muted-foreground))] mb-3">Неявка, дисквалификация или отказ — выберите команду, которая проходит дальше.</div>
            <div className="grid grid-cols-2 gap-3">
              {[A, B].map((t, i) => (
                <button key={i} data-testid={`walkover-team-${i}`} onClick={() => setWo(i)} className={cn("panel flex items-center gap-3 p-4 text-left transition-colors", wo === i ? "border-primary/70 bg-primary/10" : "hover:bg-[hsl(var(--surface-2))]")}>
                  <TeamLogo team={t} size={36} /><div className="min-w-0"><div className="font-semibold text-sm leading-tight line-clamp-2 break-words" title={t?.name}>{t?.name}</div><div className="text-xs text-[hsl(var(--muted-foreground))]">Тех. победа 1:0</div></div>
                </button>
              ))}
            </div>
          </TabsContent>
        </Tabs>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Отмена</Button>
          {tab === "maps" && calc.winner === null && (
            <Button variant="outline" onClick={saveProgress} disabled={!canProgress} data-testid="result-save-progress-button">Сохранить текущий счёт</Button>
          )}
          <Button onClick={submit} disabled={!canSubmit} title={!canSubmit && tab === "maps" ? "Серия ещё не завершена" : undefined} data-testid="result-submit-button">Сохранить и продвинуть</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
