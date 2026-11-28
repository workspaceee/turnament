import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Plus, Upload, Pencil, Trash2, UserMinus, Users, Crown, ImagePlus, X, Search, Shuffle, UserPlus } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { PageHeader, TeamLogo, PlayerAvatar, Empty, EmblemPicker, AvatarPicker, Field } from "@/components/common";
import HoldButton from "@/components/HoldButton";
import { useApi } from "@/lib/live";
import { call } from "@/lib/api";
import { ROLES } from "@/lib/cs2";
import { randomEmblem, randomAvatar } from "@/lib/emblems";
import { cn } from "@/lib/utils";

const ROLE_ORDER = { captain: 0, player: 1, sub: 2, coach: 3 };

export default function Teams() {
  const { tid } = useParams();
  const { data: t } = useApi(`/tournaments/${tid}`, { types: ["bracket"], filter: (m) => m.tournament_id === tid });
  const { data: teams, reload, loading } = useApi(`/tournaments/${tid}/teams`, { types: ["teams", "bracket"], filter: (m) => m.tournament_id === tid });
  const [edit, setEdit] = useState(null);
  const [imp, setImp] = useState(false);
  const [q, setQ] = useState("");
  const list = (teams || []).filter((x) => !q || x.name.toLowerCase().includes(q.toLowerCase()) || x.players?.some((p) => p.nickname.toLowerCase().includes(q.toLowerCase()) || p.steam_id.includes(q)));
  const running = t && t.status !== "draft";
  const ppt = t?.players_per_team || 5;
  const newTeam = () => setEdit({ name: "", tag: "", logo: randomEmblem(), players: [], status: "active" });
  const totalPlayers = (teams || []).reduce((s, x) => s + (x.players?.length || 0), 0);

  return (
    <div className="px-8 py-8 max-w-[1680px]">
      <PageHeader title="Команды" crumbs={t ? [{ label: t.name, to: `/t/${tid}` }] : undefined} subtitle={`${teams?.length || 0} команд · ${totalPlayers} игроков · нужно ${ppt} основных игроков в составе`}>
        <div className="relative">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-foreground))]" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск: команда, ник, SteamID…" className="w-72 h-9 pl-9" data-testid="teams-search-input" />
        </div>
        <Button variant="secondary" onClick={() => setImp(true)} data-testid="teams-import-open-button"><Upload className="h-4 w-4" /> Импорт</Button>
        <Button onClick={newTeam} data-testid="teams-add-button"><Plus className="h-4 w-4" /> Команда</Button>
      </PageHeader>
      {!loading && !teams?.length && (
        <Empty icon={Users} title="Добавьте команды" text="По одной с эмблемой и составом — или сразу списком: «Команда;Ник;SteamID64;роль» по строке на игрока.">
          <Button variant="secondary" onClick={() => setImp(true)}>Импорт списком</Button>
          <Button onClick={newTeam}>Добавить команду</Button>
        </Empty>
      )}
      {teams?.length > 0 && !list.length && <Empty compact icon={Search} title="Ничего не найдено" text="Измените запрос поиска" />}
      {list.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-4" data-testid="teams-table">
          {list.map((x, idx) => {
            const main = x.players?.filter((p) => p.role !== "coach" && p.role !== "sub").length || 0;
            const players = [...(x.players || [])].sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
            const short = main < ppt;
            const out = x.status === "withdrawn";
            return (
              <motion.div key={x.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(idx * 0.02, 0.3) }}
                className={cn("panel group flex flex-col overflow-hidden", out && "opacity-60")} data-testid="teams-table-row">
                <div className="p-4 flex items-center gap-3.5 border-b border-[hsl(var(--border))]">
                  <button onClick={() => setEdit(x)} className="shrink-0 transition-transform duration-200 hover:scale-105" title="Изменить эмблему"><TeamLogo team={x} size={52} /></button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-semibold rounded bg-[hsl(var(--surface-3))] px-1.5 py-0.5 text-[hsl(var(--muted-foreground))]">#{x.seed}</span>
                      {x.tag && <span className="text-[11px] font-mono text-[hsl(var(--muted-foreground))]">{x.tag}</span>}
                    </div>
                    <div className={cn("t-card line-clamp-2 break-words mt-0.5 !leading-tight", out && "line-through")} title={x.name}>{x.name}</div>
                  </div>
                  <span className={cn("shrink-0 self-start mt-1 text-[10px] font-bold uppercase tracking-wider rounded-md px-1.5 h-5 inline-flex items-center border", out ? "text-red-300 border-red-400/40 bg-red-400/10" : "text-emerald-300 border-emerald-400/30 bg-emerald-400/10")}>{out ? "Снята" : "Активна"}</span>
                </div>
                <div className="px-4 py-3 flex-1 space-y-1">
                  {!players.length && <button onClick={() => setEdit(x)} className="w-full h-20 rounded-lg border border-dashed border-[hsl(var(--border-strong))] text-sm text-[hsl(var(--muted-foreground))] hover:text-white hover:border-[hsl(var(--primary)/0.5)] inline-flex items-center justify-center gap-2"><UserPlus className="h-4 w-4" /> Добавить игроков</button>}
                  {players.map((p) => (
                    <div key={p.id} className="flex items-center gap-2.5 h-8">
                      <PlayerAvatar player={p} size={24} />
                      <span className="text-sm font-medium truncate min-w-0" title={p.nickname}>{p.nickname}</span>
                      {p.role === "captain" && <Crown className="h-3.5 w-3.5 text-amber-300 shrink-0" />}
                      {(p.role === "sub" || p.role === "coach") && <span className="shrink-0 text-[10px] uppercase tracking-wider text-[hsl(var(--muted-foreground))]">{ROLES[p.role]}</span>}
                      <span className={cn("ml-auto pl-2 shrink-0 whitespace-nowrap t-meta", !p.steam_id && "text-amber-300/80")}>{p.steam_id ? `…${p.steam_id.slice(-6)}` : "нет SteamID"}</span>
                    </div>
                  ))}
                </div>
                <div className="px-4 h-12 flex items-center justify-between border-t border-[hsl(var(--border))] bg-[hsl(var(--surface-0)/0.6)]">
                  <span className={cn("text-xs font-medium truncate min-w-0", short ? "text-amber-300" : "text-[hsl(var(--muted-foreground))]")}><span className="font-mono">{main}/{ppt}</span> основных{short && " · неполный состав"}</span>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setEdit(x)} data-testid="teams-row-edit-button"><Pencil className="h-3.5 w-3.5" /> Изменить</Button>
                    {running && !out && (
                      <HoldButton className="h-8 px-2" tone="warn" title="Снять с турнира: тех. поражение в текущем матче (удерживайте)" onConfirm={async () => { const r = await call("post", `/teams/${x.id}/withdraw`, {}).catch(() => null); if (r) reload(); }} testId="teams-row-withdraw-button"><UserMinus className="h-4 w-4" /></HoldButton>
                    )}
                    {!running && <HoldButton className="h-8 px-2" title="Удалить (удерживайте)" onConfirm={async () => { await call("delete", `/teams/${x.id}`, null, { success: "Команда удалена" }).catch(() => null); reload(); }} testId="teams-row-delete-button"><Trash2 className="h-4 w-4" /></HoldButton>}
                  </div>
                </div>
              </motion.div>
            );
          })}
          <button onClick={newTeam} className="rounded-[14px] border-2 border-dashed border-[hsl(var(--border-strong))] min-h-[220px] flex flex-col items-center justify-center gap-2 text-[hsl(var(--muted-foreground))] hover:text-white hover:border-[hsl(var(--primary)/0.55)] hover:bg-[hsl(var(--surface-1))] transition-colors" data-testid="teams-add-card-button">
            <span className="h-11 w-11 rounded-full bg-[hsl(var(--surface-2))] flex items-center justify-center"><Plus className="h-5 w-5" /></span>
            <span className="text-sm font-semibold">Новая команда</span>
          </button>
        </div>
      )}
      <TeamDialog tid={tid} team={edit} onClose={() => setEdit(null)} onSaved={reload} />
      <ImportDialog tid={tid} open={imp} onOpenChange={setImp} onDone={reload} />
    </div>
  );
}

