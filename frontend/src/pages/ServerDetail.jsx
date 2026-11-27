import { useLocation, useParams, Link } from "react-router-dom";
import { ArrowLeft, RefreshCw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import RconPanel from "@/components/RconPanel";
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
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-4">
          <Link to={m ? `/m/${m.id}` : "/servers"} className="text-sm text-[hsl(var(--muted-foreground))] hover:text-white inline-flex items-center gap-1.5" data-testid="server-back-link"><ArrowLeft className="h-4 w-4" /> {m ? `К матчу ${m.code}` : "К серверам"}</Link>
          <div className="h-6 w-px bg-[hsl(var(--border))]" />
          <span className={cn("h-2.5 w-2.5 rounded-full", st.dot)} />
          <h1 className="font-display text-2xl font-semibold">{s.name}</h1>
          <span className="font-mono text-sm text-[hsl(var(--muted-foreground))]">{s.host}:{s.port}</span>
          <span className="text-sm text-[hsl(var(--muted-foreground))]">· {st.label}{rt.map ? ` · ${mapMeta(rt.map).name}` : ""}{rt.state === "online" ? ` · ${rt.players ?? 0} игр. / ${rt.bots ?? 0} бот.` : ""}{rt.latency_ms ? ` · ${rt.latency_ms} ms` : ""}</span>
        </div>
        <Button variant="secondary" size="sm" onClick={async () => { await call("post", `/servers/${sid}/reconnect`, {}).catch(() => null); reload(); }} data-testid="server-detail-reconnect-button"><RefreshCw className="h-4 w-4 mr-1.5" /> Переподключить</Button>
      </div>
      {rt.last_error && rt.state !== "online" && (
        <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200 flex gap-2" data-testid="server-detail-error">
          <AlertTriangle className="h-4 w-4 mt-0.5" />
          <div>{rt.last_error}{rt.state === "auth_failed" && <div className="text-xs mt-1 text-red-200/80">Исправьте пароль в карточке сервера — повторные попытки остановлены, чтобы CS2 не забанил ваш IP.</div>}</div>
        </div>
      )}
      {m && <div className="mb-4 text-xs text-[hsl(var(--muted-foreground))]">Переменные пресетов: <span className="font-mono text-white">{"{team1}"}</span> = {vars.team1}, <span className="font-mono text-white">{"{team2}"}</span> = {vars.team2}, <span className="font-mono text-white">{"{map}"}</span> = {vars.map || "—"}</div>}
      <RconPanel server={s} mapPool={m?.tournament?.map_pool} vars={vars} />
    </div>
  );
}
