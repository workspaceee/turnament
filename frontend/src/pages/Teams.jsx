import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Plus, Upload, Pencil, Trash2, UserMinus, Users, ChevronDown, ChevronRight, Crown, ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { PageHeader, TeamLogo, Empty } from "@/components/common";
import HoldButton from "@/components/HoldButton";
import { useApi } from "@/lib/live";
import { call } from "@/lib/api";
import { ROLES } from "@/lib/cs2";
import { cn } from "@/lib/utils";

export default function Teams() {
  const { tid } = useParams();
  const { data: t } = useApi(`/tournaments/${tid}`, { types: ["bracket"], filter: (m) => m.tournament_id === tid });
  const { data: teams, reload, loading } = useApi(`/tournaments/${tid}/teams`, { types: ["teams", "bracket"], filter: (m) => m.tournament_id === tid });
  const [edit, setEdit] = useState(null);
  const [imp, setImp] = useState(false);
  const [open, setOpen] = useState({});
  const [q, setQ] = useState("");
  const list = (teams || []).filter((x) => !q || x.name.toLowerCase().includes(q.toLowerCase()) || x.players?.some((p) => p.nickname.toLowerCase().includes(q.toLowerCase()) || p.steam_id.includes(q)));
  const running = t && t.status !== "draft";

  return (
    <div className="px-8 py-8 max-w-[1760px]">
      <PageHeader title="Команды" subtitle={`${teams?.length || 0} команд · ${(teams || []).reduce((s, x) => s + (x.players?.length || 0), 0)} игроков`}>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск по команде, нику, SteamID…" className="w-72 h-9" data-testid="teams-search-input" />
        <Button variant="secondary" onClick={() => setImp(true)} data-testid="teams-import-open-button"><Upload className="h-4 w-4 mr-1.5" /> Импорт</Button>
        <Button onClick={() => setEdit({ name: "", tag: "", logo: null, players: [], status: "active" })} data-testid="teams-add-button"><Plus className="h-4 w-4 mr-1.5" /> Команда</Button>
      </PageHeader>
      {!loading && !teams?.length && (
        <Empty icon={Users} title="Добавьте команды" text="По одной или сразу списком: «Команда;Ник;SteamID64;роль» — по строке на игрока.">
          <Button variant="secondary" onClick={() => setImp(true)}>Импорт списком</Button>
          <Button onClick={() => setEdit({ name: "", tag: "", logo: null, players: [], status: "active" })}>Добавить команду</Button>
        </Empty>
      )}
      {list.length > 0 && (
        <div className="panel overflow-hidden" data-testid="teams-table">
          <div className="grid grid-cols-[48px_40px_1fr_100px_120px_1fr_110px_150px] gap-3 px-4 h-10 items-center text-[11px] uppercase tracking-wider text-[hsl(var(--muted-foreground))] border-b border-[hsl(var(--border))] surface-0">
            <span>Посев</span><span /><span>Команда</span><span>Тег</span><span>Игроки</span><span>Капитан</span><span>Статус</span><span className="text-right">Действия</span>
          </div>
          {list.map((x) => {
            const cap = x.players?.find((p) => p.role === "captain");
            const main = x.players?.filter((p) => p.role !== "coach" && p.role !== "sub").length || 0;
            return (
              <div key={x.id} className="border-b border-[hsl(var(--border)/0.6)] last:border-0" data-testid="teams-table-row">
                <div className="grid grid-cols-[48px_40px_1fr_100px_120px_1fr_110px_150px] gap-3 px-4 h-12 items-center hover:bg-[hsl(var(--surface-2)/0.6)] cursor-pointer" onClick={() => setOpen((o) => ({ ...o, [x.id]: !o[x.id] }))}>
                  <span className="font-mono text-sm text-[hsl(var(--muted-foreground))] flex items-center gap-1">{open[x.id] ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}#{x.seed}</span>
                  <TeamLogo team={x} size={30} />
                  <span className={cn("font-medium truncate", x.status === "withdrawn" && "line-through text-[hsl(var(--muted-foreground))]")}>{x.name}</span>
                  <span className="font-mono text-xs text-[hsl(var(--muted-foreground))]">{x.tag}</span>
                  <span className={cn("text-sm font-mono", main < (t?.players_per_team || 5) && "text-amber-300")}>{x.players?.length || 0} <span className="text-[hsl(var(--muted-foreground))]">/ {t?.players_per_team || 5}</span></span>
                  <span className="text-sm truncate">{cap ? cap.nickname : <span className="text-[hsl(var(--muted-foreground))]">—</span>}</span>
                  <span className={cn("text-xs", x.status === "withdrawn" ? "text-red-300" : "text-emerald-300")}>{x.status === "withdrawn" ? "Снята" : "Активна"}</span>
                  <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                    <Button size="icon" variant="ghost" onClick={() => setEdit(x)} data-testid="teams-row-edit-button"><Pencil className="h-4 w-4" /></Button>
                    {running && x.status !== "withdrawn" && (
                      <HoldButton className="h-8 px-2" tone="warn" title="Снять с турнира: тех. поражение в текущем матче (удерживайте)" onConfirm={async () => { const r = await call("post", `/teams/${x.id}/withdraw`, {}).catch(() => null); if (r) { reload(); } }} testId="teams-row-withdraw-button"><UserMinus className="h-4 w-4" /></HoldButton>
                    )}
                    {!running && <HoldButton className="h-8 px-2" title="Удалить (удерживайте)" onConfirm={async () => { await call("delete", `/teams/${x.id}`, null, { success: "Команда удалена" }).catch(() => null); reload(); }} testId="teams-row-delete-button"><Trash2 className="h-4 w-4" /></HoldButton>}
                  </div>
                </div>
                {open[x.id] && (
                  <div className="px-4 pb-4 pl-[100px]">
                    {!x.players?.length ? <div className="text-sm text-[hsl(var(--muted-foreground))]">Игроков нет</div> : (
                      <div className="grid grid-cols-3 gap-2">
                        {x.players.map((p) => (
                          <div key={p.id} className="flex items-center gap-2 rounded-md bg-[hsl(var(--surface-0))] border border-[hsl(var(--border))] px-3 py-2">
                            {p.role === "captain" && <Crown className="h-3.5 w-3.5 text-amber-300" />}
                            <span className="font-medium text-sm">{p.nickname}</span>
                            <span className="font-mono text-[11px] text-[hsl(var(--muted-foreground))] ml-auto">{p.steam_id || "нет SteamID"}</span>
                            <span className="text-[10px] text-[hsl(var(--muted-foreground))]">{ROLES[p.role]}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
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
    const body = { name: f.name, tag: f.tag || "", logo: f.logo, status: f.status || "active", players: f.players.filter((p) => p.nickname.trim()).map((p) => ({ nickname: p.nickname.trim(), steam_id: (p.steam_id || "").trim(), role: p.role || "player" })) };
    const r = await (team.id ? call("put", `/teams/${team.id}`, body, { success: "Команда сохранена" }) : call("post", `/tournaments/${tid}/teams`, body, { success: "Команда добавлена" })).catch(() => null);
    if (r) { onSaved(); onClose(); setF(null); }
  };
  const ok = f && f.name?.trim();
  const steamBad = (s) => s && !/^\d{17}$/.test(s);
  return (
    <Dialog open={isOpen} onOpenChange={(o) => { if (!o) { onClose(); setF(null); } }}>
      <DialogContent className="max-w-2xl bg-[hsl(var(--surface-1))]" data-testid="team-dialog">
        <DialogHeader><DialogTitle className="font-display">{team?.id ? "Редактирование команды" : "Новая команда"}</DialogTitle><DialogDescription>SteamID64 (17 цифр) нужен для белого списка MatchZy.</DialogDescription></DialogHeader>
        {f && (
          <form onSubmit={save} className="space-y-4">
            <div className="flex gap-4 items-start">
              <button type="button" onClick={() => fileRef.current?.click()} className="relative group" data-testid="team-logo-upload-button">
                <TeamLogo team={f.name ? f : { name: "?" }} size={72} />
                <span className="absolute inset-0 rounded-md bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"><ImagePlus className="h-5 w-5" /></span>
              </button>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => { const fl = e.target.files?.[0]; if (fl) set("logo", await resizeImage(fl)); e.target.value = ""; }} />
              <div className="flex-1 grid grid-cols-[1fr_120px] gap-3">
                <div><label className="text-xs text-[hsl(var(--muted-foreground))]">Название</label><Input autoFocus value={f.name} onChange={(e) => set("name", e.target.value)} className="mt-1" data-testid="team-name-input" /></div>
                <div><label className="text-xs text-[hsl(var(--muted-foreground))]">Тег</label><Input value={f.tag} onChange={(e) => set("tag", e.target.value.slice(0, 6))} className="mt-1 font-mono" data-testid="team-tag-input" /></div>
                {f.logo && <Button type="button" variant="ghost" size="sm" className="justify-start w-fit" onClick={() => set("logo", null)}><X className="h-3.5 w-3.5 mr-1" /> Убрать лого</Button>}
              </div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))] mb-2">Состав</div>
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {f.players.map((p, i) => (
                  <div key={i} className="grid grid-cols-[1fr_190px_120px_36px] gap-2">
                    <Input value={p.nickname} onChange={(e) => setP(i, "nickname", e.target.value)} placeholder="Ник" className="h-9" data-testid={`team-player-nick-${i}`} />
                    <Input value={p.steam_id || ""} onChange={(e) => setP(i, "steam_id", e.target.value.replace(/\D/g, ""))} placeholder="SteamID64" className={cn("h-9 font-mono text-xs", steamBad(p.steam_id) && "border-red-500/70")} data-testid={`team-player-steam-${i}`} />
                    <select value={p.role || "player"} onChange={(e) => setP(i, "role", e.target.value)} className="h-9 rounded-md border border-[hsl(var(--input))] bg-[hsl(var(--surface-2))] px-2 text-sm" data-testid={`team-player-role-${i}`}>
                      {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                    <Button type="button" size="icon" variant="ghost" onClick={() => set("players", f.players.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
              </div>
              <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => set("players", [...f.players, { nickname: "", steam_id: "", role: f.players.length ? "player" : "captain" }])} data-testid="team-add-player-button"><Plus className="h-4 w-4 mr-1" /> Игрок</Button>
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => { onClose(); setF(null); }}>Отмена</Button>
              <Button type="submit" disabled={!ok || f.players.some((p) => steamBad(p.steam_id))} data-testid="team-save-button">Сохранить</Button>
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
        <DialogHeader><DialogTitle className="font-display">Импорт команд</DialogTitle>
          <DialogDescription>По строке на игрока: <code className="text-white">Команда;Ник;SteamID64;роль</code>. Разделитель ; , или TAB (можно вставить из Excel / Google Sheets). Роль: капитан, игрок, запасной, тренер. Только название команды — создаст пустую команду.</DialogDescription>
        </DialogHeader>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={12} className="font-mono text-xs" placeholder={"NaVi;s1mple;76561198034202275;капитан\nNaVi;b1t;76561198000000002\nFaZe;rain;76561198000000003"} data-testid="teams-import-paste-textarea" />
        <input ref={fileRef} type="file" accept=".csv,.txt,.tsv" hidden onChange={async (e) => { const fl = e.target.files?.[0]; if (fl) setText(await fl.text()); e.target.value = ""; }} data-testid="teams-import-csv-input" />
        {res?.errors?.length > 0 && <div className="rounded-md border border-amber-400/40 bg-amber-400/10 p-3 text-xs text-amber-200 space-y-0.5 max-h-32 overflow-auto"><div className="font-semibold">Импортировано с предупреждениями (создано {res.created}, дополнено {res.updated}):</div>{res.errors.map((er, i) => <div key={i}>{er}</div>)}</div>}
        <DialogFooter className="sm:justify-between">
          <Button variant="ghost" onClick={() => fileRef.current?.click()} data-testid="teams-import-file-button"><Upload className="h-4 w-4 mr-1.5" /> Из CSV-файла</Button>
          <Button onClick={submit} disabled={!text.trim()} data-testid="teams-import-submit-button">Импортировать</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