function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const ctx = c.getContext("2d");
      const s = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 128, 128);
      resolve(c.toDataURL("image/png"));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function TeamDialog({ tid, team, onClose, onSaved }) {
  const [f, setF] = useState(null);
  const fileRef = useRef(null);
  const isOpen = !!team;
  useEffect(() => {
    if (team) setF({ ...team, players: (team.players || []).map((p) => ({ ...p })) });
  }, [team]);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setP = (i, k, v) => setF((x) => ({ ...x, players: x.players.map((p, j) => (j === i ? { ...p, [k]: v } : p)) }));
  const save = async (e) => {
    e.preventDefault();
    const body = { name: f.name, tag: f.tag || "", logo: f.logo, status: f.status || "active", players: f.players.filter((p) => p.nickname.trim()).map((p) => ({ nickname: p.nickname.trim(), steam_id: (p.steam_id || "").trim(), role: p.role || "player", avatar: p.avatar || null })) };
    const r = await (team.id ? call("put", `/teams/${team.id}`, body, { success: "Команда сохранена" }) : call("post", `/tournaments/${tid}/teams`, body, { success: "Команда добавлена" })).catch(() => null);
    if (r) { onSaved(); onClose(); setF(null); }
  };
  const ok = f && f.name?.trim();
  const steamBad = (s) => s && !/^\d{17}$/.test(s);
  const close = () => { onClose(); setF(null); };
  return (
    <Dialog open={isOpen} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent className="max-w-4xl bg-[hsl(var(--surface-1))] max-h-[92vh] overflow-y-auto p-0 gap-0" data-testid="team-dialog">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-[hsl(var(--border))]">
          <DialogTitle className="t-h2">{team?.id ? "Редактирование команды" : "Новая команда"}</DialogTitle>
          <DialogDescription>Выберите эмблему, заполните состав. SteamID64 (17 цифр) нужен для белого списка MatchZy.</DialogDescription>
        </DialogHeader>
        {f && (
          <form onSubmit={save}>
            <div className="px-6 py-5 grid grid-cols-[150px_1fr] gap-6 border-b border-[hsl(var(--border))]">
              <div className="flex flex-col items-center gap-3">
                <div className="h-[132px] w-[132px] rounded-2xl grid-bg border border-[hsl(var(--border))] flex items-center justify-center" data-testid="team-logo-preview"><TeamLogo team={{ ...f, name: f.name || "?" }} size={96} /></div>
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => { const fl = e.target.files?.[0]; if (fl) set("logo", await resizeImage(fl)); e.target.value = ""; }} />
                <button type="button" onClick={() => fileRef.current?.click()} className="text-xs font-medium inline-flex items-center gap-1.5 text-[hsl(var(--muted-foreground))] hover:text-white" data-testid="team-logo-upload-button"><ImagePlus className="h-3.5 w-3.5" /> Своё лого</button>
              </div>
              <div className="space-y-4 min-w-0">
                <div className="grid grid-cols-[1fr_140px] gap-3">
                  <Field label="Название"><Input autoFocus value={f.name} onChange={(e) => set("name", e.target.value)} className="h-10" placeholder="Natus Vincere" data-testid="team-name-input" /></Field>
                  <Field label="Тег (до 6)"><Input value={f.tag} onChange={(e) => set("tag", e.target.value.slice(0, 6))} className="h-10 font-mono uppercase" placeholder="NAVI" data-testid="team-tag-input" /></Field>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-2"><span className="t-label">Эмблема</span><button type="button" onClick={() => set("logo", randomEmblem())} className="text-xs text-[hsl(var(--muted-foreground))] hover:text-white inline-flex items-center gap-1" data-testid="team-emblem-random-button"><Shuffle className="h-3 w-3" /> случайная</button></div>
                  <EmblemPicker value={f.logo} onChange={(v) => set("logo", v)} testPrefix="team-emblem" />
                </div>
              </div>
            </div>
            <div className="px-6 py-5">
              <div className="flex items-center justify-between mb-3">
                <div><div className="t-section">Состав</div><div className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">Клик по аватару — выбрать иконку игрока</div></div>
                <Button type="button" variant="secondary" size="sm" onClick={() => set("players", [...f.players, { nickname: "", steam_id: "", role: f.players.length ? "player" : "captain", avatar: randomAvatar() }])} data-testid="team-add-player-button"><Plus className="h-4 w-4" /> Игрок</Button>
              </div>
              {!f.players.length && <div className="rounded-xl border border-dashed border-[hsl(var(--border-strong))] py-8 text-center text-sm text-[hsl(var(--muted-foreground))]">Игроков пока нет — нажмите «Игрок»</div>}
              {f.players.length > 0 && (
                <div className="rounded-xl border border-[hsl(var(--border))] overflow-hidden">
                  <div className="grid grid-cols-[44px_1fr_210px_140px_36px] gap-2 px-3 h-9 items-center eyebrow !text-[10px] bg-[hsl(var(--surface-0))] border-b border-[hsl(var(--border))]"><span /><span>Ник</span><span>SteamID64</span><span>Роль</span><span /></div>
                  <div className="max-h-[320px] overflow-y-auto divide-y divide-[hsl(var(--border)/0.6)]">
                    {f.players.map((p, i) => (
                      <div key={i} className="grid grid-cols-[44px_1fr_210px_140px_36px] gap-2 px-3 py-2 items-center">
                        <Popover>
                          <PopoverTrigger asChild>
                            <button type="button" className="rounded-full transition-transform hover:scale-110" data-testid={`team-player-avatar-${i}`}><PlayerAvatar player={p.nickname ? p : { ...p, nickname: "?" }} size={34} /></button>
                          </PopoverTrigger>
                          <PopoverContent className="w-[380px] bg-[hsl(var(--surface-1))]" align="start">
                            <div className="t-label mb-2">Аватар игрока</div>
                            <AvatarPicker value={p.avatar} onChange={(v) => setP(i, "avatar", v)} testPrefix={`avatar-picker-${i}`} />
                          </PopoverContent>
                        </Popover>
                        <Input value={p.nickname} onChange={(e) => setP(i, "nickname", e.target.value)} placeholder="Ник" className="h-9" data-testid={`team-player-nick-${i}`} />
                        <Input value={p.steam_id || ""} onChange={(e) => setP(i, "steam_id", e.target.value.replace(/\D/g, ""))} placeholder="7656119…" className={cn("h-9 font-mono text-xs", steamBad(p.steam_id) && "border-red-500/70")} data-testid={`team-player-steam-${i}`} />
                        <select value={p.role || "player"} onChange={(e) => setP(i, "role", e.target.value)} className="select-native" data-testid={`team-player-role-${i}`}>
                          {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                        <Button type="button" size="icon" variant="ghost" onClick={() => set("players", f.players.filter((_, j) => j !== i))} data-testid={`team-player-remove-${i}`}><X className="h-4 w-4" /></Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {f.players.some((p) => steamBad(p.steam_id)) && <div className="text-xs text-red-300 mt-2">SteamID64 должен состоять из 17 цифр.</div>}
            </div>
            <DialogFooter className="px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--surface-0))]">
              <Button type="button" variant="ghost" onClick={close}>Отмена</Button>
              <Button type="submit" disabled={!ok || f.players.some((p) => steamBad(p.steam_id))} data-testid="team-save-button" className="min-w-[140px]">Сохранить</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ImportDialog({ tid, open, onOpenChange, onDone }) {
  const [text, setText] = useState("");
  const [res, setRes] = useState(null);
  const fileRef = useRef(null);
  const submit = async () => {
    const r = await call("post", `/tournaments/${tid}/teams/import`, { text }).catch(() => null);
    if (r) {
      setRes(r);
      onDone();
      if (!r.errors.length) { onOpenChange(false); setText(""); setRes(null); }
    }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setRes(null); }}>
      <DialogContent className="max-w-2xl bg-[hsl(var(--surface-1))]" data-testid="teams-import-dialog">
        <DialogHeader><DialogTitle className="t-h2">Импорт команд</DialogTitle>
          <DialogDescription>По строке на игрока: <code className="text-white">Команда;Ник;SteamID64;роль</code>. Разделитель ; , или TAB (можно вставить из Excel / Google Sheets). Роль: капитан, игрок, запасной, тренер. Только название команды — создаст пустую команду.</DialogDescription>
        </DialogHeader>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={12} className="font-mono text-xs surface-0" placeholder={"NaVi;s1mple;76561198034202275;капитан\nNaVi;b1t;76561198000000002\nFaZe;rain;76561198000000003"} data-testid="teams-import-paste-textarea" />
        <input ref={fileRef} type="file" accept=".csv,.txt,.tsv" hidden onChange={async (e) => { const fl = e.target.files?.[0]; if (fl) setText(await fl.text()); e.target.value = ""; }} data-testid="teams-import-csv-input" />
        {res?.errors?.length > 0 && <div className="rounded-md border border-amber-400/40 bg-amber-400/10 p-3 text-xs text-amber-200 space-y-0.5 max-h-32 overflow-auto"><div className="font-semibold">Импортировано с предупреждениями (создано {res.created}, дополнено {res.updated}):</div>{res.errors.map((er, i) => <div key={i}>{er}</div>)}</div>}
        <DialogFooter className="sm:justify-between">
          <Button variant="ghost" onClick={() => fileRef.current?.click()} data-testid="teams-import-file-button"><Upload className="h-4 w-4" /> Из CSV-файла</Button>
          <Button onClick={submit} disabled={!text.trim()} data-testid="teams-import-submit-button">Импортировать</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
