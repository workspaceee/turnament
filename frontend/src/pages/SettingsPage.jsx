import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Settings2, GitBranch, Layers, Map as MapIcon, Server, ShieldAlert, Save, RotateCcw, Lock, Plus, Check, Download, Archive, Timer } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { PageHeader, Panel, Field, Segmented, Loading } from "@/components/common";
import HoldButton from "@/components/HoldButton";
import { useApi } from "@/lib/live";
import { call, http } from "@/lib/api";
import { ALL_MAPS, mapMeta, roundKeys, LAST_T_KEY } from "@/lib/cs2";
import { cn } from "@/lib/utils";

const SECTIONS = [
  ["general", "Общие", Settings2],
  ["format", "Формат сетки", GitBranch],
  ["series", "Серии по раундам", Layers],
  ["maps", "Пул карт", MapIcon],
  ["server", "Сервер и вето", Server],
  ["danger", "Данные и сброс", ShieldAlert],
];
const KEYS = ["name", "players_per_team", "format", "third_place", "gf_reset", "default_bo", "bo_cfg", "map_pool", "default_server_id", "default_preset_id", "veto_timer", "decider_side"];
const pick = (o) => Object.fromEntries(KEYS.map((k) => [k, k === "bo_cfg" ? { ...(o?.bo_cfg || {}) } : o?.[k] ?? (k.startsWith("default_") && k !== "default_bo" ? "" : o?.[k])]));

