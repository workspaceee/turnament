import { Link } from "react-router-dom";
import { Activity, Database, Server as ServerIcon, Webhook, AlertTriangle, RefreshCw, CheckCircle2, XCircle, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/common";
import { useApi } from "@/lib/live";
import { fmtTime } from "@/lib/cs2";
import { cn } from "@/lib/utils";

const STATE = {
  online: { t: "Онлайн", c: "text-emerald-300 border-emerald-400/40 bg-emerald-400/10" },
  auth_failed: { t: "Неверный пароль", c: "text-red-300 border-red-400/40 bg-red-400/10" },
  error: { t: "Ошибка", c: "text-red-300 border-red-400/40 bg-red-400/10" },
  connecting: { t: "Подключение", c: "text-amber-300 border-amber-400/40 bg-amber-400/10" },
  offline: { t: "Офлайн", c: "text-[hsl(var(--muted-foreground))] border-[hsl(var(--border))] bg-[hsl(var(--surface-2))]" },
};

function Section({ icon: Icon, title, children, testId, right }) {
  return (
    <section className="panel p-5" data-testid={testId}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[hsl(var(--muted-foreground))]"><Icon className="h-4 w-4" /> {title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export default function Diagnostics() {
  const { data: d, loading, error, reload } = useApi("/diagnostics", { types: ["server", "servers", "match"], poll: 10000 });
  const port = d?.app?.port || window.location.port || "80";
  const copy = (txt) => { navigator.clipboard?.writeText(txt).then(() => toast.success("Скопировано")).catch(() => toast.error("Не удалось скопировать")); };

  return (
    <div className="px-8 py-8 max-w-[1760px]" data-testid="diagnostics-page">
      <PageHeader title="Диагностика" subtitle="Состояние базы, серверов CS2, последние ошибки RCON и входящие запросы MatchZy.">
        <Button variant="secondary" onClick={reload} data-testid="diagnostics-refresh-button"><RefreshCw className="h-4 w-4 mr-1.5" /> Обновить</Button>
      </PageHeader>

      {error && (
        <div className="panel p-5 mb-6 border-red-400/50 flex items-center gap-3" data-testid="diagnostics-error">
          <XCircle className="h-5 w-5 text-red-400" />
          <div className="flex-1">Панель не отвечает: {error}</div>
          <Button size="sm" onClick={reload}>Повторить</Button>
        </div>
      )}

      {loading && !d ? (
        <div className="grid grid-cols-3 gap-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>
      ) : d && (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-4">
            <Section icon={Database} title="База данных" testId="diagnostics-db">
              <div className="flex items-center gap-2 text-lg font-semibold">
                {d.db.ok ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : <XCircle className="h-5 w-5 text-red-400" />}
                {d.db.ok ? "MongoDB отвечает" : "MongoDB недоступна"}
              </div>
              <div className="text-xs text-[hsl(var(--muted-foreground))] mt-2 font-mono">база: {d.db.name}</div>
              {d.db.error && <div className="text-xs text-red-300 mt-2">{d.db.error}</div>}
            </Section>
            <Section icon={Activity} title="Панель" testId="diagnostics-app">
              <div className="text-sm space-y-1.5">
                <div>Live-клиентов (вкладки, оверлеи): <span className="font-mono">{d.app.ws_clients}</span></div>
                <div className="text-xs text-[hsl(var(--muted-foreground))]">Проверено: {fmtTime(d.ts)}</div>
              </div>
            </Section>
            <Section icon={Webhook} title="Адрес панели для MatchZy" testId="diagnostics-ips">
              <div className="text-xs text-[hsl(var(--muted-foreground))] mb-2">Сервер CS2 должен достучаться до одного из этих адресов (порт открыт в брандмауэре):</div>
              <div className="space-y-1.5">
                {(d.app.local_ips || []).map((ip) => {
                  const u = `http://${ip}:${port}`;
                  return (
                    <div key={ip} className="flex items-center gap-2">
                      <code className="font-mono text-sm flex-1">{u}</code>
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => copy(u)} aria-label="Скопировать" data-testid={`diagnostics-copy-ip-${ip}`}><Copy className="h-3.5 w-3.5" /></Button>
                    </div>
                  );
                })}
                {!d.app.local_ips?.length && <div className="text-sm text-[hsl(var(--muted-foreground))]">Локальные IP не определены.</div>}
              </div>
            </Section>
          </div>

          <Section icon={ServerIcon} title="Серверы CS2" testId="diagnostics-servers">
            {!d.servers.length ? (
              <div className="text-sm text-[hsl(var(--muted-foreground))]">Серверы не добавлены. <Link to="/servers" className="text-[hsl(var(--primary))] hover:underline">Добавить сервер</Link></div>
            ) : (
              <div className="divide-y divide-[hsl(var(--border))]">
                {d.servers.map((s) => {
                  const st = STATE[s.state] || STATE.offline;
                  return (
                    <div key={s.id} className="py-3 grid grid-cols-[240px_160px_1fr] gap-4 items-start" data-testid="diagnostics-server-row">
                      <div>
                        <Link to={`/servers/${s.id}`} className="font-medium hover:underline">{s.name}</Link>
                        <div className="font-mono text-xs text-[hsl(var(--muted-foreground))]">{s.host}:{s.port}</div>
                      </div>
                      <span className={cn("inline-flex w-fit items-center rounded-md border px-2 py-0.5 text-xs font-semibold", st.c)} data-testid="diagnostics-server-state">{st.t}</span>
                      <div className="text-sm">
                        {s.last_error ? <div className="text-red-300">{s.last_error}</div> : <div className="text-[hsl(var(--muted-foreground))]">{s.last_seen ? `последний ответ ${fmtTime(s.last_seen)}` : "нет данных"}{s.ping_ms != null ? ` · ${s.ping_ms} мс` : ""}</div>}
                        {s.hint && <div className="mt-1 flex items-start gap-1.5 text-amber-200 text-xs" data-testid="diagnostics-server-hint"><AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" /> {s.hint}</div>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Section>

          <div className="grid grid-cols-2 gap-6">
            <Section icon={AlertTriangle} title="Последние ошибки RCON" testId="diagnostics-rcon-errors">
              {!d.rcon_errors.length ? <div className="text-sm text-[hsl(var(--muted-foreground))]">Ошибок нет.</div> : (
                <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                  {d.rcon_errors.map((r) => (
                    <div key={r.id} className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--surface-0))] px-3 py-2 text-sm">
                      <div className="flex items-center gap-2 text-xs text-[hsl(var(--muted-foreground))]"><span className="font-mono">{fmtTime(r.ts)}</span> · {r.server_name} · {r.source}</div>
                      <div className="font-mono text-xs mt-1 truncate">&gt; {r.command}</div>
                      <div className="text-red-300 text-xs mt-0.5">{r.error}</div>
                    </div>
                  ))}
                </div>
              )}
            </Section>
            <Section icon={Webhook} title="Запросы от MatchZy" testId="diagnostics-webhooks">
              {!d.webhooks.length ? <div className="text-sm text-[hsl(var(--muted-foreground))]">Запросов пока не было. После запуска матча через MatchZy здесь появятся запрос конфига и события.</div> : (
                <div className="max-h-[420px] overflow-y-auto pr-1">
                  <table className="w-full text-sm">
                    <tbody>
                      {d.webhooks.map((h) => (
                        <tr key={h.id} className="border-b border-[hsl(var(--border))] last:border-0" data-testid="diagnostics-webhook-row">
                          <td className="py-1.5 pr-3 font-mono text-xs text-[hsl(var(--muted-foreground))] whitespace-nowrap">{fmtTime(h.ts)}</td>
                          <td className="py-1.5 pr-3"><span className={cn("font-mono text-xs", h.ok ? "text-emerald-300" : "text-red-300")}>{h.status}</span></td>
                          <td className="py-1.5 pr-3 font-mono text-xs">{h.event}</td>
                          <td className="py-1.5 pr-3 text-xs">{h.match_code ? <Link to={`/m/${h.match_id}`} className="hover:underline">{h.match_code}</Link> : <span className="text-[hsl(var(--muted-foreground))]">—</span>}</td>
                          <td className="py-1.5 text-xs text-[hsl(var(--muted-foreground))]">{h.detail} {h.remote && <span className="font-mono">· {h.remote}</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>
          </div>
        </div>
      )}
    </div>
  );
}
