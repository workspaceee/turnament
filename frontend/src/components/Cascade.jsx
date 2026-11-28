import { createContext, useCallback, useContext, useState } from "react";
import { AlertTriangle, RotateCcw, Lock } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { http, errMsg } from "@/lib/api";

const Ctx = createContext(null);

/**
 * Every bracket mutation goes through here: dry-run first, show cascade preview if
 * finished/active downstream matches would be affected, then apply with chosen strategy.
 */
export function CascadeProvider({ children }) {
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (url, body = {}, { success, onDone } = {}) => {
    try {
      const pre = (await http.post(url, { ...body, dry_run: true })).data;
      if ((pre.invalidated?.length || 0) + (pre.reset_active?.length || 0) === 0) {
        const r = (await http.post(url, { ...body, dry_run: false })).data;
        if (success) toast.success(success);
        onDone?.(r);
        return r;
      }
      return await new Promise((resolve) => setPending({ url, body, pre, success, onDone, resolve }));
    } catch (e) {
      toast.error(errMsg(e));
      return null;
    }
  }, []);

  const apply = async (strategy) => {
    const p = pending;
    setBusy(true);
    try {
      const r = (await http.post(p.url, { ...p.body, dry_run: false, strategy })).data;
      toast.success(p.success || "Изменения применены", { description: "Всегда можно отменить в Журнале или Ctrl+Z на сетке" });
      p.onDone?.(r);
      p.resolve(r);
      setPending(null);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const cancel = () => {
    pending?.resolve(null);
    setPending(null);
  };

  const Row = ({ r }) => (
    <div className="flex items-center gap-3 rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--surface-2))] px-3 py-2 text-sm">
      <span className="font-mono text-xs text-[hsl(var(--muted-foreground))] w-12 shrink-0">{r.code}</span>
      <span className="flex-1 min-w-0 truncate" title={(r.teams || []).join(" vs ")}>{(r.teams || []).join(" vs ")}</span>
      {r.score && <span className="font-mono tabular-nums text-xs shrink-0">{r.score[0]}:{r.score[1]}</span>}
      {r.label && <span className="text-xs text-[hsl(var(--muted-foreground))] shrink-0">{r.label}</span>}
    </div>
  );

  return (
    <Ctx.Provider value={run}>
      {children}
      <Dialog open={!!pending} onOpenChange={(o) => !o && cancel()}>
        <DialogContent className="max-w-xl bg-[hsl(var(--surface-1))]" data-testid="cascade-preview-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display"><AlertTriangle className="h-5 w-5 text-amber-400" /> Предпросмотр каскада</DialogTitle>
            <DialogDescription>Это изменение затрагивает уже сыгранные или идущие матчи дальше по сетке.</DialogDescription>
          </DialogHeader>
          {pending && (
            <div className="space-y-4">
              {pending.pre.invalidated?.length > 0 && (
                <div>
                  <div className="text-xs uppercase tracking-wider text-red-300 mb-2">Результаты будут сброшены ({pending.pre.invalidated.length})</div>
                  <div className="space-y-1.5" data-testid="cascade-invalidated-list">{pending.pre.invalidated.map((r) => <Row key={r.code} r={r} />)}</div>
                </div>
              )}
              {pending.pre.reset_active?.length > 0 && (
                <div>
                  <div className="text-xs uppercase tracking-wider text-amber-300 mb-2">Вето / запуск будут сброшены ({pending.pre.reset_active.length})</div>
                  <div className="space-y-1.5">{pending.pre.reset_active.map((r) => <Row key={r.code} r={r} />)}</div>
                </div>
              )}
            </div>
          )}
          <DialogFooter className="gap-2 sm:justify-between flex-wrap">
            <Button variant="ghost" onClick={cancel} data-testid="cascade-cancel-button">Отмена</Button>
            <div className="flex gap-2">
              {pending?.pre.invalidated?.length > 0 && (
                <Button variant="secondary" disabled={busy} onClick={() => apply("keep")} data-testid="cascade-keep-button" title="Зафиксировать участников сыгранных матчей и сохранить их результаты">
                  <Lock className="h-4 w-4 mr-1" /> Сохранить сыгранные
                </Button>
              )}
              <Button variant="destructive" disabled={busy} onClick={() => apply("reset")} data-testid="cascade-apply-button">
                <RotateCcw className="h-4 w-4 mr-1" /> Применить и сбросить
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Ctx.Provider>
  );
}

export const useCascade = () => useContext(Ctx);