export default function SettingsPage() {
  const { tid } = useParams();
  const nav = useNavigate();
  const { data: t, reload } = useApi(`/tournaments/${tid}`, { types: ["bracket"], filter: (m) => m.tournament_id === tid, poll: 0 });
  const { data: servers } = useApi("/servers", { poll: 0 });
  const { data: presets } = useApi("/presets", { poll: 0 });
  const [f, setF] = useState(null);
  const [base, setBase] = useState(null);
  const [custom, setCustom] = useState("");
  const [active, setActive] = useState("general");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (t && !base) { const p = pick(t); setF(p); setBase(p); }
  }, [t, base]);

  useEffect(() => {
    const el = document.getElementById("main-scroll");
    if (!el) return;
    const h = () => {
      let cur = "general";
      for (const [id] of SECTIONS) { const s = document.getElementById(`sec-${id}`); if (s && s.getBoundingClientRect().top < 200) cur = id; }
      setActive(cur);
    };
    el.addEventListener("scroll", h);
    return () => el.removeEventListener("scroll", h);
  }, []);

  const dirty = useMemo(() => f && base && JSON.stringify(f) !== JSON.stringify(base), [f, base]);
  if (!t || !f) return <Loading />;
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const draft = t.status === "draft";
  const keys = roundKeys(f, Math.max(t.team_count || 2, Object.keys(t.seeds || {}).length));
  const toggleMap = (m) => set("map_pool", f.map_pool.includes(m) ? f.map_pool.filter((x) => x !== m) : [...f.map_pool, m]);
  const poolOk = f.map_pool.length >= 5;

  const save = async () => {
    setSaving(true);
    const body = {
      name: f.name, default_bo: f.default_bo, bo_cfg: f.bo_cfg, map_pool: f.map_pool, players_per_team: +f.players_per_team,
      default_server_id: f.default_server_id || "", default_preset_id: f.default_preset_id || "", decider_side: f.decider_side, veto_timer: +f.veto_timer,
    };
    if (draft) Object.assign(body, { format: f.format, third_place: f.third_place, gf_reset: f.gf_reset });
    const r = await call("patch", `/tournaments/${t.id}`, body, { success: "Настройки сохранены" }).catch(() => null);
    setSaving(false);
    if (r) { const p = pick(r); setF(p); setBase(p); reload(); }
  };
  const exportJson = async () => {
    const d = (await http.get(`/tournaments/${tid}/export`)).data;
    const blob = new Blob([JSON.stringify(d, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${t.name.replace(/\W+/g, "_")}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };
  const jump = (id) => document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="px-8 pt-8 pb-28 max-w-[1500px]" data-testid="tournament-settings-page">
      <PageHeader title="Настройки турнира" crumbs={[{ label: "Турниры", to: "/" }, { label: t.name, to: `/t/${tid}` }]}
        subtitle={draft ? "Турнир ещё не запущен — можно менять всё, включая формат сетки." : "Формат сетки заблокирован после старта. Новые BO применятся к матчам без вето и результата."} />
      <div className="grid grid-cols-[230px_1fr] gap-8">
        <nav className="sticky top-6 self-start space-y-0.5" data-testid="settings-section-nav">
          {SECTIONS.map(([id, label, Icon]) => (
            <button key={id} onClick={() => jump(id)} data-testid={`settings-nav-${id}`}
              className={cn("w-full flex items-center gap-2.5 h-9 px-3 rounded-lg text-sm font-medium transition-colors text-left",
                active === id ? "bg-[hsl(var(--surface-2))] text-white" : "text-[hsl(var(--muted-foreground))] hover:text-white hover:bg-[hsl(var(--surface-1))]")}>
              <Icon className={cn("h-4 w-4", active === id && "text-[hsl(var(--primary))]")} /> {label}
            </button>
          ))}
        </nav>

        <div className="space-y-6 min-w-0">
          <div id="sec-general" className="scroll-mt-6">
            <Panel title="Общие" icon={Settings2} description="Название показывается на дашборде, в оверлеях и на большом экране.">
              <div className="grid grid-cols-[1fr_220px] gap-5">
                <Field label="Название турнира"><Input value={f.name} onChange={(e) => set("name", e.target.value)} className="h-10" data-testid="settings-name-input" /></Field>
                <Field label="Игроков в команде" hint="Для белого списка MatchZy">
                  <Input type="number" min={1} max={5} value={f.players_per_team} onChange={(e) => set("players_per_team", e.target.value)} className="h-10 font-mono" data-testid="settings-ppt-input" />
                </Field>
              </div>
            </Panel>
          </div>

          <div id="sec-format" className="scroll-mt-6">
            <Panel title="Формат сетки" icon={GitBranch} right={!draft && <span className="inline-flex items-center gap-1.5 text-xs text-amber-200"><Lock className="h-3.5 w-3.5" /> заблокировано после старта</span>}>
              <div className={cn("grid grid-cols-2 gap-3", !draft && "opacity-60 pointer-events-none")}>
                {[["single", "Single Elimination", "Проиграл — выбыл. Быстро и просто."], ["double", "Double Elimination", "Верхняя + нижняя сетка. От 4 команд."]].map(([v, l, d]) => (
                  <button key={v} type="button" onClick={() => set("format", v)} data-testid={`settings-format-${v}`}
                    className={cn("rounded-xl border p-4 text-left transition-colors", f.format === v ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.08)]" : "border-[hsl(var(--border))] bg-[hsl(var(--surface-2))] hover:border-[hsl(var(--border-strong))]")}>
                    <div className="flex items-center justify-between"><span className="t-card">{l}</span>{f.format === v && <span className="h-5 w-5 rounded-full bg-[hsl(var(--primary))] flex items-center justify-center"><Check className="h-3.5 w-3.5 text-black" strokeWidth={3} /></span>}</div>
                    <div className="text-xs text-[hsl(var(--muted-foreground))] mt-1">{d}</div>
                  </button>
                ))}
              </div>
              <div className={cn("mt-3 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--surface-0))] px-4 h-14 flex items-center justify-between", !draft && "opacity-60 pointer-events-none")}>
                {f.format === "single" ? (
                  <><div><div className="text-sm font-medium">Матч за 3-е место</div><div className="text-xs text-[hsl(var(--muted-foreground))]">Проигравшие в полуфиналах играют за бронзу</div></div><Switch checked={!!f.third_place} onCheckedChange={(v) => set("third_place", v)} data-testid="settings-third-place-switch" /></>
                ) : (
                  <><div><div className="text-sm font-medium">Перезапуск гранд-финала</div><div className="text-xs text-[hsl(var(--muted-foreground))]">Команде из нижней сетки нужно выиграть дважды</div></div><Switch checked={!!f.gf_reset} onCheckedChange={(v) => set("gf_reset", v)} data-testid="settings-gf-reset-switch" /></>
                )}
              </div>
            </Panel>
          </div>

          <div id="sec-series" className="scroll-mt-6">
            <Panel title="Серии по раундам" icon={Layers} description="Формат по умолчанию и отдельные значения для ключевых раундов.">
              <div className="flex items-center justify-between rounded-xl bg-[hsl(var(--surface-0))] border border-[hsl(var(--border))] px-4 h-14 mb-4">
                <span className="text-sm font-semibold">По умолчанию для всех матчей</span>
                <Segmented value={f.default_bo} onChange={(v) => set("default_bo", v)} options={[[1, "BO1"], [3, "BO3"], [5, "BO5"]]} testPrefix="settings-default-bo" />
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                {keys.map((k) => {
                  const val = f.bo_cfg[k.key] ?? f.default_bo;
                  const custom = f.bo_cfg[k.key] !== undefined && f.bo_cfg[k.key] !== f.default_bo;
                  return (
                    <div key={k.key} className="flex items-center justify-between gap-3 h-11 border-b border-[hsl(var(--border)/0.6)]">
                      <span className={cn("text-sm truncate", custom ? "text-white font-medium" : "text-[hsl(var(--muted-foreground))]")}>{k.label}</span>
                      <div className="flex gap-1">
                        {[1, 3, 5].map((b) => (
                          <button key={b} type="button" onClick={() => set("bo_cfg", { ...f.bo_cfg, [k.key]: b })} data-testid={`settings-bo-${k.key}-${b}`}
                            className={cn("h-7 w-12 rounded-md text-xs font-bold border transition-colors", val === b ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.16)] text-white" : "border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:text-white hover:border-[hsl(var(--border-strong))]")}>BO{b}</button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Panel>
          </div>

          <div id="sec-maps" className="scroll-mt-6">
            <Panel title={`Пул карт · ${f.map_pool.length}`} icon={MapIcon} description="Классический пул Premier — 7 карт. Для вето BO3 / BO5 нужно минимум 5."
              right={<span className={cn("text-xs font-semibold inline-flex items-center gap-1.5 rounded-md px-2 h-6 border", poolOk ? "text-emerald-300 border-emerald-400/30 bg-emerald-400/10" : "text-amber-200 border-amber-400/40 bg-amber-400/10")} data-testid="settings-map-pool-status">{poolOk ? <Check className="h-3.5 w-3.5" /> : null}{f.map_pool.length === 7 ? "Классический пул · 7 карт" : poolOk ? `Пул подходит · ${f.map_pool.length} карт` : `Выберите ещё ${5 - f.map_pool.length}`}</span>}>
              <div className="grid grid-cols-4 gap-3">
                {[...new Set([...ALL_MAPS, ...f.map_pool])].map((m) => {
                  const meta = mapMeta(m);
                  const on = f.map_pool.includes(m);
                  return (
                    <button key={m} type="button" onClick={() => toggleMap(m)} data-testid={`settings-map-${m}`}
                      className={cn("group relative aspect-[16/9] rounded-xl overflow-hidden border text-left transition-[border-color,box-shadow] duration-150",
                        on ? "border-[hsl(var(--primary))] shadow-[0_0_0_2px_hsl(var(--primary)/0.35)]" : "border-[hsl(var(--border))] hover:border-[hsl(var(--border-strong))]")}
                      style={{ background: `radial-gradient(120% 90% at 80% 10%, ${meta.c1} 0%, ${meta.c2} 70%)` }}>
                      {meta.img && <img src={meta.img} alt="" loading="lazy" className={cn("absolute inset-0 h-full w-full object-cover transition-[filter,transform] duration-300", on ? "" : "grayscale brightness-50 group-hover:brightness-75")} />}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                      <div className="absolute left-3 bottom-2.5 right-3 flex items-end justify-between">
                        <div><div className="font-display font-extrabold text-base text-white drop-shadow">{meta.name}</div><div className="text-[10px] font-mono text-white/60">{m}</div></div>
                        {meta.icon && <img src={meta.icon} alt="" className={cn("h-7 w-7", !on && "opacity-50 grayscale")} />}
                      </div>
                      <span className={cn("absolute top-2 right-2 h-6 w-6 rounded-full flex items-center justify-center border", on ? "bg-[hsl(var(--primary))] border-transparent" : "bg-black/50 border-white/30")}>{on && <Check className="h-4 w-4 text-black" strokeWidth={3} />}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2 mt-4">
                <Input value={custom} onChange={(e) => setCustom(e.target.value.trim())} placeholder="Своя карта: de_cbble или Workshop ID" className="h-10 font-mono" data-testid="settings-custom-map-input" />
                <Button variant="secondary" className="h-10" disabled={!custom} onClick={() => { if (!f.map_pool.includes(custom)) set("map_pool", [...f.map_pool, custom]); setCustom(""); }} data-testid="settings-custom-map-add"><Plus className="h-4 w-4" /> Добавить</Button>
              </div>
            </Panel>
          </div>

          <div id="sec-server" className="scroll-mt-6">
            <Panel title="Сервер и вето" icon={Server} description="Значения по умолчанию для новых матчей — в матче их можно переопределить.">
              <div className="grid grid-cols-2 gap-5">
                <Field label="Сервер по умолчанию">
                  <select value={f.default_server_id || ""} onChange={(e) => set("default_server_id", e.target.value)} className="select-native h-10" data-testid="settings-default-server-select">
                    <option value="">— не выбран —</option>
                    {(servers || []).map((s) => <option key={s.id} value={s.id}>{s.name} ({s.host}:{s.port})</option>)}
                  </select>
                </Field>
                <Field label="Пресет при запуске без MatchZy">
                  <select value={f.default_preset_id || ""} onChange={(e) => set("default_preset_id", e.target.value)} className="select-native h-10" data-testid="settings-default-preset-select">
                    <option value="">— без пресета —</option>
                    {(presets || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </Field>
                <Field label="Таймер хода вето" hint="От 10 до 300 секунд. По истечении звучит сигнал, автопика нет.">
                  <div className="flex items-center gap-2">
                    <Input type="number" min={10} max={300} value={f.veto_timer} onChange={(e) => set("veto_timer", e.target.value)} className="h-10 font-mono w-32" data-testid="settings-veto-timer-input" />
                    <div className="flex gap-1">{[30, 60, 90].map((s) => <button key={s} type="button" onClick={() => set("veto_timer", s)} className={cn("h-8 px-2.5 rounded-md text-xs border inline-flex items-center gap-1", +f.veto_timer === s ? "border-[hsl(var(--primary))] text-white bg-[hsl(var(--primary)/0.12)]" : "border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:text-white")} data-testid={`settings-veto-timer-preset-${s}`}><Timer className="h-3 w-3" />{s}с</button>)}</div>
                  </div>
                </Field>
                <Field label="Сторона на десайдере">
                  <select value={f.decider_side} onChange={(e) => set("decider_side", e.target.value)} className="select-native h-10" data-testid="settings-decider-side-select">
                    <option value="knife">Ножевой раунд</option>
                    <option value="team_b_side">Выбирает команда B</option>
                    <option value="team_a_side">Выбирает команда A</option>
                  </select>
                </Field>
              </div>
            </Panel>
          </div>

          <div id="sec-danger" className="scroll-mt-6">
            <Panel title="Данные и сброс" icon={ShieldAlert} tone="text-red-200">
              <div className="divide-y divide-[hsl(var(--border))]">
                <Row title="Экспорт в JSON" text="Резервная копия турнира без паролей серверов — можно импортировать на другом ПК.">
                  <Button variant="secondary" onClick={exportJson} data-testid="settings-export-button"><Download className="h-4 w-4" /> Экспорт</Button>
                </Row>
                {!draft && (
                  <Row title="Сбросить сетку" text="Все результаты и вето удаляются, турнир вернётся к посеву. Можно отменить в Журнале.">
                    <HoldButton onConfirm={async () => { const r = await call("post", `/tournaments/${tid}/reset-bracket`, {}, { success: "Сетка сброшена (можно отменить в Журнале)" }).catch(() => null); if (r) { reload(); setBase(null); } }} testId="settings-reset-bracket-hold-button"><RotateCcw className="h-4 w-4" /> Удерживайте для сброса</HoldButton>
                  </Row>
                )}
                <Row title="Перенести в архив" text="Турнир пропадёт из списка, его можно восстановить на странице «Турниры».">
                  <HoldButton tone="warn" onConfirm={async () => { const r = await call("post", `/tournaments/${tid}/archive`, {}, { success: "Турнир перенесён в архив" }).catch(() => null); if (r) { localStorage.removeItem(LAST_T_KEY); nav("/"); } }} testId="settings-archive-hold-button"><Archive className="h-4 w-4" /> Удерживайте — в архив</HoldButton>
                </Row>
              </div>
            </Panel>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {dirty && (
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={{ duration: 0.2 }}
            className="fixed bottom-5 left-[calc(264px+2rem)] right-8 z-40 rounded-2xl border border-[hsl(var(--primary)/0.45)] bg-[hsl(var(--surface-1))] shadow-[0_20px_60px_rgba(0,0,0,0.6)] px-5 h-16 flex items-center justify-between" data-testid="settings-save-bar">
            <div className="flex items-center gap-3"><span className="h-2 w-2 rounded-full bg-[hsl(var(--primary))] live-dot" /><span className="text-sm font-medium">Есть несохранённые изменения</span></div>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setF(base)} data-testid="settings-discard-button">Отменить</Button>
              <Button onClick={save} disabled={saving || !f.name?.trim()} data-testid="settings-save-button" className="min-w-[160px]"><Save className="h-4 w-4" /> Сохранить</Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Row({ title, text, children }) {
  return (
    <div className="flex items-center justify-between gap-6 py-4 first:pt-0 last:pb-0">
      <div><div className="text-sm font-semibold">{title}</div><div className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5 max-w-xl">{text}</div></div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
