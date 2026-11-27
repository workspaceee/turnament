import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate, useParams, matchPath } from "react-router-dom";
import { Trophy, LayoutDashboard, Users, GitBranch, Swords, Server, SlidersHorizontal, ScrollText, MonitorPlay, Search, Wifi, WifiOff, Crosshair, Activity } from "lucide-react";
import { CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { useApi, useWsStatus } from "@/lib/live";
import { LAST_T_KEY, teamName } from "@/lib/cs2";
import { StatusPill } from "./common";
import { cn } from "@/lib/utils";
import { call } from "@/lib/api";

function useCurrentTid() {
  const loc = useLocation();
  const m = matchPath("/t/:tid/*", loc.pathname) || matchPath("/t/:tid", loc.pathname);
  const [tid, setTid] = useState(localStorage.getItem(LAST_T_KEY));
  useEffect(() => {
    if (m?.params?.tid) {
      localStorage.setItem(LAST_T_KEY, m.params.tid);
      setTid(m.params.tid);
    }
  }, [m?.params?.tid]);
  useEffect(() => {
    const h = (e) => { if (e.detail) { localStorage.setItem(LAST_T_KEY, e.detail); setTid(e.detail); } };
    window.addEventListener("cs2:tournament", h);
    return () => window.removeEventListener("cs2:tournament", h);
  }, []);
  return [tid, setTid];
}

export default function Shell() {
  const [tid] = useCurrentTid();
  const navigate = useNavigate();
  const ws = useWsStatus();
  const { data: t, error: tErr } = useApi(tid ? `/tournaments/${tid}` : null, { types: ["bracket"], poll: 30000 });
  const [palette, setPalette] = useState(false);

  useEffect(() => {
    if (tErr) localStorage.removeItem(LAST_T_KEY);
  }, [tErr]);

  useEffect(() => {
    const h = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((v) => !v);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const tOk = tid && t && !tErr;
  const nav = [
    { to: "/", label: "Турниры", icon: Trophy, end: true, id: "tournaments" },
    ...(tOk
      ? [
          { to: `/t/${tid}`, label: "Дашборд", icon: LayoutDashboard, end: true, id: "dashboard" },
          { to: `/t/${tid}/teams`, label: "Команды", icon: Users, id: "teams" },
          { to: `/t/${tid}/bracket`, label: "Сетка", icon: GitBranch, id: "bracket" },
          { to: `/t/${tid}/matches`, label: "Матчи", icon: Swords, id: "matches" },
          { to: `/t/${tid}/audit`, label: "Журнал", icon: ScrollText, id: "audit" },
        ]
      : []),
  ];
  const nav2 = [
    { to: "/servers", label: "Серверы", icon: Server, id: "servers" },
    { to: "/presets", label: "Пресеты конфигов", icon: SlidersHorizontal, id: "presets" },
    { to: "/overlays", label: "Оверлеи OBS", icon: MonitorPlay, id: "overlays" },
    { to: "/diagnostics", label: "Диагностика", icon: Activity, id: "diagnostics" },
  ];

  const Item = ({ it }) => (
    <NavLink
      to={it.to}
      end={it.end}
      data-testid={`sidebar-nav-${it.id}-link`}
      className={({ isActive }) =>
        cn(
          "relative flex items-center gap-3 rounded-lg px-3 h-10 text-sm transition-colors duration-150",
          isActive ? "bg-[hsl(var(--surface-2))] text-white" : "text-[hsl(var(--muted-foreground))] hover:text-white hover:bg-[hsl(var(--surface-2)/0.6)]"
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-gradient-to-b from-[hsl(var(--ct))] to-[hsl(var(--t))]" />}
          <it.icon className="h-4 w-4" />
          {it.label}
        </>
      )}
    </NavLink>
  );

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="w-[260px] shrink-0 surface-1 border-r border-[hsl(var(--border))] flex flex-col" data-testid="sidebar">
        <div className="h-14 flex items-center gap-2.5 px-5 border-b border-[hsl(var(--border))]">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-[hsl(var(--ct))] to-[hsl(var(--t))] flex items-center justify-center">
            <Crosshair className="h-4.5 w-4.5 text-[hsl(var(--surface-0))]" />
          </div>
          <div className="leading-tight">
            <div className="font-display font-bold tracking-tight">CS2 Control</div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-[hsl(var(--muted-foreground))]">Tournament Admin</div>
          </div>
        </div>
        <div className="p-3 space-y-1 overflow-y-auto flex-1">
          {tOk && (
            <div className="mx-1 mb-3 mt-1 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--surface-0))] p-3" data-testid="sidebar-current-tournament">
              <div className="text-[10px] uppercase tracking-wider text-[hsl(var(--muted-foreground))]">Текущий турнир</div>
              <div className="font-semibold truncate mt-0.5">{t.name}</div>
              <div className="mt-1.5 flex items-center gap-2"><StatusPill status={t.status} /><span className="text-[11px] text-[hsl(var(--muted-foreground))]">{t.format === "double" ? "Double Elim" : "Single Elim"}</span></div>
            </div>
          )}
          {nav.map((it) => <Item key={it.to} it={it} />)}
          <div className="pt-4 pb-1 px-3 text-[10px] uppercase tracking-[0.16em] text-[hsl(var(--muted-foreground))]">Инфраструктура</div>
          {nav2.map((it) => <Item key={it.to} it={it} />)}
        </div>
        <div className="p-3 border-t border-[hsl(var(--border))] text-xs text-[hsl(var(--muted-foreground))] flex items-center justify-between">
          <span className="flex items-center gap-1.5" data-testid="ws-status">
            {ws === "online" ? <Wifi className="h-3.5 w-3.5 text-emerald-400" /> : <WifiOff className="h-3.5 w-3.5 text-red-400" />}
            {ws === "online" ? "Live-связь" : "Переподключение…"}
          </span>
          <span className="kbd">localhost</span>
        </div>
      </aside>
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 shrink-0 flex items-center justify-between px-6 border-b border-[hsl(var(--border))] bg-[hsl(var(--surface-0)/0.85)] backdrop-blur">
          <div className="text-sm text-[hsl(var(--muted-foreground))] truncate">{tOk ? <span>Турнир · <span className="text-white">{t.name}</span></span> : "Панель организатора"}</div>
          <button
            onClick={() => setPalette(true)}
            data-testid="command-palette-open-button"
            className="flex items-center gap-3 h-9 w-[340px] rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--surface-1))] px-3 text-sm text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--ring)/0.4)] transition-colors"
          >
            <Search className="h-4 w-4" /> Команды, матчи, серверы… <span className="ml-auto kbd">Ctrl K</span>
          </button>
        </header>
        <main className="flex-1 overflow-auto" id="main-scroll">
          <Outlet />
        </main>
      </div>
      <Palette open={palette} setOpen={setPalette} tid={tOk ? tid : null} navigate={navigate} />
    </div>
  );
}

function Palette({ open, setOpen, tid, navigate }) {
  const { data: matches } = useApi(open && tid ? `/tournaments/${tid}/matches` : null, { poll: 0 });
  const { data: servers } = useApi(open ? "/servers" : null, { poll: 0 });
  const go = (p) => { setOpen(false); navigate(p); };
  const act = async (sid, action, label) => {
    setOpen(false);
    await call("post", `/servers/${sid}/action`, { action }, { success: label });
  };
  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Введите команду или название…" data-testid="command-palette-input" />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>Ничего не найдено</CommandEmpty>
        <CommandGroup heading="Навигация">
          <CommandItem onSelect={() => go("/")}>Турниры</CommandItem>
          {tid && <CommandItem onSelect={() => go(`/t/${tid}`)}>Дашборд</CommandItem>}
          {tid && <CommandItem onSelect={() => go(`/t/${tid}/bracket`)}>Сетка</CommandItem>}
          {tid && <CommandItem onSelect={() => go(`/t/${tid}/teams`)}>Команды</CommandItem>}
          {tid && <CommandItem onSelect={() => go(`/t/${tid}/matches`)}>Матчи</CommandItem>}
          <CommandItem onSelect={() => go("/servers")}>Серверы</CommandItem>
          <CommandItem onSelect={() => go("/presets")}>Пресеты конфигов</CommandItem>
          <CommandItem onSelect={() => go("/overlays")}>Оверлеи OBS</CommandItem>
          <CommandItem onSelect={() => go("/diagnostics")}>Диагностика</CommandItem>
        </CommandGroup>
        {matches?.length > 0 && (
          <CommandGroup heading="Матчи">
            {matches.filter((m) => !["dead", "bye"].includes(m.status)).map((m) => (
              <CommandItem key={m.id} value={`${m.code} ${teamName(m, 0)} ${teamName(m, 1)}`} onSelect={() => go(`/m/${m.id}`)}>
                <span className="font-mono text-xs w-12 text-[hsl(var(--muted-foreground))]">{m.code}</span>
                {teamName(m, 0)} vs {teamName(m, 1)}
                <span className="ml-auto"><StatusPill status={m.status} /></span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {servers?.length > 0 && (
          <CommandGroup heading="Серверы · RCON">
            {servers.map((s) => (
              <div key={s.id}>
                <CommandItem value={`console ${s.name}`} onSelect={() => go(`/servers/${s.id}`)}>Консоль: {s.name}</CommandItem>
                <CommandItem value={`pause ${s.name} пауза`} onSelect={() => act(s.id, "pause", `Пауза: ${s.name}`)}>Пауза: {s.name}</CommandItem>
                <CommandItem value={`unpause ${s.name} снять паузу`} onSelect={() => act(s.id, "unpause", `Пауза снята: ${s.name}`)}>Снять паузу: {s.name}</CommandItem>
                <CommandItem value={`kick bots ${s.name} боты`} onSelect={() => act(s.id, "kick_bots", `Боты кикнуты: ${s.name}`)}>Кикнуть ботов: {s.name}</CommandItem>
              </div>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
