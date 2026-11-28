import { useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { Copy, MonitorPlay } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader, TeamLogo, Empty } from "@/components/common";
import BracketView from "@/components/BracketView";
import VetoPanel from "@/components/VetoPanel";
import { useApi } from "@/lib/live";
import { mapMeta, seriesScore, LAST_T_KEY, teamName } from "@/lib/cs2";
import { cn } from "@/lib/utils";

function useOverlayBody() {
  useEffect(() => {
    document.body.classList.add("overlay-body");
    return () => document.body.classList.remove("overlay-body");
  }, []);
}

export default function Overlays() {
  const tid = localStorage.getItem(LAST_T_KEY);
  const { data: matches } = useApi(tid ? `/tournaments/${tid}/matches` : null, { types: ["bracket", "match"] });
  const origin = window.location.origin;
  const Row = ({ title, url, id }) => (
    <div className="flex items-center gap-3 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--surface-2))] px-4 py-2.5" data-testid="overlay-link-row">
      <MonitorPlay className="h-4 w-4 shrink-0 text-[hsl(var(--muted-foreground))]" />
      <span className="text-sm w-64 shrink-0 truncate" title={title}>{title}</span>
      <code className="flex-1 min-w-0 truncate text-xs text-[hsl(var(--muted-foreground))]">{url}</code>
      <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard?.writeText(url); toast.success("Ссылка скопирована"); }} data-testid={`overlay-copy-${id}`}><Copy className="h-3.5 w-3.5" /></Button>
      <a href={url} target="_blank" rel="noreferrer"><Button size="sm" variant="secondary">Открыть</Button></a>
    </div>
  );
  const active = (matches || []).filter((m) => !["dead", "bye", "pending"].includes(m.status));
  return (
    <div className="px-8 py-8 max-w-[1400px]">
      <PageHeader title="Оверлеи для OBS" subtitle="Добавьте ссылку как Browser Source (1920×1080). Фон прозрачный, данные обновляются в реальном времени. Подходит и для второго монитора / проектора." />
      {!tid ? (
        <Empty icon={MonitorPlay} title="Сначала выберите турнир" text="Ссылки на оверлеи сетки и матчей появятся здесь, как только вы откроете турнир.">
          <Link to="/"><Button data-testid="overlays-open-tournaments-button">К списку турниров</Button></Link>
        </Empty>
      ) : (
        <div className="space-y-2">
          <Row title="Сетка турнира" url={`${origin}/overlay/bracket/${tid}`} id="bracket" />
          {active.map((m) => (
            <div key={m.id} className="space-y-2">
              <Row title={`Счёт · ${m.code} ${teamName(m, 0)} vs ${teamName(m, 1)}`} url={`${origin}/overlay/match/${m.id}`} id={`match-${m.code}`} />
              <Row title={`Вето · ${m.code}`} url={`${origin}/overlay/veto/${m.id}`} id={`veto-${m.code}`} />
              <Row title={`Вето на большой экран · ${m.code}`} url={`${origin}/show/veto/${m.id}`} id={`show-veto-${m.code}`} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function OverlayBracket() {
  useOverlayBody();
  const { tid } = useParams();
  const { data: matches } = useApi(`/tournaments/${tid}/matches`, { types: ["bracket", "match", "teams"], filter: (m) => m.tournament_id === tid });
  const { data: t } = useApi(`/tournaments/${tid}`, { types: ["bracket"], filter: (m) => m.tournament_id === tid });
  return (
    <div className="p-10" data-testid="overlay-root">
      {t && <div className="font-display text-4xl font-bold mb-6 drop-shadow-lg line-clamp-2 max-w-[1700px]">{t.name}</div>}
      {matches && <BracketView matches={matches} overlay />}
    </div>
  );
}

export function OverlayVeto() {
  useOverlayBody();
  const { mid } = useParams();
  const { data: m } = useApi(`/matches/${mid}`, { types: ["match"], filter: (x) => x.match_id === mid, poll: 5000 });
  return <div className="p-10 max-w-[1800px] mx-auto" data-testid="overlay-root">{m && <VetoPanel match={m} readOnly />}</div>;
}

const ovSize = (n = "") => (n.length > 30 ? "text-xl" : n.length > 18 ? "text-2xl" : "text-3xl");

export function OverlayMatch() {
  useOverlayBody();
  const { mid } = useParams();
  const { data: m } = useApi(`/matches/${mid}`, { types: ["match", "bracket"], filter: (x) => x.match_id === mid || x.type === "bracket", poll: 5000 });
  if (!m) return null;
  const sc = seriesScore(m);
  const live = m.live && ["live", "paused"].includes(m.status) ? m.live : null;
  return (
    <div className="p-8 flex justify-center" data-testid="overlay-root">
      <div className="overlay-surface rounded-2xl px-8 py-5 w-[1100px] max-w-full">
        <div className="flex justify-center gap-2 text-xs uppercase tracking-[0.2em] text-white/60 mb-3 min-w-0"><span className="truncate" title={m.tournament?.name}>{m.tournament?.name}</span><span className="shrink-0">· {m.label || m.code} · BO{m.best_of}</span></div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-8">
          <div className="flex items-center gap-4 justify-end min-w-0"><span className={cn("font-display font-bold leading-tight text-right line-clamp-2", ovSize(teamName(m, 0)))}>{teamName(m, 0)}</span><TeamLogo team={m.teams?.[0]} size={56} className="shrink-0" /></div>
          <div className="text-center">
            <div className="font-mono tabular-nums text-5xl font-bold">{sc[0]} : {sc[1]}</div>
            {live && <div className="mt-1 text-sm text-red-300 font-mono">● LIVE · {live.score_a}:{live.score_b}{m.status === "paused" ? " · ПАУЗА" : ""}</div>}
          </div>
          <div className="flex items-center gap-4 min-w-0"><TeamLogo team={m.teams?.[1]} size={56} className="shrink-0" /><span className={cn("font-display font-bold leading-tight line-clamp-2", ovSize(teamName(m, 1)))}>{teamName(m, 1)}</span></div>
        </div>
        {m.maps?.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2 mt-4">
            {m.maps.map((mp, i) => (
              <div key={i} className={cn("rounded-md px-3 py-1.5 text-sm border", mp.status === "finished" ? "border-white/20 bg-white/10" : live && (live.map_number || 0) === i ? "border-red-400/60 bg-red-500/15" : "border-white/10")}>
                <span className="font-semibold">{mapMeta(mp.map).name}</span>
                {mp.status === "finished" && <span className="font-mono ml-2">{mp.score_a}:{mp.score_b}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
