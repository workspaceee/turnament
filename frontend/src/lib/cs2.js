export const MAPS = {
  de_ancient: { name: "Ancient", c1: "#1f5d4c", c2: "#0c2420", accent: "#5fd3a8" },
  de_anubis: { name: "Anubis", c1: "#2c6f7a", c2: "#3a2a14", accent: "#e9c46a" },
  de_dust2: { name: "Dust II", c1: "#a7743b", c2: "#2b1d10", accent: "#f4c27a" },
  de_inferno: { name: "Inferno", c1: "#9b3b26", c2: "#25110c", accent: "#ff8a5c" },
  de_mirage: { name: "Mirage", c1: "#b07a2e", c2: "#1f1a2b", accent: "#ffd27a" },
  de_nuke: { name: "Nuke", c1: "#2d5b82", c2: "#0d1a26", accent: "#7cc4ff" },
  de_train: { name: "Train", c1: "#4b5866", c2: "#111820", accent: "#b8c7d6" },
  de_overpass: { name: "Overpass", c1: "#3d6b3f", c2: "#132015", accent: "#9be08f" },
  de_vertigo: { name: "Vertigo", c1: "#3f6f9c", c2: "#0f1b28", accent: "#9ed0ff" },
  de_cache: { name: "Cache", c1: "#5b6b3a", c2: "#161b0e", accent: "#d2e38a" },
  cs_office: { name: "Office", c1: "#5a5f6e", c2: "#14161c", accent: "#d0d6e6" },
  cs_italy: { name: "Italy", c1: "#8a5a3a", c2: "#1f140c", accent: "#f0b48a" },
};

export const ALL_MAPS = Object.keys(MAPS);

// Real CS2 map screenshots + emblems bundled locally in /public/maps (works offline).
// Source: in-game assets via github.com/MurkyYT/cs2-map-icons (© Valve Corporation).
const PUB = process.env.PUBLIC_URL || "";
const WITH_ART = new Set(["de_ancient", "de_anubis", "de_dust2", "de_inferno", "de_mirage", "de_nuke", "de_train", "de_overpass", "de_vertigo", "cs_office", "cs_italy"]);
export function mapImg(id) { return WITH_ART.has(id) ? `${PUB}/maps/${id}.jpg` : null; }
export function mapIcon(id) { return WITH_ART.has(id) ? `${PUB}/maps/${id}_icon.png` : null; }

export function mapMeta(id) {
  if (!id) return { name: "—", c1: "#333a45", c2: "#11141a", accent: "#aab" };
  if (MAPS[id]) return { ...MAPS[id], img: mapImg(id), icon: mapIcon(id) };
  const nice = id.replace(/^(de_|cs_|ar_)/, "");
  return { name: /^\d+$/.test(id) ? `Workshop ${id}` : nice.charAt(0).toUpperCase() + nice.slice(1), c1: "#3b4250", c2: "#12151b", accent: "#c9d1e0" };
}

export const STATUS = {
  pending: { label: "Ожидание", cls: "bg-[hsl(var(--surface-3))] text-[hsl(var(--muted-foreground))]" },
  ready: { label: "Готов", cls: "bg-[hsl(var(--primary)/0.12)] text-[hsl(var(--primary))] border border-[hsl(var(--primary)/0.35)]" },
  veto: { label: "Вето", cls: "bg-[hsl(var(--primary-2)/0.12)] text-[hsl(var(--primary-2))] border border-[hsl(var(--primary-2)/0.35)]" },
  ready_to_launch: { label: "К запуску", cls: "bg-[hsl(var(--primary)/0.22)] text-orange-100 border border-[hsl(var(--primary)/0.6)]" },
  live: { label: "LIVE", cls: "bg-red-500/15 text-red-300 border border-red-500/40" },
  paused: { label: "Пауза", cls: "bg-amber-500/15 text-amber-300 border border-amber-500/40" },
  awaiting_confirmation: { label: "Ждёт подтв.", cls: "bg-amber-400/20 text-amber-200 border border-amber-400/60" },
  finished: { label: "Завершён", cls: "bg-[hsl(var(--surface-3))] text-[hsl(var(--foreground)/0.85)] border border-[hsl(var(--border))]" },
  bye: { label: "BYE", cls: "bg-[hsl(var(--surface-3))] text-[hsl(var(--muted-foreground))]" },
  dead: { label: "—", cls: "bg-[hsl(var(--surface-2))] text-[hsl(var(--muted-foreground))]" },
};

export const SERVER_STATE = {
  online: { label: "Онлайн", dot: "bg-emerald-400" },
  connecting: { label: "Подключение", dot: "bg-amber-400" },
  offline: { label: "Офлайн", dot: "bg-zinc-500" },
  error: { label: "Ошибка", dot: "bg-red-500" },
  auth_failed: { label: "Неверный пароль", dot: "bg-red-500" },
};

export const ROLES = { captain: "Капитан", player: "Игрок", sub: "Запасной", coach: "Тренер" };

export function roundKeys(t, teamCount) {
  const n = Math.max(2, teamCount || 2);
  const k = Math.max(1, Math.ceil(Math.log2(n)));
  const keys = [];
  for (let r = 1; r <= k; r++) {
    let label = `${t.format === "double" ? "Верхняя, " : ""}раунд ${r}`;
    if (t.format !== "double") {
      if (r === k) label = "Финал";
      else if (r === k - 1) label = "Полуфинал";
      else if (r === k - 2) label = "Четвертьфинал";
    } else if (r === k) label = "Финал верхней сетки";
    keys.push({ key: `U${r}`, label });
  }
  if (t.format === "double") {
    for (let r = 1; r <= 2 * (k - 1); r++) keys.push({ key: `L${r}`, label: r === 2 * (k - 1) ? "Финал нижней сетки" : `Нижняя, раунд ${r}` });
    keys.push({ key: "GF", label: "Гранд-финал" });
  } else if (t.third_place) keys.push({ key: "TP", label: "Матч за 3-е место" });
  return keys;
}

export function fmtTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function teamName(m, i) {
  const t = m?.teams?.[i];
  if (!t) return "TBD";
  if (t.bye) return "BYE";
  return t.name;
}

export function seriesScore(m) {
  if (m?.result?.series_score) return m.result.series_score;
  const maps = m?.maps || [];
  return [maps.filter((x) => x.winner_slot === 0).length, maps.filter((x) => x.winner_slot === 1).length];
}

export const LAST_T_KEY = "cs2panel.lastTournament";
