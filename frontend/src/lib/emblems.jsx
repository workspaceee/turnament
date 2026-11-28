import {
  Skull, Flame, Zap, Crown, Swords, Crosshair, Rocket, Ghost, Bird, Cat, Rabbit, Snowflake, Gem, Mountain, Orbit, Eye,
  Feather, Anchor, Bomb, Axe, Target, Bot, Squirrel, Turtle, Fish, Bug, Glasses, Biohazard, Atom, Tornado, Shell, Star,
  Moon, Sun, Brain, Headphones, PawPrint, Castle, Rat, Panda, Clover, Spade, Dices, VenetianMask, Radiation, Bone,
} from "lucide-react";

/* Offline team emblems + player avatars. Stored in DB as "emblem:<id>" (team.logo) and "avatar:<id>" (player.avatar). */

const SHAPES = {
  shield: "M32 3 L57 11 V30 C57 45.5 46.5 55.5 32 61 C17.5 55.5 7 45.5 7 30 V11 Z",
  hex: "M32 3 L57 17.5 V46.5 L32 61 L7 46.5 V17.5 Z",
  diamond: "M32 2 L62 32 L32 62 L2 32 Z",
  badge: "M14 3 H50 A11 11 0 0 1 61 14 V50 A11 11 0 0 1 50 61 H14 A11 11 0 0 1 3 50 V14 A11 11 0 0 1 14 3 Z",
  circle: "M32 3 A29 29 0 1 1 31.99 3 Z",
  crest: "M32 3 L50 7 L60 20 L56 44 L32 61 L8 44 L4 20 L14 7 Z",
};
const INNER = {
  shield: "M32 9 L51 15 V30 C51 42 43 50 32 55 C21 50 13 42 13 30 V15 Z",
  hex: "M32 9.5 L51.5 20.8 V43.2 L32 54.5 L12.5 43.2 V20.8 Z",
  diamond: "M32 9.5 L54.5 32 L32 54.5 L9.5 32 Z",
  badge: "M16 9 H48 A7 7 0 0 1 55 16 V48 A7 7 0 0 1 48 55 H16 A7 7 0 0 1 9 48 V16 A7 7 0 0 1 16 9 Z",
  circle: "M32 9 A23 23 0 1 1 31.99 9 Z",
  crest: "M32 9 L46.5 12.5 L54 22.5 L50.5 41 L32 54.5 L13.5 41 L10 22.5 L17.5 12.5 Z",
};

