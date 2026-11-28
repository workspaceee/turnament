import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Server, Pencil, Trash2, Terminal, Pause, Play, Bot, Radio, RefreshCw, Users, Map as MapIcon, Activity, Send, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { PageHeader, Empty } from "@/components/common";
import HoldButton from "@/components/HoldButton";
import { useApi } from "@/lib/live";
import { call } from "@/lib/api";
import { SERVER_STATE, mapMeta } from "@/lib/cs2";
import { cn } from "@/lib/utils";
import { CapChips } from "@/components/ServerCaps";

export default function Servers() {
  const nav = useNavigate();
  const { data: servers, reload, setData } = useApi("/servers", { types: ["servers", "server", "match"], poll: 10000 });
  const [edit, setEdit] = useState(null);
  const [bc, setBc] = useState(false);

  const qa = async (s, action, label) => {
    const r = await call("post", `/servers/${s.id}/action`, { action }).catch(() => null);
    if (r) r.ok ? toast.success(`${label}: ${s.name}`) : toast.error(`${s.name}: ${r.error}`);
  };

  return (
    <div className="px-8 py-8 max-w-[1760px]">
      <PageHeader title="Серверы CS2" subtitle="Статус опрашивается каждые 8 секунд через RCON (status). Сервер должен быть запущен с -usercon.">
        <Button variant="secondary" disabled={!servers?.length} onClick={() => setBc(true)} data-testid="servers-broadcast-open-button"><Radio className="h-4 w-4 mr-1.5" /> Команда на несколько</Button>
        <Button onClick={() => setEdit({ name: "", host: "", port: 27015, password: "", notes: "" })} data-testid="servers-add-button"><Plus className="h-4 w-4 mr-1.5" /> Сервер</Button>
      </PageHeader>
      {servers && !servers.length && (
        <Empty icon={Server} title="Добавьте первый сервер" text="IP, порт и rcon_password. Пароль хранится в базе в зашифрованном виде.">
          <Button onClick={() => setEdit({ name: "", host: "", port: 27015, password: "", notes: "" })}>Добавить сервер</Button>
        </Empty>
      )}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-4">
        {(servers || []).map((s) => {
          const rt = s.runtime || {};
          const st = SERVER_STATE[rt.state] || SERVER_STATE.offline;
          const cm = s.current_match;
          return (
            <div key={s.id} className="panel p-5 flex flex-col" data-testid="server-tile">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 min-w-0"><span className={cn("h-2.5 w-2.5 rounded-full shrink-0", st.dot, rt.state === "online" && "shadow-[0_0_10px_rgb(52,211,153)]")} /><span className="t-card text-[17px] truncate" title={s.name}>{s.name}</span></div>
                  <div className="font-mono text-xs text-[hsl(var(--muted-foreground))] mt-0.5 truncate">{s.host}:{s.port}</div>
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={async () => { await call("post", `/servers/${s.id}/reconnect`, {}).catch(() => null); reload(); }} title="Переподключить" data-testid="server-reconnect-button"><RefreshCw className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEdit({ ...s, password: "" })} data-testid="server-edit-button"><Pencil className="h-4 w-4" /></Button>
                  <HoldButton className="h-8 px-2" onConfirm={async () => { await call("delete", `/servers/${s.id}`, null, { success: "Сервер удалён" }); reload(); }} testId="server-delete-hold-button"><Trash2 className="h-4 w-4" /></HoldButton>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-4">
                <Metric icon={MapIcon} label="Карта" value={rt.map ? mapMeta(rt.map).name : "—"} />
                <Metric icon={Users} label="Игроки" value={rt.state === "online" ? (rt.players ?? 0) : "—"} sub={rt.state === "online" && rt.bots ? `+${rt.bots} бот.` : null} />
                <Metric icon={Activity} label="RCON" value={rt.latency_ms ? `${rt.latency_ms} ms` : st.label} />
              </div>
              <CapChips caps={s.capabilities} className="mt-3" />
              {rt.last_error && rt.state !== "online" && <div className="mt-3 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200 flex gap-2" data-testid="server-error"><AlertTriangle className="h-4 w-4 shrink-0" /> {rt.last_error}</div>}
              {cm && (
                <button onClick={() => nav(`/m/${cm.id}`)} className="mt-3 rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--surface-0))] px-3 py-2 text-xs text-left hover:border-[hsl(var(--ring)/0.4)]" data-testid="server-current-match">
                  Матч <span className="font-mono">{cm.code}</span> · {cm.status === "live" ? <span className="text-red-300">LIVE {cm.live ? `${cm.live.score_a}:${cm.live.score_b}` : ""}</span> : cm.status}
                </button>
              )}
              <div className="grid grid-cols-4 gap-2 mt-4 pt-4 border-t border-[hsl(var(--border))]">
                <Button size="sm" variant="secondary" onClick={() => qa(s, "pause", "Пауза")} data-testid="server-tile-pause"><Pause className="h-3.5 w-3.5" /> Пауза</Button>
                <Button size="sm" variant="secondary" onClick={() => qa(s, "unpause", "Пауза снята")} data-testid="server-tile-unpause"><Play className="h-3.5 w-3.5" /> Снять</Button>
                <Button size="sm" variant="secondary" onClick={() => qa(s, "kick_bots", "Боты кикнуты")} data-testid="server-tile-kickbots"><Bot className="h-3.5 w-3.5" /> Боты</Button>
                <Button size="sm" onClick={() => nav(`/servers/${s.id}`)} data-testid="server-open-console-button"><Terminal className="h-3.5 w-3.5" /> RCON</Button>
              </div>
            </div>
          );
        })}
      </div>
      <ServerDialog server={edit} onClose={() => setEdit(null)} onSaved={reload} />
      <BroadcastDialog open={bc} onOpenChange={setBc} servers={servers || []} />
    </div>
  );
}

