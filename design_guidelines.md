{
  "meta": {
    "product": "CS2 Tournament Organizer (LAN admin panel)",
    "ui_language": "ru-RU (Cyrillic)",
    "design_goals": [
      "Супер-быстрое управление турниром под давлением времени: минимум ошибок, максимум ясности",
      "Глянцевый киберспортивный dark look без кислотного неона; читаемость и плотность данных",
      "Единая система компонентов/токенов для всех страниц: Shell, Dashboard, Settings, Match Control, Teams, Bracket, Servers",
      "Offline-capable: статичные эмблемы/аватары как inline SVG React components (без внешних картинок)"
    ],
    "hard_constraints": [
      "Не ломать существующую функциональность и существующие data-testid (сохранять как есть, добавлять новые только при необходимости)",
      "Desktop-first: min-width 1280px (уже задано), но компоненты должны быть responsive внутри контейнеров",
      "Избегать прозрачных фонов у панелей (кроме overlay-режимов OBS, где уже есть overlay-surface)",
      "Файлы компонентов — .js (НЕ .tsx). Экспорт компонентов — named exports; страницы — default export"
    ]
  },

  "inspiration_refs": {
    "what_to_borrow": [
      "Gaming dashboard как ‘air-traffic control’: плотные таблицы + ясные статусы + быстрые действия (Wandr Studio gaming dashboard UI)",
      "Map veto как turn-based board с явными состояниями (Frag template / mat.sivert.io veto UI patterns)",
      "Esports tournament platform case studies (OceanLab Khuleg / Behance Playgrid/Stormline)"
    ],
    "urls": [
      "https://www.wandr.studio/blog/gaming-dashboard-ui-design",
      "https://draftscreens.com/templates/frag/screens/map-veto",
      "https://mat.sivert.io/features/map-veto/",
      "https://www.behance.net/gallery/196787763/Playgrid-Esports-Tournament-Platform",
      "https://www.behance.net/gallery/238361683/Stormline-Modern-eSports-Tournament-Platform"
    ]
  },

  "brand_personality": {
    "keywords": ["точный", "быстрый", "соревновательный", "технический", "надежный", "без лишнего шума"],
    "visual_style": {
      "base": "Dark esports control room",
      "layout_principles": [
        "Bento grid для дашборда (статы/очереди/серверы)",
        "F-pattern чтение: слева навигация, сверху контекст, далее плотные списки",
        "Card + table hybrid: карточки для статусов/очередей, таблицы для списков",
        "Sticky action bars для критичных flows (Settings Save Bar, Match actions)"
      ],
      "texture": "Легкий noise overlay уже есть (.noise). Использовать точечно на hero/header и крупных панелях, не на таблицах с текстом."
    }
  },

  "typography": {
    "google_fonts_import": "@import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap');",
    "font_families": {
      "display": "Manrope (Cyrillic supported)",
      "body": "IBM Plex Sans (Cyrillic supported)",
      "mono": "JetBrains Mono (already used; Cyrillic ok for numerics/ids)"
    },
    "notes": [
      "Заменить Space Grotesk (нет кириллицы) на Manrope для заголовков/цифр.",
      "IBM Plex Sans — для плотных таблиц/форм: лучше читается на малых кеглях.",
      "Числа/счёт/коды матчей: использовать Manrope 700/800 или JetBrains Mono для кодов (BO3, M#102)."
    ],
    "type_scale_tokens": {
      "page_title": {"class": "text-2xl font-display font-extrabold tracking-tight", "line_height": "leading-tight"},
      "section_title": {"class": "text-sm font-display font-bold tracking-wide uppercase", "line_height": "leading-5"},
      "card_title": {"class": "text-base font-display font-bold", "line_height": "leading-6"},
      "body": {"class": "text-sm font-body font-normal", "line_height": "leading-6"},
      "label": {"class": "text-xs font-body font-medium tracking-wide text-muted-foreground", "line_height": "leading-5"},
      "overline": {"class": "text-[11px] font-body font-semibold tracking-[0.14em] uppercase text-muted-foreground", "line_height": "leading-4"},
      "numeric_score": {"class": "text-xl font-display font-extrabold tabular-nums", "line_height": "leading-none"},
      "numeric_kpi": {"class": "text-3xl font-display font-extrabold tabular-nums", "line_height": "leading-none"},
      "mono_meta": {"class": "text-[11px] font-mono text-muted-foreground", "line_height": "leading-4"}
    }
  },

  "color_system": {
    "strategy": [
      "Сохраняем dark esports feel и текущую ось black+orange, но делаем поверхности более ‘стальными’ (cool-neutral), чтобы оранжевый был акцентом, а не постоянным шумом.",
      "CT/T — отдельные семантические токены (steel blue vs orange) и всегда дублировать цвет текстом/иконкой (доступность).",
      "Градиенты — только декоративные, максимум 20% viewport (см. правила ниже)."
    ],
    "tokens_hsl": {
      "background": "220 14% 5%",
      "foreground": "30 14% 95%",

      "surface_0": "220 14% 6%",
      "surface_1": "220 14% 9%",
      "surface_2": "220 14% 12%",
      "surface_3": "220 14% 16%",

      "card": "220 14% 9%",
      "card_foreground": "30 14% 95%",

      "border": "220 12% 18%",
      "input": "220 12% 20%",
      "ring": "24 96% 54%",

      "primary": "24 96% 54%",
      "primary_2": "36 100% 60%",
      "primary_foreground": "0 0% 4%",

      "muted": "220 12% 14%",
      "muted_foreground": "220 8% 68%",

      "success": "145 55% 46%",
      "warning": "42 95% 58%",
      "destructive": "0 74% 54%",

      "live": "350 88% 58%",
      "info": "200 90% 60%",

      "ct": "206 38% 64%",
      "t": "30 95% 58%"
    },
    "semantic_usage": {
      "status_pills": {
        "live": "bg-[hsl(var(--live)/0.14)] text-[hsl(var(--live))] border-[hsl(var(--live)/0.35)]",
        "ready": "bg-[hsl(var(--success)/0.14)] text-[hsl(var(--success))] border-[hsl(var(--success)/0.35)]",
        "warning": "bg-[hsl(var(--warning)/0.14)] text-[hsl(var(--warning))] border-[hsl(var(--warning)/0.35)]",
        "error": "bg-[hsl(var(--destructive)/0.14)] text-[hsl(var(--destructive))] border-[hsl(var(--destructive)/0.35)]",
        "neutral": "bg-[hsl(var(--muted))] text-foreground border-border"
      },
      "ct_t_badges": {
        "ct": "bg-[hsl(var(--ct)/0.14)] text-[hsl(var(--ct))] border-[hsl(var(--ct)/0.35)]",
        "t": "bg-[hsl(var(--t)/0.14)] text-[hsl(var(--t))] border-[hsl(var(--t)/0.35)]"
      }
    },
    "allowed_gradients": {
      "hero_header_only": [
        "radial-gradient(900px circle at 0% -30%, hsl(var(--primary) / 0.10), transparent 60%), hsl(var(--surface-1))",
        "radial-gradient(700px circle at 110% -20%, hsl(var(--ct) / 0.10), transparent 55%), hsl(var(--surface-1))"
      ],
      "accent_rule": "Градиенты только на больших декоративных областях (hero/header), не на таблицах/карточках с текстом."
    }
  },

  "design_tokens_css": {
    "instructions": [
      "Обновить /app/frontend/src/index.css: заменить импорт шрифтов и заменить h1/h2/h3 font-family на Manrope.",
      "Сохранить существующие CSS переменные, но можно заменить значения на предложенные выше (cool-neutral surfaces).",
      "НЕ добавлять transition: all."
    ],
    "css_snippet": ":root {\n  --radius: 12px;\n  --shadow-1: 0 1px 0 rgba(255,255,255,0.03) inset, 0 10px 30px rgba(0,0,0,0.25);\n  --shadow-2: 0 1px 0 rgba(255,255,255,0.04) inset, 0 18px 50px rgba(0,0,0,0.35);\n  --focus: 0 0 0 3px hsl(var(--ring) / 0.25);\n}\n\n.font-display { font-family: 'Manrope', 'IBM Plex Sans', system-ui, sans-serif; }\n.font-body { font-family: 'IBM Plex Sans', system-ui, sans-serif; }\n\n/* Prefer tabular numbers for scores */\n.tabular-nums { font-variant-numeric: tabular-nums; }\n"
  },

  "layout_and_grid": {
    "shell": {
      "sidebar": {
        "width": "280px",
        "structure": [
          "Группы навигации: Турнир / Инфраструктура",
          "Активный пункт: левый accent-bar 2px + слегка подсвеченный фон",
          "Внизу: websocket статус + версия/ссылка на диагностику"
        ],
        "classes": "bg-[hsl(var(--surface-0))] border-r border-border"
      },
      "topbar": {
        "height": "56px",
        "elements": [
          "Breadcrumb + название турнира",
          "Ctrl+K Command (shadcn Command) как primary utility",
          "Live websocket indicator (live-dot) + текст статуса"
        ],
        "classes": "bg-[hsl(var(--surface-0))] border-b border-border"
      },
      "page_container": {
        "max_width": "none (desktop tool)",
        "padding": "px-6 py-5",
        "section_spacing": "space-y-6"
      }
    },
    "dashboard": {
      "grid": "12-col CSS grid",
      "pattern": [
        "Row 1: KPI tiles (12 cols) — 4 tiles x 3 cols",
        "Row 2: Draft workflow (7 cols) + Live/Ready queues (5 cols)",
        "Row 3: Servers list (7 cols) + Audit/Needs confirmation (5 cols)",
        "Finished: Podium panel full width"
      ]
    },
    "settings_page": {
      "layout": [
        "Left: section nav (sticky) 260px",
        "Right: content column 1fr with panels",
        "Sticky Save Bar bottom: shows dirty state + Save/Reset"
      ],
      "sticky_save_bar": {
        "height": "64px",
        "classes": "fixed bottom-0 left-[280px] right-0 bg-[hsl(var(--surface-0))] border-t border-border px-6 flex items-center justify-between"
      }
    },
    "match_page": {
      "layout": [
        "Top: Scoreboard header (full width)",
        "Below: Stepper row (Вето → Сервер → Игра → Результат)",
        "Main: 2-column split: left (veto/series) 7 cols, right (server/rosters/actions) 5 cols",
        "Critical banners (MatchZy pending result) pinned near top of content"
      ]
    }
  },

  "components": {
    "component_path": {
      "button": "/app/frontend/src/components/ui/button.jsx",
      "badge": "/app/frontend/src/components/ui/badge.jsx",
      "card": "/app/frontend/src/components/ui/card.jsx",
      "tabs": "/app/frontend/src/components/ui/tabs.jsx",
      "table": "/app/frontend/src/components/ui/table.jsx",
      "dialog": "/app/frontend/src/components/ui/dialog.jsx",
      "alert": "/app/frontend/src/components/ui/alert.jsx",
      "alert_dialog": "/app/frontend/src/components/ui/alert-dialog.jsx",
      "command": "/app/frontend/src/components/ui/command.jsx",
      "select": "/app/frontend/src/components/ui/select.jsx",
      "toggle_group": "/app/frontend/src/components/ui/toggle-group.jsx",
      "switch": "/app/frontend/src/components/ui/switch.jsx",
      "checkbox": "/app/frontend/src/components/ui/checkbox.jsx",
      "calendar": "/app/frontend/src/components/ui/calendar.jsx",
      "scroll_area": "/app/frontend/src/components/ui/scroll-area.jsx",
      "resizable": "/app/frontend/src/components/ui/resizable.jsx",
      "sonner": "/app/frontend/src/components/ui/sonner.jsx"
    },

    "panel_system": {
      "base_panel": {
        "purpose": "Единый контейнер для секций/виджетов",
        "classes": "panel surface-1",
        "header_pattern": "flex items-start justify-between gap-4 pb-3 border-b border-border",
        "body_pattern": "pt-4",
        "footer_pattern": "pt-4 border-t border-border"
      },
      "section_header": {
        "left": "title + description",
        "right": "actions (buttons/segmented/tabs)",
        "title_class": "text-sm font-display font-bold tracking-wide uppercase",
        "desc_class": "text-sm text-muted-foreground"
      }
    },

    "buttons": {
      "style": "Professional / esports control",
      "tokens": {
        "radius": "rounded-[12px]",
        "height_md": "h-10",
        "height_sm": "h-9",
        "padding_md": "px-4",
        "padding_sm": "px-3",
        "press": "active:scale-[0.98]",
        "transition": "transition-colors duration-150"
      },
      "variants": {
        "primary": "bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] hover:bg-[hsl(var(--primary)/0.92)]",
        "secondary": "bg-[hsl(var(--surface-2))] text-foreground hover:bg-[hsl(var(--surface-3))]",
        "ghost": "bg-transparent hover:bg-[hsl(var(--surface-2))]",
        "danger": "bg-[hsl(var(--destructive))] text-[hsl(var(--destructive-foreground))] hover:bg-[hsl(var(--destructive)/0.92)]"
      },
      "focus": "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-0",
      "data_testid_rule": "Каждая кнопка действия: data-testid=\"<domain>-<action>-button\" (kebab-case). Существующие не менять."
    },

    "forms": {
      "field_layout": [
        "Label сверху (text-xs), input full width",
        "Helper/error text под полем (text-xs)",
        "Для плотных форм: 2-col grid внутри панели"
      ],
      "segmented_controls": {
        "use": "toggle-group (single) для выбора формата single/double, BO, side",
        "classes": "bg-[hsl(var(--surface-2))] p-1 rounded-xl"
      }
    },

    "tables_and_lists": {
      "table_density": {
        "row_height": "44px",
        "header": "text-[11px] uppercase tracking-[0.14em] text-muted-foreground",
        "hover": "hover:bg-[hsl(var(--surface-2))]",
        "selected": "data-[state=selected]:bg-[hsl(var(--surface-2))]"
      },
      "row_actions": "Использовать dropdown-menu или context-menu для вторичных действий; primary action — отдельной кнопкой в строке."
    },

    "status_pills": {
      "component": "Badge",
      "rules": [
        "Всегда текст + цвет (не только цвет)",
        "Для LIVE добавить live-dot слева"
      ]
    },

    "stat_tiles": {
      "pattern": [
        "Card with: overline label + big number + delta/meta",
        "Clickable tiles должны иметь hover + focus ring"
      ],
      "classes": "panel p-4"
    },

    "stepper": {
      "match_workflow": {
        "steps": ["Вето", "Сервер", "Игра", "Результат"],
        "visual": "Tabs-like segmented stepper with clear current step + completed check",
        "component": "Tabs or ToggleGroup",
        "micro_interaction": "On step change: subtle slide/fade (framer-motion)"
      }
    },

    "map_veto_tiles": {
      "tile": {
        "structure": [
          "AspectRatio 16/9 thumbnail",
          "Bottom overlay: map name + state chip",
          "Top-right: action icon (ban/pick/decider)"
        ],
        "states": {
          "available": "border-border bg-[hsl(var(--surface-1))]",
          "hover": "hover:border-[hsl(var(--primary)/0.6)] hover:bg-[hsl(var(--surface-2))]",
          "banned": "opacity-60 grayscale border-[hsl(var(--destructive)/0.35)]",
          "picked": "border-[hsl(var(--success)/0.45)]",
          "decider": "border-[hsl(var(--warning)/0.55)] shadow-[0_0_0_3px_hsl(var(--warning)/0.12)]"
        }
      },
      "timer": "Use Progress + mono timer label; warning color when < 10s"
    },

    "team_emblem_and_player_avatar": {
      "requirements": [
        "~16 team emblems: shield/hex/circle/diamond frames + vivid gradients + simple glyph",
        "~16 player avatars: round frames + vivid gradients + glyph",
        "Offline: inline SVG React components in .js",
        "Selectable grid picker with preview + name",
        "Upload own logo remains supported"
      ],
      "implementation_guidance": {
        "file_paths": [
          "/app/frontend/src/components/emblems/TeamEmblems.js",
          "/app/frontend/src/components/avatars/PlayerAvatars.js",
          "/app/frontend/src/components/pickers/EmblemPicker.js",
          "/app/frontend/src/components/pickers/AvatarPicker.js"
        ],
        "api_shape": "export const TEAM_EMBLEMS = [{ id, name, Svg }]; export const PLAYER_AVATARS = [{ id, name, Svg }];",
        "svg_rules": [
          "Use viewBox=\"0 0 64 64\"",
          "Use <defs><linearGradient/></defs> with 2-3 light-to-mid vivid stops (no dark saturated gradients covering large UI areas; these are small icons but acceptable because they are not UI gradients—still keep readable)",
          "Add subtle inner stroke: stroke=\"rgba(255,255,255,0.18)\"",
          "Glyph: simple path (bolt, crown, crosshair, star, claw, wing, skull-lite, chevron)"
        ],
        "picker_ui": {
          "grid": "grid grid-cols-4 gap-3",
          "tile": "rounded-xl border border-border bg-[hsl(var(--surface-1))] hover:bg-[hsl(var(--surface-2))] transition-colors",
          "selected": "ring-2 ring-[hsl(var(--ring))]",
          "data_testid": "emblem-picker-item-<id> / avatar-picker-item-<id>"
        }
      }
    }
  },

  "motion_and_microinteractions": {
    "library": "framer-motion (already in stack)",
    "principles": [
      "Motion = feedback, not decoration. 120–180ms for hover/press; 180–240ms for panel transitions.",
      "No layout jank: animate opacity/translateY small values (6–10px).",
      "Live states: pulse only on tiny dot (already .live-dot)."
    ],
    "patterns": {
      "panel_enter": "initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}",
      "list_reorder": "Use layout prop for bracket seeding drag list; keep spring stiffness moderate",
      "button_press": "whileTap={{ scale: 0.98 }}"
    }
  },

  "accessibility": {
    "rules": [
      "WCAG AA contrast: muted text only for secondary meta; never for primary values.",
      "Focus visible ring on all interactive elements.",
      "Color is never the only indicator: add icons/text labels for statuses and CT/T.",
      "Respect prefers-reduced-motion (already in index.css)."
    ]
  },

  "page_specific_blueprints": {
    "tournaments_list": {
      "cards": [
        "Card header: tournament name + format chips",
        "Body: quick stats (teams, matches, status)",
        "Footer: primary CTA ‘Открыть’ + secondary ‘Архивировать’ in dropdown"
      ],
      "create_dialog": [
        "Use Dialog + Form",
        "Format selection via ToggleGroup",
        "Import JSON as secondary action with clear warning Alert"
      ]
    },

    "teams": {
      "table": [
        "Columns: Seed, Emblem+Tag, Players count, Captain, Status, Actions",
        "Row left: emblem 28–32px + tag bold",
        "Inline quick edit: open dialog"
      ],
      "team_editor": [
        "Tabs: ‘Основное’ / ‘Состав’ / ‘Импорт’",
        "Emblem picker grid + upload button",
        "Roster editor: table-like rows with Avatar picker, nickname, SteamID64 (mono), role select"
      ]
    },

    "bracket": {
      "zoom": "Use existing zoom; add mini HUD: zoom %, reset, fit",
      "match_card": {
        "density": [
          "Top meta: match code (mono) + BO + status pill",
          "Two team rows: emblem + seed chip + name + score",
          "Right side: server chip + quick open"
        ],
        "states": {
          "live": "border-[hsl(var(--live)/0.45)] shadow-[0_0_0_3px_hsl(var(--live)/0.10)]",
          "ready": "border-[hsl(var(--success)/0.35)]",
          "disputed": "border-[hsl(var(--warning)/0.45)]"
        }
      }
    },

    "match_control_center": {
      "scoreboard_header": [
        "Left team block + right team block symmetrical",
        "Center: series score big + map score smaller",
        "Always show LIVE pill when websocket says live"
      ],
      "pending_result_banner": "Use Alert with destructive/warning styling + 3 actions: Подтвердить / Исправить / Скрыть",
      "veto_panel": [
        "Map grid 4 cols",
        "Right rail: action log (who banned/picked) + timer",
        "Side selection step uses ToggleGroup with CT/T chips"
      ],
      "server_panel": [
        "Primary actions as big buttons: Запустить (MatchZy), Пауза, Снять паузу",
        "Secondary actions in dropdown: kick bots, restart round",
        "RCON console in ScrollArea with monospace"
      ]
    },

    "servers": {
      "tiles": [
        "Tile header: server name + status dot",
        "Body: map, players, latency",
        "Footer: quick actions"
      ],
      "detail": [
        "Split: left console, right quick actions + presets + backups",
        "Console: fixed height, ScrollArea, monospace"
      ]
    }
  },

  "image_urls": {
    "note": "Внешние изображения для эмблем/аватаров НЕ используем (offline). Для карт CS2 использовать локальные ассеты/существующие thumbnails. Если нужно — хранить в /public/maps/*.jpg и ссылаться относительными путями.",
    "categories": [
      {
        "category": "map_thumbnails",
        "description": "CS2 карты (16:9) — локальные изображения для veto tiles",
        "examples": ["/maps/mirage.jpg", "/maps/inferno.jpg", "/maps/nuke.jpg", "/maps/ancient.jpg", "/maps/anubis.jpg", "/maps/vertigo.jpg", "/maps/dust2.jpg"]
      }
    ]
  },

  "libraries_and_integrations": {
    "framer_motion": {
      "use_cases": ["panel enter", "stepper transitions", "drag reorder feedback"],
      "note": "Уже в проекте. Не добавлять тяжелые анимации на таблицы."
    },
    "recharts": {
      "use_cases": ["Dashboard KPI trends", "server load mini charts"],
      "install": "npm i recharts",
      "guidance": "Use muted gridlines (border token), highlight series with primary/ct colors. Add empty state skeleton."
    }
  },

  "instructions_to_main_agent": [
    "1) Обновить index.css: заменить Google Fonts import на Manrope + IBM Plex Sans; заменить display font mapping (убрать Space Grotesk).",
    "2) Обновить :root color tokens на предложенные cool-neutral surfaces (сохранить primary orange и ct/t).",
    "3) Ввести утилиты классов для заголовков/лейблов согласно type_scale_tokens и использовать их в ключевых местах (page headers, panel headers, tables).",
    "4) Везде где добавляются новые интерактивные элементы — добавлять data-testid (kebab-case). Существующие data-testid НЕ менять.",
    "5) Реализовать offline SVG наборы эмблем/аватаров как отдельные .js модули и подключить в Team editor / Player editor picker.",
    "6) Settings page: сделать левую sticky навигацию по секциям + sticky save bar снизу с dirty state.",
    "7) Match page: добавить stepper (Вето/Сервер/Игра/Результат) и привести панели к единому panel system (без прозрачности)."
  ],

  "general_ui_ux_design_guidelines_appendix": "<General UI UX Design Guidelines>\n    - You must **not** apply universal transition. Eg: `transition: all`. This results in breaking transforms. Always add transitions for specific interactive elements like button, input excluding transforms\n    - You must **not** center align the app container, ie do not add `.App { text-align: center; }` in the css file. This disrupts the human natural reading flow of text\n   - NEVER: use AI assistant Emoji characters like`🤖🧠💭💡🔮🎯📚🎭🎬🎪🎉🎊🎁🎀🎂🍰🎈🎨🎰💰💵💳🏦💎🪙💸🤑📊📈📉💹🔢🏆🥇 etc for icons. Always use **FontAwesome cdn** or **lucid-react** library already installed in the package.json\n\n **GRADIENT RESTRICTION RULE**\nNEVER use dark/saturated gradient combos (e.g., purple/pink) on any UI element.  Prohibited gradients: blue-500 to purple 600, purple 500 to pink-500, green-500 to blue-500, red to pink etc\nNEVER use dark gradients for logo, testimonial, footer etc\nNEVER let gradients cover more than 20% of the viewport.\nNEVER apply gradients to text-heavy content or reading areas.\nNEVER use gradients on small UI elements (<100px width).\nNEVER stack multiple gradient layers in the same viewport.\n\n**ENFORCEMENT RULE:**\n    • Id gradient area exceeds 20% of viewport OR affects readability, **THEN** use solid colors\n\n**How and where to use:**\n   • Section backgrounds (not content backgrounds)\n   • Hero section header content. Eg: dark to light to dark color\n   • Decorative overlays and accent elements only\n   • Hero section with 2-3 mild color\n   • Gradients creation can be done for any angle say horizontal, vertical or diagonal\n\n- For AI chat, voice application, **do not use purple color. Use color like light green, ocean blue, peach orange etc**\n\n</Font Guidelines>\n\n- Every interaction needs micro-animations - hover states, transitions, parallax effects, and entrance animations. Static = dead. \n   \n- Use 2-3x more spacing than feels comfortable. Cramped designs look cheap.\n\n- Subtle grain textures, noise overlays, custom cursors, selection states, and loading animations: separates good from extraordinary.\n   \n- Before generating UI, infer the visual style from the problem statement (palette, contrast, mood, motion) and immediately instantiate it by setting global design tokens (primary, secondary/accent, background, foreground, ring, state colors), rather than relying on any library defaults. Don't make the background dark as a default step, always understand problem first and define colors accordingly\n    Eg: - if it implies playful/energetic, choose a colorful scheme\n           - if it implies monochrome/minimal, choose a black–white/neutral scheme\n\n**Component Reuse:**\n\t- Prioritize using pre-existing components from src/components/ui when applicable\n\t- Create new components that match the style and conventions of existing components when needed\n\t- Examine existing components to understand the project's component patterns before creating new ones\n\n**IMPORTANT**: Do not use HTML based component like dropdown, calendar, toast etc. You **MUST** always use `/app/frontend/src/components/ui/ ` only as a primary components as these are modern and stylish component\n\n**Best Practices:**\n\t- Use Shadcn/UI as the primary component library for consistency and accessibility\n\t- Import path: ./components/[component-name]\n\n**Export Conventions:**\n\t- Components MUST use named exports (export const ComponentName = ...)\n\t- Pages MUST use default exports (export default function PageName() {...})\n\n**Toasts:**\n  - Use `sonner` for toasts\"\n  - Sonner component are located in `/app/src/components/ui/sonner.tsx`\n\nUse 2–4 color gradients, subtle textures/noise overlays, or CSS-based noise to avoid flat visuals.\n</General UI UX Design Guidelines>"
}