export const TEAM_EMBLEMS = [
  { id: "inferno", name: "Инферно", shape: "shield", c: ["#ffb347", "#ff5e1a", "#b3200b"], Icon: Flame },
  { id: "volt", name: "Вольт", shape: "hex", c: ["#fff36b", "#ffb000", "#c25e00"], Icon: Zap },
  { id: "royals", name: "Короли", shape: "crest", c: ["#ffe08a", "#e0a526", "#7a4b06"], Icon: Crown },
  { id: "reapers", name: "Жнецы", shape: "shield", c: ["#f0f2f5", "#8a93a3", "#2a2f3a"], Icon: Skull },
  { id: "frost", name: "Мороз", shape: "hex", c: ["#c9f6ff", "#38c6f4", "#0b5fa8"], Icon: Snowflake },
  { id: "viper", name: "Гадюки", shape: "diamond", c: ["#c8ff7a", "#3fd46b", "#0c7a45"], Icon: Biohazard },
  { id: "blades", name: "Клинки", shape: "crest", c: ["#ff9aa8", "#f03a5f", "#8a0f2c"], Icon: Swords },
  { id: "snipers", name: "Снайперы", shape: "circle", c: ["#ffc38a", "#ff7a3d", "#a83a12"], Icon: Crosshair },
  { id: "rockets", name: "Ракеты", shape: "badge", c: ["#a8c8ff", "#4f7dff", "#1d2fa8"], Icon: Rocket },
  { id: "phantoms", name: "Фантомы", shape: "shield", c: ["#d9c2ff", "#9b6bff", "#4b1fa8"], Icon: Ghost },
  { id: "hawks", name: "Ястребы", shape: "hex", c: ["#ffd9a8", "#d98a3a", "#6b3a12"], Icon: Bird },
  { id: "panthers", name: "Пантеры", shape: "diamond", c: ["#9cf0e0", "#1fbfa6", "#0b5e5a"], Icon: Cat },
  { id: "titans", name: "Титаны", shape: "badge", c: ["#cfd8e3", "#7f93ab", "#2f3e52"], Icon: Mountain },
  { id: "diamonds", name: "Алмазы", shape: "diamond", c: ["#b8fbff", "#3ad6f0", "#1462b8"], Icon: Gem },
  { id: "orbit", name: "Орбита", shape: "circle", c: ["#ffb3f0", "#e052c8", "#7a1a78"], Icon: Orbit },
  { id: "vision", name: "Око", shape: "crest", c: ["#fff0a8", "#f5c518", "#8a6a00"], Icon: Eye },
  { id: "anchors", name: "Якоря", shape: "shield", c: ["#a8e6ff", "#2f9bd9", "#0d3e6b"], Icon: Anchor },
  { id: "bombers", name: "Бомбы", shape: "hex", c: ["#ffab91", "#ff4a2e", "#7a1206"], Icon: Bomb },
  { id: "vikings", name: "Викинги", shape: "badge", c: ["#e6c8a0", "#b07a40", "#4d2e10"], Icon: Axe },
  { id: "aim", name: "Прицел", shape: "circle", c: ["#ffe3a8", "#ff9f1a", "#b34700"], Icon: Target },
  { id: "cyber", name: "Кибер", shape: "badge", c: ["#a8ffe8", "#19d3a2", "#06664f"], Icon: Bot },
  { id: "storm", name: "Шторм", shape: "diamond", c: ["#c7d2ff", "#6b7dff", "#2a2f99"], Icon: Tornado },
  { id: "atom", name: "Атом", shape: "hex", c: ["#a8f0ff", "#28b8e0", "#0e4a7a"], Icon: Atom },
  { id: "fortress", name: "Крепость", shape: "crest", c: ["#d7dde6", "#8994a6", "#353c4a"], Icon: Castle },
];

export const PLAYER_AVATARS = [
  { id: "ghost", name: "Призрак", c: ["#d9c2ff", "#8a5cff"], Icon: Ghost },
  { id: "skull", name: "Череп", c: ["#f0f2f5", "#6b7484"], Icon: Skull },
  { id: "bot", name: "Бот", c: ["#a8ffe8", "#14b88c"], Icon: Bot },
  { id: "cat", name: "Кот", c: ["#ffd2a8", "#ff8a3d"], Icon: Cat },
  { id: "rabbit", name: "Кролик", c: ["#ffc2e0", "#e0529a"], Icon: Rabbit },
  { id: "squirrel", name: "Белка", c: ["#ffd9a8", "#d9782a"], Icon: Squirrel },
  { id: "turtle", name: "Черепаха", c: ["#c8ff9a", "#3fb84a"], Icon: Turtle },
  { id: "fish", name: "Рыба", c: ["#a8e6ff", "#2a8fe0"], Icon: Fish },
  { id: "bug", name: "Жук", c: ["#fff0a8", "#e0b012"], Icon: Bug },
  { id: "glasses", name: "Очки", c: ["#c7d2ff", "#5a6bff"], Icon: Glasses },
  { id: "brain", name: "Мозг", c: ["#ffb3c7", "#f04a78"], Icon: Brain },
  { id: "headset", name: "Гарнитура", c: ["#ffc38a", "#ff6a1a"], Icon: Headphones },
  { id: "paw", name: "Лапа", c: ["#e6c8a0", "#a06a30"], Icon: PawPrint },
  { id: "rat", name: "Крыса", c: ["#d7dde6", "#7f8a9c"], Icon: Rat },
  { id: "panda", name: "Панда", c: ["#f5f7fa", "#9aa3b2"], Icon: Panda },
  { id: "mask", name: "Маска", c: ["#ffab91", "#e0352e"], Icon: VenetianMask },
  { id: "star", name: "Звезда", c: ["#fff3a8", "#f5b800"], Icon: Star },
  { id: "moon", name: "Луна", c: ["#c2d4ff", "#4a63d9"], Icon: Moon },
  { id: "sun", name: "Солнце", c: ["#ffe08a", "#ff9a00"], Icon: Sun },
  { id: "feather", name: "Перо", c: ["#b8fbff", "#20b8d0"], Icon: Feather },
  { id: "clover", name: "Клевер", c: ["#c8ffb3", "#2fb84f"], Icon: Clover },
  { id: "spade", name: "Пика", c: ["#e0e4ea", "#525b6b"], Icon: Spade },
  { id: "dice", name: "Кубики", c: ["#ffc2f0", "#c03ab0"], Icon: Dices },
  { id: "shell", name: "Ракушка", c: ["#ffd0b3", "#f0703a"], Icon: Shell },
  { id: "radiation", name: "Радиация", c: ["#f0ff8a", "#a8c800"], Icon: Radiation },
  { id: "bone", name: "Кость", c: ["#f5efe6", "#b0a08a"], Icon: Bone },
];

