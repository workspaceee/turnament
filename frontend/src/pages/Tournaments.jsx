import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Trophy, Upload, Users, Swords, ArrowRight, Trash2, Archive, ArchiveRestore } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { PageHeader, Empty, StatusPill } from "@/components/common";
import HoldButton from "@/components/HoldButton";
import { useApi } from "@/lib/live";
import { call } from "@/lib/api";
import { fmtTime, LAST_T_KEY } from "@/lib/cs2";
import { cn } from "@/lib/utils";

export default function Tournaments() {
  const { data, loading, reload } = useApi("/tournaments", { types: ["bracket", "teams"] });
  const [open, setOpen] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  const { data: archived, reload: reloadArchive } = useApi(showArchive ? "/tournaments?archived=true" : null, { types: ["bracket"] });
  const nav = useNavigate();
  const fileRef = useRef(null);

  const importFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const json = JSON.parse(await f.text());
      const r = await call("post", "/tournaments/import", json, { success: "Турнир импортирован" });
      nav(`/t/${r.id}`);
    } catch (_) {}
    e.target.value = "";
  };

  return (
    <div className="px-8 py-8 max-w-[1760px]">
      <div>
        <PageHeader title="Турниры" eyebrow="Панель организатора" subtitle="Создайте турнир, добавьте команды — и сетка, вето и серверы управляются из одного места.">
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={importFile} data-testid="tournament-import-file-input" />
          <Button variant="secondary" onClick={() => fileRef.current?.click()} data-testid="tournament-import-button"><Upload className="h-4 w-4 mr-1.5" /> Импорт JSON</Button>
          <Button onClick={() => setOpen(true)} data-testid="tournament-create-open-button"><Plus className="h-4 w-4 mr-1.5" /> Новый турнир</Button>
        </PageHeader>
      </div>
      {!loading && !data?.length && (
        <Empty icon={Trophy} title="Пока нет турниров" text="Создайте первый турнир: формат сетки и серии можно будет поменять в настройках.">
          <Button onClick={() => setOpen(true)} data-testid="tournament-create-empty-button"><Plus className="h-4 w-4 mr-1.5" /> Создать турнир</Button>
        </Empty>
      )}
      <div className="grid grid-cols-3 2xl:grid-cols-4 gap-4">
        {(data || []).map((t, i) => (
          <motion.div key={t.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
            <div className="panel group overflow-hidden cursor-pointer transition-[border-color,transform] duration-200 hover:border-[hsl(var(--primary)/0.5)] hover:-translate-y-0.5" onClick={() => { localStorage.setItem(LAST_T_KEY, t.id); nav(`/t/${t.id}`); }} data-testid="tournament-card">
              <div className="hero-glow px-5 pt-5 pb-4 border-b border-[hsl(var(--border))]">
                <div className="flex items-start justify-between gap-3">
                  <div className="h-11 w-11 rounded-xl bg-[hsl(var(--primary)/0.14)] border border-[hsl(var(--primary)/0.35)] flex items-center justify-center shrink-0"><Trophy className="h-5 w-5 text-[hsl(var(--primary))]" /></div>
                  <StatusPill status={t.status} />
                </div>
                <div className="t-h2 line-clamp-2 break-words mt-4 min-h-[56px]" title={t.name}>{t.name}</div>
                <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                  <span className="text-[11px] font-semibold rounded-md bg-[hsl(var(--surface-3))] px-2 h-5 inline-flex items-center">{t.format === "double" ? "Double Elim" : "Single Elim"}</span>
                  <span className="text-[11px] font-mono font-semibold rounded-md bg-[hsl(var(--surface-3))] px-2 h-5 inline-flex items-center">BO{t.default_bo}</span>
                  <span className="t-meta ml-1">{fmtTime(t.created_at).split(",")[0]}</span>
                </div>
              </div>
              <div className="px-5 py-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="panel-inset px-3 py-2.5"><div className="eyebrow !text-[10px] flex items-center gap-1.5"><Users className="h-3 w-3" /> Команд</div><div className="t-score text-xl mt-1">{t.team_count}</div></div>
                  <div className="panel-inset px-3 py-2.5"><div className="eyebrow !text-[10px] flex items-center gap-1.5"><Swords className="h-3 w-3" /> Матчей</div><div className="t-score text-xl mt-1">{t.finished_count}<span className="text-[hsl(var(--subtle-foreground))]">/{t.match_count}</span></div></div>
                </div>
                <div className="mt-3 h-1.5 rounded-full bg-[hsl(var(--surface-3))] overflow-hidden">
                  <div className="h-full brand-gradient-x" style={{ width: `${t.match_count ? (100 * t.finished_count) / t.match_count : 0}%` }} />
                </div>
                <div className="mt-4 flex items-center justify-between" onClick={(e) => e.stopPropagation()}>
                  <HoldButton className="h-8 text-xs opacity-0 group-hover:opacity-100 focus-visible:opacity-100" tone="warn" onConfirm={async () => { const r = await call("post", `/tournaments/${t.id}/archive`, {}, { success: "Турнир перенесён в архив" }).catch(() => null); if (!r) return; if (localStorage.getItem(LAST_T_KEY) === t.id) localStorage.removeItem(LAST_T_KEY); reload(); reloadArchive?.(); }} testId="tournament-archive-hold-button"><Archive className="h-3.5 w-3.5" /> В архив</HoldButton>
                  <span className="text-sm font-semibold text-[hsl(var(--primary))] inline-flex items-center gap-1" onClick={() => { localStorage.setItem(LAST_T_KEY, t.id); nav(`/t/${t.id}`); }}>Открыть <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" /></span>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
      <div className="mt-10">
        <Button variant="ghost" size="sm" onClick={() => setShowArchive((x) => !x)} data-testid="tournament-archive-toggle-button"><Archive className="h-4 w-4 mr-1.5" /> {showArchive ? "Скрыть архив" : "Показать архив"}</Button>
        {showArchive && (
          <div className="mt-3 panel divide-y divide-[hsl(var(--border))]" data-testid="tournament-archive-list">
            {!archived?.length && <div className="p-4 text-sm text-[hsl(var(--muted-foreground))]">Архив пуст.</div>}
            {(archived || []).map((t) => (
              <div key={t.id} className="flex items-center gap-4 px-4 py-3" data-testid="tournament-archive-row">
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{t.name}</div>
                  <div className="text-xs text-[hsl(var(--muted-foreground))]">{t.team_count} команд · {t.finished_count}/{t.match_count} матчей · в архиве с {fmtTime(t.archived_at)}</div>
                </div>
                <Button size="sm" variant="secondary" onClick={async () => { const r = await call("post", `/tournaments/${t.id}/restore`, {}, { success: "Турнир восстановлен" }).catch(() => null); if (r) { reload(); reloadArchive(); } }} data-testid="tournament-restore-button"><ArchiveRestore className="h-4 w-4 mr-1.5" /> Восстановить</Button>
                <HoldButton className="h-8 text-xs" onConfirm={async () => { const r = await call("delete", `/tournaments/${t.id}`, null, { success: "Турнир удалён навсегда" }).catch(() => null); if (r) reloadArchive(); }} testId="tournament-delete-forever-hold-button"><Trash2 className="h-3.5 w-3.5" /> Удалить навсегда</HoldButton>
              </div>
            ))}
          </div>
        )}
      </div>
      <CreateDialog open={open} onOpenChange={setOpen} onCreated={(t) => { localStorage.setItem(LAST_T_KEY, t.id); nav(`/t/${t.id}/teams`); }} />
    </div>
  );
}

function Opt({ active, onClick, title, text, testId }) {
  return (
    <button type="button" onClick={onClick} data-testid={testId} className={cn("rounded-xl border p-4 text-left transition-colors", active ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.08)]" : "border-[hsl(var(--border))] bg-[hsl(var(--surface-2))] hover:border-[hsl(var(--border-strong))]")}>
      <div className="t-card">{title}</div>
      <div className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">{text}</div>
    </button>
  );
}

function CreateDialog({ open, onOpenChange, onCreated }) {
  const [f, setF] = useState({ name: "", format: "single", default_bo: 1, final_bo: 3, third_place: true, gf_reset: false });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const submit = async (e) => {
    e.preventDefault();
    const bo_cfg = f.format === "double" ? { GF: f.final_bo } : { TP: f.final_bo };
    const t = await call("post", "/tournaments", { name: f.name.trim(), format: f.format, default_bo: f.default_bo, third_place: f.third_place, gf_reset: f.gf_reset, bo_cfg }, { success: "Турнир создан — добавьте команды" }).catch(() => null);
    if (t) { onOpenChange(false); onCreated(t); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl bg-[hsl(var(--surface-1))]" data-testid="tournament-create-dialog">
        <DialogHeader>
          <DialogTitle className="t-h2">Новый турнир</DialogTitle>
          <DialogDescription>BO для каждого раунда, пул карт и сервер по умолчанию — потом в «Настройках турнира».</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <div>
            <label className="t-label">Название</label>
            <Input autoFocus value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Например: LAN Cup #7" className="mt-1.5 h-10" data-testid="tournament-name-input" required />
          </div>
          <div>
            <label className="t-label">Формат сетки</label>
            <div className="grid grid-cols-2 gap-2 mt-1.5">
              <Opt active={f.format === "single"} onClick={() => set("format", "single")} title="Single Elimination" text="Проиграл — выбыл. Быстро." testId="tournament-format-single" />
              <Opt active={f.format === "double"} onClick={() => set("format", "double")} title="Double Elimination" text="Верхняя + нижняя сетка. От 4 команд." testId="tournament-format-double" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="t-label">Серии по умолчанию</label>
              <div className="flex gap-1.5 mt-1.5">{[1, 3, 5].map((b) => <Button key={b} type="button" size="sm" variant={f.default_bo === b ? "default" : "secondary"} onClick={() => set("default_bo", b)} data-testid={`tournament-bo-${b}`}>BO{b}</Button>)}</div>
            </div>
            <div>
              <label className="t-label">{f.format === "double" ? "Гранд-финал" : "Матч за 3-е место"}</label>
              <div className="flex gap-1.5 mt-1.5">{[1, 3, 5].map((b) => <Button key={b} type="button" size="sm" variant={f.final_bo === b ? "default" : "secondary"} onClick={() => set("final_bo", b)} data-testid={`tournament-final-bo-${b}`}>BO{b}</Button>)}</div>
            </div>
          </div>
          {f.format === "single" ? (
            <label className="flex items-center justify-between gap-4 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--surface-0))] p-4"><span className="text-sm">Матч за 3-е место</span><Switch checked={f.third_place} onCheckedChange={(v) => set("third_place", v)} data-testid="tournament-third-place-switch" /></label>
          ) : (
            <label className="flex items-center justify-between gap-4 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--surface-0))] p-4"><span className="text-sm">Перезапуск гранд-финала (команде из нижней сетки нужно выиграть дважды)</span><Switch checked={f.gf_reset} onCheckedChange={(v) => set("gf_reset", v)} data-testid="tournament-gf-reset-switch" /></label>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Отмена</Button>
            <Button type="submit" disabled={!f.name.trim()} data-testid="tournament-create-submit-button">Создать</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
