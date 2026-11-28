import { useLocation, useParams, Link } from "react-router-dom";
import { ArrowLeft, RefreshCw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import RconPanel from "@/components/RconPanel";
import ServerCapsPanel from "@/components/ServerCaps";
import { useApi } from "@/lib/live";
import { call } from "@/lib/api";
import { SERVER_STATE, mapMeta, teamName } from "@/lib/cs2";
import { cn } from "@/lib/utils";

export default function ServerDetail() {
  const { sid } = useParams();
  const loc = useLocation();
  const mid = new URLSearchParams(loc.search).get("match");
  const { data: s, reload } = useApi(`/servers/${sid}`, { types: ["servers", "server"], filter: (m) => m.type === "servers" || m.server_id === sid, poll: 10000 });
  const { data: m } = useApi(mid ? `/matches/${mid}` : null, { types: ["match"], filter: (x) => x.match_id === mid });
  if (!s) return <div className="p-8 text-[hsl(var(--muted-foreground))]">Загрузка…</div>;
  const rt = s.runtime || {};
  const st = SERVER_STATE[rt.state] || SERVER_STATE.offline;
  const vars = m ? { team1: teamName(m, 0), team2: teamName(m, 1), map: m.maps?.[0]?.map || "", match: m.code } : {};
  return (
    <div className="px-8 py-6 max-w-[1760px]">
      <Link to={m ? `/m/${m.id}` : "/servers"} className="text-sm text-[hsl(var(--muted-foreground))] hover:text-white inline-flex items-center gap-1.5 mb-4 transition-colors" data-testid="server-back-link"><ArrowLeft className="h-4 w-4" /> {m ? `К матчу ${m.code}` : "К серверам"}</Link>
      <div className="panel hero-glow px-6 py-5 mb-5 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          <div className="h-12 w-12 rounded-xl bg-[hsl(var(--surface-2))] border border-[hsl(var(--border))] flex items-center justify-center shrink-0"><span className={cn("h-3 w-3 rounded-full", st.dot, rt.state === "online" && "live-dot")} /></div>
          <div className="min-w-0">
            <h1 className="t-page truncate">{s.name}</h1>
            <div className="flex items-center gap-2 mt-1 text-sm text-[hsl(var(--muted-foreground))] min-w-0"><span className="font-mono shrink-0">{s.host}:{s.port}</span><span>·</span><span className="font-medium text-white/90 shrink-0">{st.label}</span>{rt.hostname && <><span>·</span><span className="truncate" title={rt.hostname}>{rt.hostname}</span></>}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {[["Карта", rt.map ? mapMeta(rt.map).name : "—"], ["Игроки", rt.state === "online" ? `${rt.players ?? 0} / ${rt.bots ?? 0} бот.` : "—"], ["Пинг RCON", rt.latency_ms ? `${rt.latency_ms} ms` : "—"]].map(([k, v]) => (
            <div key={k} className="panel-inset px-4 py-2 min-w-[120px]"><div className="eyebrow !text-[10px]">{k}</div><div className="text-sm font-semibold mt-0.5">{v}</div></div>
          ))}
          <Button variant="secondary" onClick={async () => { await call("post", `/servers/${sid}/reconnect`, {}).catch(() => null); reload(); }} data-testid="server-detail-reconnect-button"><RefreshCw className="h-4 w-4" /> Переподключить</Button>
        </div>
      </div>
      {rt.last_error && rt.state !== "online" && (
        <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200 flex gap-2" data-testid="server-detail-error">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <div>{rt.last_error}{rt.state === "auth_failed" && <div className="text-xs mt-1 text-red-200/80">Исправьте пароль в карточке сервера — повторные попытки остановлены, чтобы CS2 не забанил ваш IP.</div>}</div>
        </div>
      )}
      {m && <div className="mb-4 text-xs text-[hsl(var(--muted-foreground))]">Переменные пресетов: <span className="font-mono text-white">{"{team1}"}</span> = {vars.team1}, <span className="font-mono text-white">{"{team2}"}</span> = {vars.team2}, <span className="font-mono text-white">{"{map}"}</span> = {vars.map || "—"}</div>}
      <ServerCapsPanel server={s} onProbed={reload} />
      <RconPanel server={s} mapPool={m?.tournament?.map_pool} vars={vars} />
    </div>
  );
}