const TEAM_BY_ID = Object.fromEntries(TEAM_EMBLEMS.map((e) => [e.id, e]));
const AVATAR_BY_ID = Object.fromEntries(PLAYER_AVATARS.map((e) => [e.id, e]));

export function parsePreset(value) {
  if (typeof value !== "string") return null;
  if (value.startsWith("emblem:")) return TEAM_BY_ID[value.slice(7)] ? { kind: "emblem", def: TEAM_BY_ID[value.slice(7)] } : null;
  if (value.startsWith("avatar:")) return AVATAR_BY_ID[value.slice(7)] ? { kind: "avatar", def: AVATAR_BY_ID[value.slice(7)] } : null;
  return null;
}

/** True for any "emblem:" / "avatar:" reference, even an unknown id (never treat it as an image URL). */
export function isPresetRef(value) {
  return typeof value === "string" && (value.startsWith("emblem:") || value.startsWith("avatar:"));
}

export function randomEmblem() { return `emblem:${TEAM_EMBLEMS[Math.floor(Math.random() * TEAM_EMBLEMS.length)].id}`; }
export function randomAvatar() { return `avatar:${PLAYER_AVATARS[Math.floor(Math.random() * PLAYER_AVATARS.length)].id}`; }

let uid = 0;
const nextId = () => `em${++uid}`;

/** Team emblem as inline SVG. */
export function EmblemSvg({ def, size = 40, className }) {
  const id = nextId();
  const [c1, c2, c3] = def.c;
  const Icon = def.Icon;
  const g = size < 26 ? 30 : 28;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} style={{ minWidth: size }} aria-label={def.name} role="img">
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor={c1} /><stop offset="0.5" stopColor={c2} /><stop offset="1" stopColor={c3} />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c3} stopOpacity="0.55" /><stop offset="1" stopColor="#05060a" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" /><stop offset="0.45" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={SHAPES[def.shape]} fill={`url(#${id}a)`} />
      <path d={SHAPES[def.shape]} fill={`url(#${id}s)`} />
      <path d={INNER[def.shape]} fill={`url(#${id}b)`} stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
      <Icon x={(64 - g) / 2} y={(64 - g) / 2 + (def.shape === "shield" ? -1 : 0)} width={g} height={g} color={c1} strokeWidth={2.4} />
    </svg>
  );
}

/** Player avatar as inline SVG (round). */
export function AvatarSvg({ def, size = 32, className }) {
  const id = nextId();
  const [c1, c2] = def.c;
  const Icon = def.Icon;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} style={{ minWidth: size }} aria-label={def.name} role="img">
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c1} /><stop offset="1" stopColor={c2} />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="31" fill={`url(#${id}a)`} />
      <circle cx="32" cy="32" r="25" fill="#0a0c11" fillOpacity="0.82" stroke="rgba(255,255,255,0.25)" strokeWidth="1.2" />
      <Icon x="17" y="17" width="30" height="30" color={c1} strokeWidth={2.3} />
    </svg>
  );
}
