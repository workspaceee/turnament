import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate, matchPath } from "react-router-dom";
import { Trophy, LayoutDashboard, Users, GitBranch, Swords, Server, SlidersHorizontal, ScrollText, MonitorPlay, Search, Crosshair, Activity, Settings2, ChevronsUpDown, Check, Plus } from "lucide-react";
import { CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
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

const PAGE_NAMES = [
  ["/t/:tid/teams", "Команды"], ["/t/:tid/bracket", "Сетка"], ["/t/:tid/matches", "Матчи"], ["/t/:tid/audit", "Журнал"],
  ["/t/:tid/settings", "Настройки"], ["/t/:tid", "Дашборд"], ["/m/:mid", "Матч"], ["/servers/:sid", "RCON-панель"], ["/servers", "Серверы"],
  ["/presets", "Пресеты конфигов"], ["/overlays", "Оверлеи OBS"], ["/diagnostics", "Диагностика"], ["/", "Турниры"],
];

export default function Shell() {
  const [tid] = useCurrentTid();
  const navigate = useNavigate();
  const loc = useLocation();
  const ws = useWsStatus();
  const { data: t, error: tErr } = useApi(tid ? `/tournaments/${tid}` : null, { types: ["bracket"], poll: 30000 });
  const { data: allT } = useApi("/tournaments", { types: ["bracket"], poll: 60000 });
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
  const nav = tOk
    ? [
        { to: `/t/${tid}`, label: "Дашборд", icon: LayoutDashboard, end: true, id: "dashboard" },
        { to: `/t/${tid}/teams`, label: "Команды", icon: Users, id: "teams", badge: t.team_count },
        { to: `/t/${tid}/bracket`, label: t.status === "draft" ? "Посев и сетка" : "Сетка", icon: GitBranch, id: "bracket" },
        { to: `/t/${tid}/matches`, label: "Матчи", icon: Swords, id: "matches" },
        { to: `/t/${tid}/settings`, label: "Настройки турнира", icon: Settings2, id: "settings" },
        { to: `/t/${tid}/audit`, label: "Журнал", icon: ScrollText, id: "audit" },
      ]
    : [];
  const nav2 = [
    { to: "/servers", label: "Серверы", icon: Server, id: "servers" },
    { to: "/presets", label: "Пресеты конфигов", icon: SlidersHorizontal, id: "presets" },
    { to: "/overlays", label: "Оверлеи OBS", icon: MonitorPlay, id: "overlays" },
    { to: "/diagnostics", label: "Диагностика", icon: Activity, id: "diagnostics" },
  ];
  const pageName = (PAGE_NAMES.find(([p]) => matchPath({ path: p, end: true }, loc.pathname)) || [null, ""])[1];

  const Item = ({ it }) => (
    <NavLink
      to={it.to}
      end={it.end}
      data-testid={`sidebar-nav-${it.id}-link`}
      className={({ isActive }) =>
        cn(
          "group relative flex items-center gap-3 rounded-lg px-3 h-9 text-[13px] font-medium transition-colors duration-150",
          isActive ? "bg-[hsl(var(--surface-2))] text-white" : "text-[hsl(var(--muted-foreground))] hover:text-white hover:bg-[hsl(var(--surface-1))]"
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute -left-3 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[hsl(var(--primary))] shadow-[0_0_12px_hsl(var(--primary)/0.7)]" />}
          <it.icon className={cn("h-4 w-4", isActive ? "text-[hsl(var(--primary))]" : "opacity-80")} />
          <span className="flex-1 truncate">{it.label}</span>
          {it.badge !== undefined && <span className="text-[10px] font-mono rounded px-1.5 py-px bg-[hsl(var(--surface-3))] text-[hsl(var(--muted-foreground))]">{it.badge}</span>}
        </>
      )}
    </NavLink>
  );

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="w-[264px] shrink-0 surface-0 border-r border-[hsl(var(--border))] flex flex-col" data-testid="sidebar">
        <div className="h-16 flex items-center gap-3 px-5 border-b border-[hsl(var(--border))]">
          <div className="h-9 w-9 rounded-xl brand-gradient flex items-center justify-center shadow-[0_6px_20px_hsl(var(--primary)/0.35)]">
            <Crosshair className="h-5 w-5 text-black" strokeWidth={2.5} />
          </div>
          <div className="leading-tight">
            <div className="font-display font-extrabold text-[15px] tracking-tight">CS2 Control</div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-[hsl(var(--muted-foreground))]">Tournament Admin</div>
          </div>
        </div>
        <div className="px-3 pt-4 pb-3 space-y-0.5 overflow-y-auto flex-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="w-full mb-4 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--surface-1))] hover:border-[hsl(var(--border-strong))] p-3 text-left transition-colors" data-testid="sidebar-current-tournament">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-lg bg-[hsl(var(--primary)/0.14)] border border-[hsl(var(--primary)/0.35)] flex items-center justify-center shrink-0"><Trophy className="h-4 w-4 text-[hsl(var(--primary))]" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="eyebrow !text-[10px]">{tOk ? "Текущий турнир" : "Турнир не выбран"}</div>
                    <div className="font-display font-bold text-sm truncate mt-0.5">{tOk ? t.name : "Выбрать турнир"}</div>
                  </div>
                  <ChevronsUpDown className="h-4 w-4 text-[hsl(var(--muted-foreground))] shrink-0" />
                </div>
                {tOk && <div className="mt-2.5 flex items-center gap-2"><StatusPill status={t.status} /><span className="text-[11px] text-[hsl(var(--muted-foreground))]">{t.format === "double" ? "Double Elim" : "Single Elim"} · BO{t.default_bo}</span></div>}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-[240px]" data-testid="tournament-switcher-menu">
              <DropdownMenuLabel className="text-xs text-[hsl(var(--muted-foreground))]">Переключить турнир</DropdownMenuLabel>
              {(allT || []).map((x) => (
                <DropdownMenuItem key={x.id} onClick={() => navigate(`/t/${x.id}`)} data-testid="tournament-switcher-item">
                  <span className="flex-1 truncate">{x.name}</span>{x.id === tid && <Check className="h-4 w-4 text-[hsl(var(--primary))]" />}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate("/")}><Plus className="h-4 w-4 mr-2" /> Все турниры / создать</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Item it={{ to: "/", label: "Все турниры", icon: Trophy, end: true, id: "tournaments" }} />
          {nav.length > 0 && <div className="pt-4 pb-1.5 px-3 eyebrow !text-[10px]">Турнир</div>}
          {nav.map((it) => <Item key={it.to} it={it} />)}
          <div className="pt-4 pb-1.5 px-3 eyebrow !text-[10px]">Инфраструктура</div>
          {nav2.map((it) => <Item key={it.to} it={it} />)}
        </div>
        <div className="px-4 h-12 border-t border-[hsl(var(--border))] text-xs flex items-center justify-between">
          <span className={cn("inline-flex items-center gap-2 font-medium", ws === "online" ? "text-emerald-300" : "text-red-300")} data-testid="ws-status">
            <span className={cn("h-2 w-2 rounded-full", ws === "online" ? "bg-emerald-400 live-dot" : "bg-red-400")} />
            {ws === "online" ? "Live-связь" : "Переподключение…"}
          </span>
          <span className="kbd">localhost</span>
        </div>
      </aside>
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 shrink-0 flex items-center justify-between gap-6 px-8 border-b border-[hsl(var(--border))] surface-0">
          <div className="text-sm text-[hsl(var(--muted-foreground))] truncate flex items-center gap-2" data-testid="topbar-context">
            {tOk && <><span className="truncate max-w-[280px]">{t.name}</span><span className="opacity-40">/</span></>}
            <span className="text-white font-medium">{pageName || "Панель организатора"}</span>
          </div>
          <button
            onClick={() => setPalette(true)}
            data-testid="command-palette-open-button"
            className="flex items-center gap-3 h-10 w-[380px] rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--surface-1))] px-3.5 text-sm text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--primary)/0.45)] hover:text-white transition-colors"
          >
            <Search className="h-4 w-4" /> Быстрый переход: матчи, серверы…
            <span className="ml-auto kbd">Ctrl K</span>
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
      <CommandList className="max-h-[440px]">
        <CommandEmpty>Ничего не найдено</CommandEmpty>
        <CommandGroup heading="Навигация">
          <CommandItem onSelect={() => go("/")}>Турниры</CommandItem>
          {tid && <CommandItem onSelect={() => go(`/t/${tid}`)}>Дашборд</CommandItem>}
          {tid && <CommandItem onSelect={() => go(`/t/${tid}/bracket`)}>Сетка</CommandItem>}
          {tid && <CommandItem onSelect={() => go(`/t/${tid}/teams`)}>Команды</CommandItem>}
          {tid && <CommandItem onSelect={() => go(`/t/${tid}/matches`)}>Матчи</CommandItem>}
          {tid && <CommandItem onSelect={() => go(`/t/${tid}/settings`)}>Настройки турнира</CommandItem>}
          <CommandItem onSelect={() => go("/servers")}>Серверы</CommandItem>
          <CommandItem onSelect={() => go("/presets")}>Пресеты конфигов</CommandItem>
          <CommandItem onSelect={() => go("/overlays")}>Оверлеи OBS</CommandItem>
          <CommandItem onSelect={() => go("/diagnostics")}>Диагностика</CommandItem>
        </CommandGroup>
        {matches?.length > 0 && (
          <CommandGroup heading="Матчи">
            {matches.filter((m) => !["dead", "bye"].includes(m.status)).map((m) => (
              <CommandItem key={m.id} value={`${m.code} ${teamName(m, 0)} ${teamName(m, 1)}`} onSelect={() => go(`/m/${m.id}`)}>
                <span className="font-mono text-xs w-12 shrink-0 whitespace-nowrap text-[hsl(var(--muted-foreground))]">{m.code}</span>
                <span className="min-w-0 truncate">{teamName(m, 0)} <span className="text-[hsl(var(--muted-foreground))]">vs</span> {teamName(m, 1)}</span>
                <span className="ml-auto pl-2 shrink-0"><StatusPill status={m.status} /></span>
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
