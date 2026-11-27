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
      <div className="hero-glow rounded-2xl -mx-2 px-2 pt-2">
        <PageHeader title="Турниры" subtitle="Создайте турнир, добавьте команды — и сетка, вето и серверы управляются из одного места.">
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
            <div className="panel p-5 group hover:border-[hsl(var(--ring)/0.4)] transition-colors cursor-pointer" onClick={() => { localStorage.setItem(LAST_T_KEY, t.id); nav(`/t/${t.id}`); }} data-testid="tournament-card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-display text-xl font-semibold truncate">{t.name}</div>
                  <div className="text-xs text-[hsl(var(--muted-foreground))] mt-1">{t.format === "double" ? "Double Elimination" : "Single Elimination"} · BO{t.default_bo} · {fmtTime(t.created_at)}</div>
                </div>
                <StatusPill status={t.status} />
              </div>
              <div className="mt-5 flex items-center gap-5 text-sm">
                <span className="flex items-center gap-1.5 text-[hsl(var(--muted-foreground))]"><Users className="h-4 w-4" /> <span className="text-white font-mono">{t.team_count}</span> команд</span>
                <span className="flex items-center gap-1.5 text-[hsl(var(--muted-foreground))]"><Swords className="h-4 w-4" /> <span className="text-white font-mono">{t.finished_count}/{t.match_count}</span> матчей</span>
              </div>
              <div className="mt-3 h-1.5 rounded-full bg-[hsl(var(--surface-3))] overflow-hidden">
                <div className="h-full bg-gradient-to-r from-[hsl(var(--ct))] to-[hsl(var(--t))]" style={{ width: `${t.match_count ? (100 * t.finished_count) / t.match_count : 0}%` }} />
              </div>
              <div className="mt-4 flex items-center justify-between" onClick={(e) => e.stopPropagation()}>
                <HoldButton className="h-8 text-xs opacity-0 group-hover:opacity-100 focus-visible:opacity-100" onConfirm={async () => { const r = await call("post", `/tournaments/${t.id}/archive`, {}, { success: "Турнир перенесён в архив" }).catch(() => null); if (!r) return; if (localStorage.getItem(LAST_T_KEY) === t.id) localStorage.removeItem(LAST_T_KEY); reload(); reloadArchive?.(); }} testId="tournament-archive-hold-button"><Archive className="h-3.5 w-3.5" /> В архив</HoldButton>
                <span className="text-sm text-[hsl(var(--primary))] inline-flex items-center gap-1">Открыть <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" /></span>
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
    <button type="button" onClick={onClick} data-testid={testId} className={cn("rounded-lg border p-3 text-left transition-colors", active ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.1)]" : "border-[hsl(var(--border))] hover:bg-[hsl(var(--surface-2))]")}>
      <div className="font-semibold text-sm">{title}</div>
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
          <DialogTitle className="font-display">Новый турнир</DialogTitle>
          <DialogDescription>BO для каждого раунда, пул карт и сервер по умолчанию настраиваются потом на дашборде.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <div>
            <label className="text-xs text-[hsl(var(--muted-foreground))]">Название</label>
            <Input autoFocus value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Например: LAN Cup #7" className="mt-1" data-testid="tournament-name-input" required />
          </div>
          <div>
            <label className="text-xs text-[hsl(var(--muted-foreground))]">Формат сетки</label>
            <div className="grid grid-cols-2 gap-2 mt-1">
              <Opt active={f.format === "single"} onClick={() => set("format", "single")} title="Single Elimination" text="Проиграл — выбыл. Быстро." testId="tournament-format-single" />
              <Opt active={f.format === "double"} onClick={() => set("format", "double")} title="Double Elimination" text="Верхняя + нижняя сетка. От 4 команд." testId="tournament-format-double" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-[hsl(var(--muted-foreground))]">Серии по умолчанию</label>
              <div className="flex gap-1.5 mt-1">{[1, 3, 5].map((b) => <Button key={b} type="button" size="sm" variant={f.default_bo === b ? "default" : "secondary"} onClick={() => set("default_bo", b)} data-testid={`tournament-bo-${b}`}>BO{b}</Button>)}</div>
            </div>
            <div>
              <label className="text-xs text-[hsl(var(--muted-foreground))]">{f.format === "double" ? "Гранд-финал" : "Матч за 3-е место"}</label>
              <div className="flex gap-1.5 mt-1">{[1, 3, 5].map((b) => <Button key={b} type="button" size="sm" variant={f.final_bo === b ? "default" : "secondary"} onClick={() => set("final_bo", b)} data-testid={`tournament-final-bo-${b}`}>BO{b}</Button>)}</div>
            </div>
          </div>
          {f.format === "single" ? (
            <label className="flex items-center justify-between rounded-lg border border-[hsl(var(--border))] p-3"><span className="text-sm">Матч за 3-е место</span><Switch checked={f.third_place} onCheckedChange={(v) => set("third_place", v)} data-testid="tournament-third-place-switch" /></label>
          ) : (
            <label className="flex items-center justify-between rounded-lg border border-[hsl(var(--border))] p-3"><span className="text-sm">Перезапуск гранд-финала (команде из нижней сетки нужно выиграть дважды)</span><Switch checked={f.gf_reset} onCheckedChange={(v) => set("gf_reset", v)} data-testid="tournament-gf-reset-switch" /></label>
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
