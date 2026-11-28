import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Shuffle, Play, ZoomIn, ZoomOut, Maximize, Undo2, ArrowLeftRight, GripVertical, ListOrdered, ExternalLink, Trophy, Flag, RotateCcw, Lock, Unlock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import BracketView, { DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent, DropdownMenuLabel } from "@/components/BracketView";
import ResultDialog from "@/components/ResultDialog";
import { PageHeader, TeamLogo, Empty } from "@/components/common";
import { useCascade } from "@/components/Cascade";
import { useApi } from "@/lib/live";
import { call } from "@/lib/api";
import { cn } from "@/lib/utils";

export default function BracketPage() {
  const { tid } = useParams();
  const nav = useNavigate();
  const run = useCascade();
  const f = (m) => m.tournament_id === tid;
  const { data: t, reload: reloadT } = useApi(`/tournaments/${tid}`, { types: ["bracket"], filter: f });
  const { data: matches, reload } = useApi(`/tournaments/${tid}/matches`, { types: ["bracket", "match", "teams"], filter: f });
  const { data: teams } = useApi(`/tournaments/${tid}/teams`, { types: ["teams", "bracket"], filter: f });
  const { data: servers } = useApi("/servers", { poll: 30000 });
  const [zoom, setZoom] = useState(1);
  const [edit, setEdit] = useState(false);
  const [pick, setPick] = useState(null);
  const [resultFor, setResultFor] = useState(null);
  const [seedOpen, setSeedOpen] = useState(false);

  const undo = async () => {
    const r = await call("post", `/tournaments/${tid}/undo`, {}).catch(() => null);
    if (r) { toast.success(r.undone, { description: "Отменено" }); reload(); reloadT(); }
  };
  useEffect(() => {
    const h = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !/input|textarea|select/i.test(document.activeElement?.tagName)) { e.preventDefault(); undo(); }
      if (e.key === "Escape") setPick(null);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  if (!t) return <div className="p-8 text-[hsl(var(--muted-foreground))]">Загрузка…</div>;
  if (t.status === "draft") return <Seeding t={t} teams={teams || []} onStarted={() => { reload(); reloadT(); }} />;

  const onSlotClick = async (m, slot) => {
    if (!pick) { setPick({ match_id: m.id, slot, code: m.code }); return; }
    if (pick.match_id === m.id && pick.slot === slot) { setPick(null); return; }
    const a = pick;
    setPick(null);
    await run("/matches/swap", { a: { match_id: a.match_id, slot: a.slot }, b: { match_id: m.id, slot } }, { success: "Команды поменяны местами", onDone: reload });
  };

  const activeTeams = (teams || []).filter((x) => x.status === "active");
  const menu = (m) => {
    const playable = m.teams?.[0] && m.teams?.[1] && !m.teams[0].bye && !m.teams[1].bye;
    return (
      <>
        <DropdownMenuLabel className="text-xs text-[hsl(var(--muted-foreground))]">{m.code} · {m.label || `BO${m.best_of}`}</DropdownMenuLabel>
        <DropdownMenuItem onClick={() => nav(`/m/${m.id}`)} data-testid="bracket-menu-open"><ExternalLink className="h-4 w-4 mr-2" /> Открыть матч</DropdownMenuItem>
        {playable && <DropdownMenuItem onClick={() => setResultFor(m)} data-testid="bracket-menu-result"><Trophy className="h-4 w-4 mr-2" /> {m.result ? "Изменить счёт" : "Ввести результат"}</DropdownMenuItem>}
        {(m.result || m.veto || ["live", "paused", "awaiting_confirmation", "ready_to_launch"].includes(m.status)) && (
          <DropdownMenuItem onClick={() => run(`/matches/${m.id}/reset`, {}, { success: `Матч ${m.code} сброшен — можно переиграть`, onDone: reload })} data-testid="bracket-menu-reset"><RotateCcw className="h-4 w-4 mr-2" /> Переиграть (сбросить)</DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        {[0, 1].map((i) => (
          <DropdownMenuSub key={i}>
            <DropdownMenuSubTrigger data-testid={`bracket-menu-slot-${i}`} className="max-w-[260px]" title={m.teams?.[i]?.name}><Flag className="h-4 w-4 mr-2 shrink-0" /> <span className="truncate">Слот {i + 1}: {m.teams?.[i]?.name || (m.teams?.[i]?.bye ? "BYE" : "TBD")}</span></DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-64 max-h-80 overflow-auto">
              {m.slots[i].locked && <DropdownMenuItem onClick={() => run(`/matches/${m.id}/slot`, { slot: i, team_id: null }, { success: "Слот возвращён к автоматике", onDone: reload })} data-testid={`bracket-menu-unlock-${i}`}><Unlock className="h-4 w-4 mr-2" /> Вернуть к автоматике</DropdownMenuItem>}
              <DropdownMenuLabel className="text-[11px] text-[hsl(var(--muted-foreground))]">Зафиксировать команду:</DropdownMenuLabel>
              {activeTeams.map((x) => (
                <DropdownMenuItem key={x.id} onClick={() => run(`/matches/${m.id}/slot`, { slot: i, team_id: x.id }, { success: `${x.name} зафиксирована в ${m.code}`, onDone: reload })}>
                  <Lock className="h-3.5 w-3.5 mr-2 shrink-0 opacity-50" /> <span className="truncate" title={x.name}>{x.name}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        ))}
      </>
    );
  };

  return (
    <div className="px-8 py-8 flex flex-col h-full">
      <PageHeader title="Сетка" crumbs={[{ label: t.name, to: `/t/${tid}` }]} subtitle={`${t.format === "double" ? "Double Elimination" : "Single Elimination"} · клик по матчу — открыть, «…» — редактирование, Ctrl + колесо — масштаб`}>
        <div className="flex items-center gap-1 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--surface-1))] p-1">
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(2)))} data-testid="bracket-zoom-out"><ZoomOut className="h-4 w-4" /></Button>
          <span className="font-mono text-xs w-10 text-center">{Math.round(zoom * 100)}%</span>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(2)))} data-testid="bracket-zoom-in"><ZoomIn className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setZoom(1)} data-testid="bracket-zoom-reset"><Maximize className="h-4 w-4" /></Button>
        </div>
        <Button variant="secondary" onClick={() => setSeedOpen(true)} data-testid="bracket-seeding-button"><ListOrdered className="h-4 w-4 mr-1.5" /> Посев</Button>
        <Button variant={edit ? "default" : "secondary"} onClick={() => { setEdit(!edit); setPick(null); }} data-testid="bracket-swap-mode-button"><ArrowLeftRight className="h-4 w-4 mr-1.5" /> {edit ? "Обмен: вкл" : "Обмен команд"}</Button>
        <Button variant="secondary" onClick={undo} data-testid="bracket-undo-button"><Undo2 className="h-4 w-4 mr-1.5" /> Отменить <span className="kbd ml-2">Ctrl Z</span></Button>
      </PageHeader>
      {edit && (
        <div className="mb-4 rounded-lg border border-[hsl(var(--ct)/0.4)] bg-[hsl(var(--ct)/0.08)] px-4 py-2.5 text-sm flex items-center gap-3" data-testid="bracket-swap-hint">
          <ArrowLeftRight className="h-4 w-4 ct-text" />
          {pick ? <>Выбран слот <b className="font-mono">{pick.code}/{pick.slot + 1}</b> — кликните вторую команду для обмена (Esc — отмена)</> : "Кликните команду, затем вторую — они поменяются местами. В первом раунде меняется посев, дальше — ручная фиксация слотов (замок)."}
        </div>
      )}
      <div className="flex-1 overflow-auto rounded-2xl border border-[hsl(var(--border))] p-8 grid-bg" data-testid="bracket-canvas" onWheel={(e) => { if (e.ctrlKey) { e.preventDefault(); setZoom((z) => Math.min(1.6, Math.max(0.4, +(z - Math.sign(e.deltaY) * 0.05).toFixed(2)))); } }}>
        {matches?.length ? (
          <BracketView matches={matches} servers={servers || []} zoom={zoom} editable={edit} swapPick={pick} onSlotClick={onSlotClick} onOpen={(m) => nav(`/m/${m.id}`)} menu={menu} />
        ) : <Empty title="Сетка пуста" />}
      </div>
      <ResultDialog match={resultFor} open={!!resultFor} onOpenChange={(o) => !o && setResultFor(null)} onDone={reload} />
      <SeedDialog open={seedOpen} onOpenChange={setSeedOpen} t={t} teams={teams || []} onDone={() => { reload(); reloadT(); }} />
    </div>
  );
}

