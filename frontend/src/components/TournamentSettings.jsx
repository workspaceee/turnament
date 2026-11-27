import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { call } from "@/lib/api";
import { ALL_MAPS, mapMeta, roundKeys } from "@/lib/cs2";
import { useApi } from "@/lib/live";
import { cn } from "@/lib/utils";

export default function TournamentSettings({ t, open, onOpenChange, onSaved }) {
  const [f, setF] = useState(null);
  const [custom, setCustom] = useState("");
  const { data: servers } = useApi(open ? "/servers" : null, { poll: 0 });
  const { data: presets } = useApi(open ? "/presets" : null, { poll: 0 });
  useEffect(() => {
    if (open && t) setF({ ...t, bo_cfg: { ...(t.bo_cfg || {}) } });
  }, [open, t]);
  if (!f) return null;
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const draft = t.status === "draft";
  const keys = roundKeys(f, Math.max(t.team_count || 2, Object.keys(t.seeds || {}).length));
  const toggleMap = (m) => set("map_pool", f.map_pool.includes(m) ? f.map_pool.filter((x) => x !== m) : [...f.map_pool, m]);
  const save = async () => {
    const body = {
      name: f.name, default_bo: f.default_bo, bo_cfg: f.bo_cfg, map_pool: f.map_pool, players_per_team: +f.players_per_team,
      default_server_id: f.default_server_id || "", default_preset_id: f.default_preset_id || "", decider_side: f.decider_side, veto_timer: +f.veto_timer,
    };
    if (draft) Object.assign(body, { format: f.format, third_place: f.third_place, gf_reset: f.gf_reset });
    const r = await call("patch", `/tournaments/${t.id}`, body, { success: "Настройки сохранены" }).catch(() => null);
    if (r) { onOpenChange(false); onSaved?.(r); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl bg-[hsl(var(--surface-1))] max-h-[90vh] overflow-y-auto" data-testid="tournament-settings-dialog">
        <DialogHeader>
          <DialogTitle className="font-display">Настройки турнира</DialogTitle>
          <DialogDescription>{draft ? "Турнир ещё не запущен — можно менять всё." : "Формат сетки заблокирован после старта. BO применится к матчам без вето и результата."}</DialogDescription>
        </DialogHeader>
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div><label className="text-xs text-[hsl(var(--muted-foreground))]">Название</label><Input value={f.name} onChange={(e) => set("name", e.target.value)} className="mt-1" data-testid="settings-name-input" /></div>
            <div><label className="text-xs text-[hsl(var(--muted-foreground))]">Игроков в команде (MatchZy)</label><Input type="number" min={1} max={5} value={f.players_per_team} onChange={(e) => set("players_per_team", e.target.value)} className="mt-1" data-testid="settings-ppt-input" /></div>
          </div>
          {draft && (
            <div className="grid grid-cols-3 gap-3">
              {[["single", "Single Elimination"], ["double", "Double Elimination"]].map(([v, l]) => (
                <Button key={v} type="button" variant={f.format === v ? "default" : "secondary"} onClick={() => set("format", v)} data-testid={`settings-format-${v}`}>{l}</Button>
              ))}
              {f.format === "single" ? (
                <label className="flex items-center justify-between rounded-md border border-[hsl(var(--border))] px-3 text-sm">3-е место <Switch checked={!!f.third_place} onCheckedChange={(v) => set("third_place", v)} data-testid="settings-third-place-switch" /></label>
              ) : (
                <label className="flex items-center justify-between rounded-md border border-[hsl(var(--border))] px-3 text-sm">Перезапуск GF <Switch checked={!!f.gf_reset} onCheckedChange={(v) => set("gf_reset", v)} data-testid="settings-gf-reset-switch" /></label>
              )}
            </div>
          )}
          <div>
            <div className="text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))] mb-2">Формат серий по раундам</div>
            <div className="flex items-center gap-2 mb-2"><span className="text-sm w-48">По умолчанию</span>{[1, 3, 5].map((b) => <Button key={b} size="sm" variant={f.default_bo === b ? "default" : "secondary"} onClick={() => set("default_bo", b)} data-testid={`settings-default-bo-${b}`}>BO{b}</Button>)}</div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
              {keys.map((k) => {
                const val = f.bo_cfg[k.key] ?? f.default_bo;
                return (
                  <div key={k.key} className="flex items-center gap-2">
                    <span className="text-sm w-48 truncate text-[hsl(var(--muted-foreground))]">{k.label}</span>
                    {[1, 3, 5].map((b) => (
                      <button key={b} onClick={() => set("bo_cfg", { ...f.bo_cfg, [k.key]: b })} data-testid={`settings-bo-${k.key}-${b}`}
                        className={cn("h-7 px-2 rounded text-xs font-semibold border", val === b ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.15)] text-white" : "border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:text-white")}>BO{b}</button>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))] mb-2">Пул карт ({f.map_pool.length}) — для BO1/BO3/BO5 нужно 7 карт</div>
            <div className="flex flex-wrap gap-1.5">
              {[...new Set([...ALL_MAPS, ...f.map_pool])].map((m) => (
                <button key={m} onClick={() => toggleMap(m)} data-testid={`settings-map-${m}`}
                  className={cn("h-8 px-3 rounded-md text-sm border transition-colors", f.map_pool.includes(m) ? "border-[hsl(var(--ct))] bg-[hsl(var(--ct)/0.15)] text-white" : "border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:text-white")}>{mapMeta(m).name}</button>
              ))}
            </div>
            <div className="flex gap-2 mt-2">
              <Input value={custom} onChange={(e) => setCustom(e.target.value.trim())} placeholder="Своя карта: de_cbble или Workshop ID" className="h-9 font-mono" data-testid="settings-custom-map-input" />
              <Button variant="secondary" disabled={!custom} onClick={() => { if (!f.map_pool.includes(custom)) set("map_pool", [...f.map_pool, custom]); setCustom(""); }} data-testid="settings-custom-map-add">Добавить</Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-[hsl(var(--muted-foreground))]">Сервер по умолчанию</label>
              <select value={f.default_server_id || ""} onChange={(e) => set("default_server_id", e.target.value)} className="mt-1 h-9 w-full rounded-md border border-[hsl(var(--input))] bg-[hsl(var(--surface-2))] px-2 text-sm" data-testid="settings-default-server-select">
                <option value="">— не выбран —</option>
                {(servers || []).map((s) => <option key={s.id} value={s.id}>{s.name} ({s.host}:{s.port})</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-[hsl(var(--muted-foreground))]">Пресет при запуске без MatchZy</label>
              <select value={f.default_preset_id || ""} onChange={(e) => set("default_preset_id", e.target.value)} className="mt-1 h-9 w-full rounded-md border border-[hsl(var(--input))] bg-[hsl(var(--surface-2))] px-2 text-sm" data-testid="settings-default-preset-select">
                <option value="">— без пресета —</option>
                {(presets || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-[hsl(var(--muted-foreground))]">Таймер хода вето (сек)</label>
              <Input type="number" min={10} max={300} value={f.veto_timer} onChange={(e) => set("veto_timer", e.target.value)} className="mt-1" data-testid="settings-veto-timer-input" />
            </div>
            <div>
              <label className="text-xs text-[hsl(var(--muted-foreground))]">Сторона на десайдере</label>
              <select value={f.decider_side} onChange={(e) => set("decider_side", e.target.value)} className="mt-1 h-9 w-full rounded-md border border-[hsl(var(--input))] bg-[hsl(var(--surface-2))] px-2 text-sm" data-testid="settings-decider-side-select">
                <option value="knife">Ножевой раунд</option>
                <option value="team_b_side">Выбирает команда B</option>
                <option value="team_a_side">Выбирает команда A</option>
              </select>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Отмена</Button>
          <Button onClick={save} data-testid="settings-save-button">Сохранить</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