const Metric = ({ icon: Icon, label, value, sub }) => (
  <div className="panel-inset px-3 py-2.5 min-w-0">
    <div className="eyebrow !text-[10px] flex items-center gap-1"><Icon className="h-3 w-3" /> {label}</div>
    <div className="mt-1 flex items-baseline gap-1.5 min-w-0"><span className="text-sm font-semibold truncate">{value}</span>{sub && <span className="text-[11px] text-[hsl(var(--muted-foreground))] whitespace-nowrap">{sub}</span>}</div>
  </div>
);

export function ServerDialog({ server, onClose, onSaved }) {
  const [f, setF] = useState(null);
  useEffect(() => {
    if (server) setF({ ...server });
  }, [server]);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const save = async (e) => {
    e.preventDefault();
    const body = { name: f.name, host: f.host, port: +f.port, password: f.password || null, notes: f.notes || "", gotv_port: f.gotv_port ? +f.gotv_port : null };
    const r = await (server.id ? call("put", `/servers/${server.id}`, body, { success: "Сервер обновлён" }) : call("post", "/servers", body, { success: "Сервер добавлен — проверяем RCON…" })).catch(() => null);
    if (r) { onSaved(); onClose(); setF(null); setTimeout(onSaved, 2500); }
  };
  return (
    <Dialog open={!!server} onOpenChange={(o) => { if (!o) { onClose(); setF(null); } }}>
      <DialogContent className="max-w-lg bg-[hsl(var(--surface-1))]" data-testid="server-dialog">
        <DialogHeader><DialogTitle className="t-h2">{server?.id ? "Редактирование сервера" : "Новый сервер"}</DialogTitle><DialogDescription>Сервер CS2 должен быть запущен с флагом <code className="text-white">-usercon</code> и заданным <code className="text-white">rcon_password</code>.</DialogDescription></DialogHeader>
        {f && (
          <form onSubmit={save} className="space-y-3">
            <div><label className="t-label">Название</label><Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Сервер #1" className="mt-1" data-testid="server-name-input" required /></div>
            <div className="grid grid-cols-[1fr_120px] gap-3">
              <div><label className="t-label">IP / хост</label><Input value={f.host} onChange={(e) => set("host", e.target.value)} placeholder="192.168.1.20" className="mt-1 font-mono" data-testid="server-host-input" required /></div>
              <div><label className="t-label">Порт</label><Input type="number" value={f.port} onChange={(e) => set("port", e.target.value)} className="mt-1 font-mono" data-testid="server-port-input" required /></div>
            </div>
            <div><label className="t-label">RCON-пароль {server?.id && "(оставьте пустым, чтобы не менять)"}</label><Input type="password" value={f.password} onChange={(e) => set("password", e.target.value)} className="mt-1 font-mono" data-testid="server-password-input" required={!server?.id} autoComplete="new-password" /></div>
            <div className="grid grid-cols-[120px_1fr] gap-3">
              <div><label className="t-label">GOTV порт</label><Input type="number" value={f.gotv_port || ""} onChange={(e) => set("gotv_port", e.target.value)} className="mt-1 font-mono" data-testid="server-gotv-input" /></div>
              <div><label className="t-label">Заметки</label><Input value={f.notes || ""} onChange={(e) => set("notes", e.target.value)} className="mt-1" data-testid="server-notes-input" /></div>
            </div>
            <DialogFooter><Button type="button" variant="ghost" onClick={() => { onClose(); setF(null); }}>Отмена</Button><Button type="submit" data-testid="server-save-button">Сохранить</Button></DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function BroadcastDialog({ open, onOpenChange, servers }) {
  const [sel, setSel] = useState([]);
  const [cmd, setCmd] = useState("");
  const [res, setRes] = useState(null);
  const send = async (action) => {
    const r = await call("post", "/servers/broadcast", { server_ids: sel, command: action ? null : cmd, action: action || null }).catch(() => null);
    if (r) { setRes(r); toast.success(`Отправлено на ${r.results.length} серв.`, { description: r.command }); }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setRes(null); }}>
      <DialogContent className="max-w-xl bg-[hsl(var(--surface-1))]" data-testid="broadcast-dialog">
        <DialogHeader><DialogTitle className="t-h2">Команда на несколько серверов</DialogTitle><DialogDescription>Например, объявление в чат всем или общая пауза.</DialogDescription></DialogHeader>
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={sel.length === servers.length && servers.length > 0} onCheckedChange={(v) => setSel(v ? servers.map((s) => s.id) : [])} data-testid="broadcast-select-all" /> Все серверы</label>
          {servers.map((s) => (
            <label key={s.id} className="flex items-center gap-2 text-sm pl-4"><Checkbox checked={sel.includes(s.id)} onCheckedChange={(v) => setSel(v ? [...sel, s.id] : sel.filter((x) => x !== s.id))} data-testid={`broadcast-server-${s.id}`} /> {s.name} <span className="font-mono text-xs text-[hsl(var(--muted-foreground))]">{s.host}:{s.port}</span></label>
          ))}
        </div>
        <div className="flex gap-2">
          <Input value={cmd} onChange={(e) => setCmd(e.target.value)} placeholder='say "Перерыв 10 минут"' className="font-mono" data-testid="broadcast-command-input" />
          <Button disabled={!sel.length || !cmd.trim()} onClick={() => send()} data-testid="broadcast-send-button"><Send className="h-4 w-4" /></Button>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" disabled={!sel.length} onClick={() => send("pause")} data-testid="broadcast-pause">Пауза всем</Button>
          <Button size="sm" variant="secondary" disabled={!sel.length} onClick={() => send("unpause")} data-testid="broadcast-unpause">Снять паузу</Button>
          <Button size="sm" variant="secondary" disabled={!sel.length} onClick={() => send("kick_bots")} data-testid="broadcast-kickbots">Кик ботов</Button>
        </div>
        {res && (
          <div className="rounded-md bg-[hsl(var(--surface-0))] border border-[hsl(var(--border))] p-3 font-mono text-xs space-y-1 max-h-48 overflow-auto" data-testid="broadcast-results">
            {res.results.map((r) => <div key={r.server_id} className={r.ok ? "" : "text-red-300"}>{r.ok ? "✓" : "✖"} {r.name}: {r.ok ? (r.response || "ok").slice(0, 120) : r.error}</div>)}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