function SeedList({ order, setOrder, teamsById }) {
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  return (
    <div className="space-y-1.5" data-testid="seed-list">
      {order.map((id, i) => (
        <div
          key={id}
          draggable
          onDragStart={() => setDrag(i)}
          onDragOver={(e) => { e.preventDefault(); setOver(i); }}
          onDragEnd={() => { setDrag(null); setOver(null); }}
          onDrop={() => {
            if (drag === null || drag === i) return;
            const n = [...order];
            const [x] = n.splice(drag, 1);
            n.splice(i, 0, x);
            setOrder(n);
            setDrag(null); setOver(null);
          }}
          data-testid="seed-row"
          className={cn("flex items-center gap-3 rounded-xl border bg-[hsl(var(--surface-1))] px-3 h-12 cursor-grab active:cursor-grabbing transition-colors",
            over === i && drag !== i ? "border-[hsl(var(--ct))]" : "border-[hsl(var(--border))]", drag === i && "opacity-40")}
        >
          <GripVertical className="h-4 w-4 shrink-0 text-[hsl(var(--muted-foreground))]" />
          <span className="font-mono text-xs font-semibold w-9 h-6 shrink-0 rounded-md bg-[hsl(var(--surface-3))] flex items-center justify-center">#{i + 1}</span>
          <TeamLogo team={teamsById[id]} size={30} />
          <span className="font-semibold flex-1 min-w-0 truncate" title={teamsById[id]?.name}>{teamsById[id]?.name}</span>
          <div className="flex gap-1 shrink-0">
            <Button size="icon" variant="ghost" className="h-7 w-7" disabled={i === 0} onClick={() => { const n = [...order]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setOrder(n); }} data-testid={`seed-up-${i}`}>↑</Button>
            <Button size="icon" variant="ghost" className="h-7 w-7" disabled={i === order.length - 1} onClick={() => { const n = [...order]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; setOrder(n); }} data-testid={`seed-down-${i}`}>↓</Button>
          </div>
        </div>
      ))}
    </div>
  );
}

const shuffle = (a) => { const n = [...a]; for (let i = n.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [n[i], n[j]] = [n[j], n[i]]; } return n; };

function Seeding({ t, teams, onStarted }) {
  const nav = useNavigate();
  const active = teams.filter((x) => x.status === "active").sort((a, b) => (a.seed || 0) - (b.seed || 0));
  const [order, setOrder] = useState([]);
  const [busy, setBusy] = useState(false);
  const sig = active.map((x) => x.id).join(",");
  useEffect(() => { setOrder(active.map((x) => x.id)); }, [sig]); // eslint-disable-line
  const byId = Object.fromEntries(teams.map((x) => [x.id, x]));
  const n = order.length;
  const size = n < 2 ? 0 : 2 ** Math.ceil(Math.log2(n));
  const minTeams = t.format === "double" ? 4 : 2;
  const start = async () => {
    setBusy(true);
    try {
      await call("put", `/tournaments/${t.id}/seeds`, { order });
      await call("post", `/tournaments/${t.id}/start`, {}, { success: "Сетка сгенерирована — турнир запущен!" });
      onStarted();
    } catch (_) {} finally { setBusy(false); }
  };
  return (
    <div className="px-8 py-8 max-w-[1200px]">
      <PageHeader title="Посев и старт" crumbs={[{ label: t.name, to: `/t/${t.id}` }]} subtitle="Перетаскивайте команды, чтобы задать посев. Сильнейшие посевы встретятся как можно позже (1–16, 8–9…), bye получат верхние посевы.">
        <Button variant="secondary" onClick={() => setOrder(shuffle(order))} disabled={n < 2} data-testid="seeding-random-button"><Shuffle className="h-4 w-4 mr-1.5" /> Случайный посев</Button>
        <Button onClick={start} disabled={n < minTeams || busy} data-testid="seeding-start-button" className="brand-gradient text-black font-semibold hover:brightness-110"><Play className="h-4 w-4 mr-1.5" /> Запустить сетку</Button>
      </PageHeader>
      {n < minTeams ? (
        <Empty title={`Нужно минимум ${minTeams} активные команды`} text={t.format === "double" ? "Double Elimination требует от 4 команд" : "Добавьте команды, чтобы сформировать сетку"}><Button onClick={() => nav(`/t/${t.id}/teams`)}>К командам</Button></Empty>
      ) : (
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-7"><SeedList order={order} setOrder={setOrder} teamsById={byId} /></div>
          <div className="col-span-5">
            <div className="panel p-5 sticky top-4">
              <div className="t-section mb-3">Структура сетки</div>
              <div className="space-y-2 text-sm">
                <Row k="Формат" v={t.format === "double" ? "Double Elimination" : "Single Elimination"} />
                <Row k="Команд" v={n} />
                <Row k="Размер сетки" v={size} />
                <Row k="Bye в первом раунде" v={size - n} />
                <Row k="Серии по умолчанию" v={`BO${t.default_bo}`} />
                {t.format === "single" && <Row k="Матч за 3-е место" v={t.third_place ? "да" : "нет"} />}
                {t.format === "double" && <Row k="Перезапуск гранд-финала" v={t.gf_reset ? "да" : "нет"} />}
              </div>
              <div className="text-xs text-[hsl(var(--muted-foreground))] mt-4">BO по раундам, пул карт и сервер по умолчанию — в «Настройках турнира». После старта посев и слоты можно менять с предпросмотром последствий.</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const Row = ({ k, v }) => <div className="flex justify-between"><span className="text-[hsl(var(--muted-foreground))]">{k}</span><span className="font-mono">{v}</span></div>;

function SeedDialog({ open, onOpenChange, t, teams, onDone }) {
  const run = useCascade();
  const [order, setOrder] = useState([]);
  useEffect(() => {
    if (open) setOrder(Object.entries(t.seeds || {}).sort((a, b) => +a[0] - +b[0]).map(([, v]) => v).filter(Boolean));
  }, [open, t]);
  const byId = Object.fromEntries(teams.map((x) => [x.id, x]));
  const save = async () => {
    const r = await run(`/tournaments/${t.id}/seeds`, { order }, { success: "Посев обновлён", onDone });
    if (r) onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl bg-[hsl(var(--surface-1))] max-h-[88vh] overflow-y-auto" data-testid="seed-dialog">
        <DialogHeader><DialogTitle className="t-h2">Изменить посев</DialogTitle><DialogDescription>Если изменение затронет сыгранные матчи — покажем предпросмотр перед применением.</DialogDescription></DialogHeader>
        <SeedList order={order} setOrder={setOrder} teamsById={byId} />
        <DialogFooter><Button variant="ghost" onClick={() => onOpenChange(false)}>Отмена</Button><Button onClick={save} data-testid="seed-dialog-save-button">Применить</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
