{
  "brand": {
    "name": "CS2 Tournament Admin Panel (Local)",
    "personality": [
      "tactical",
      "high-contrast",
      "data-dense",
      "fast-to-operate",
      "desktop-first (1920px+)"
    ],
    "language": {
      "ui": "ru-RU",
      "keep_terms": ["Pick", "Ban", "CT", "T", "BO1", "BO3", "BO5", "RCON", "MatchZy", "OBS"],
      "tone": "короткие, командные формулировки; минимум воды"
    },
    "north_star": "Организатор должен управлять турниром и серверами без лишних кликов: Ctrl+K, горячие клавиши, плотная сетка, предсказуемые модалки и undo."
  },

  "layout": {
    "viewport": {
      "target": "desktop-only",
      "min_width": 1920,
      "max_content_width": 1760,
      "safe_gutters_px": 24
    },
    "grid": {
      "base_unit_px": 8,
      "page_padding": "px-6 2xl:px-8",
      "content_max": "max-w-[1760px]",
      "columns": {
        "main_shell": "[sidebar_280px] [content_1fr]",
        "tournament_dashboard": "grid grid-cols-12 gap-6",
        "server_tiles": "grid grid-cols-12 gap-4",
        "map_veto": "grid grid-cols-12 gap-4"
      }
    },
    "app_shell": {
      "structure": [
        "Left sidebar (fixed, 280px)",
        "Top bar (sticky inside content)",
        "Main content (scroll)",
        "Right inspector (optional, resizable)"
      ],
      "sidebar": {
        "width": "w-[280px]",
        "style": "bg-[hsl(var(--surface-1))] border-r border-[hsl(var(--border))]",
        "nav_items": [
          "Турниры",
          "Дашборд",
          "Команды",
          "Сетка",
          "Матчи",
          "Серверы",
          "Пресеты",
          "Журнал",
          "Оверлеи"
        ],
        "micro": "hover подсветка + тонкая CT/T линия слева у активного пункта"
      },
      "topbar": {
        "height": "h-14",
        "left": "Breadcrumb + название турнира + статус",
        "right": "Search/Ctrl+K, быстрые действия, индикатор вебхука MatchZy",
        "style": "bg-[hsl(var(--surface-0)/0.6)] backdrop-blur supports-[backdrop-filter]:bg-[hsl(var(--surface-0)/0.4)] border-b border-[hsl(var(--border))]"
      }
    }
  },

  "typography": {
    "fonts": {
      "display": {
        "family": "Space Grotesk",
        "usage": "заголовки, названия страниц, крупные цифры"
      },
      "body": {
        "family": "Inter",
        "usage": "таблицы, формы, описания"
      },
      "mono": {
        "family": "JetBrains Mono",
        "usage": "SteamID64, RCON-консоль, таймеры, счёт"
      },
      "google_fonts_import": "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;600&family=Space+Grotesk:wght@500;600;700&display=swap');"
    },
    "scale": {
      "h1": "text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight",
      "h2": "text-base md:text-lg text-muted-foreground",
      "section_title": "text-lg font-semibold",
      "card_title": "text-base font-semibold",
      "body": "text-sm leading-6",
      "small": "text-xs text-muted-foreground",
      "mono": "font-mono text-xs"
    },
    "numeric_stability": "Все динамические числа (таймер, счёт, пинг) — font-mono + tabular-nums (Tailwind: tabular-nums)."
  },

  "color_system": {
    "mode": "dark-only",
    "semantic_tokens_hsl": {
      "background": "220 18% 6%",
      "foreground": "210 20% 96%",

      "surface-0": "220 18% 8%",
      "surface-1": "220 16% 10%",
      "surface-2": "220 14% 13%",

      "card": "220 16% 10%",
      "card-foreground": "210 20% 96%",

      "muted": "220 14% 13%",
      "muted-foreground": "215 14% 70%",

      "border": "220 12% 18%",
      "input": "220 12% 18%",
      "ring": "205 90% 62%",

      "primary": "205 90% 62%",
      "primary-foreground": "220 18% 8%",

      "accent": "38 92% 58%",
      "accent-foreground": "220 18% 8%",

      "destructive": "0 78% 56%",
      "destructive-foreground": "210 20% 96%",

      "success": "150 70% 45%",
      "warning": "38 92% 58%",
      "info": "205 90% 62%"
    },
    "team_accents": {
      "ct_blue": "#5E98D9",
      "t_orange": "#D4A74A",
      "usage": "CT/T бейджи, подсветка активного хода в veto, тонкие линии/глоу вокруг выбранных карт"
    },
    "allowed_gradients": {
      "rule": "Градиенты только как декоративный фон секции/хедера (<=20% viewport), не на текстовых блоках и не на мелких элементах.",
      "hero_header_bg": "radial-gradient(1200px circle at 20% 0%, rgba(94,152,217,0.18), transparent 55%), radial-gradient(900px circle at 80% 10%, rgba(212,167,74,0.14), transparent 60%)",
      "map_card_overlay": "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.55) 70%, rgba(0,0,0,0.75) 100%)"
    },
    "texture": {
      "noise_overlay_css": ".noise::before{content:'';position:absolute;inset:0;background-image:url('data:image/svg+xml;utf8,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"120\" height=\"120\"><filter id=\"n\"><feTurbulence type=\"fractalNoise\" baseFrequency=\"0.8\" numOctaves=\"3\" stitchTiles=\"stitch\"/></filter><rect width=\"120\" height=\"120\" filter=\"url(%23n)\" opacity=\"0.08\"/></svg>');mix-blend-mode:overlay;pointer-events:none;border-radius:inherit;}"
    }
  },

  "design_tokens": {
    "css_custom_properties": {
      "note": "Переписать :root/.dark в /app/frontend/src/index.css под эти значения (HSL).",
      "radius": {
        "--radius": "10px",
        "--radius-sm": "8px",
        "--radius-lg": "14px"
      },
      "shadow": {
        "--shadow-1": "0 1px 0 rgba(255,255,255,0.04), 0 10px 30px rgba(0,0,0,0.35)",
        "--shadow-2": "0 1px 0 rgba(255,255,255,0.06), 0 18px 50px rgba(0,0,0,0.45)"
      },
      "focus": {
        "--focus-ring": "0 0 0 2px hsl(var(--ring) / 0.35), 0 0 0 1px hsl(var(--ring))"
      }
    }
  },

  "components": {
    "component_path": {
      "shell": [
        "/app/frontend/src/components/ui/resizable.jsx",
        "/app/frontend/src/components/ui/scroll-area.jsx",
        "/app/frontend/src/components/ui/separator.jsx",
        "/app/frontend/src/components/ui/breadcrumb.jsx"
      ],
      "navigation": [
        "/app/frontend/src/components/ui/navigation-menu.jsx",
        "/app/frontend/src/components/ui/command.jsx",
        "/app/frontend/src/components/ui/tooltip.jsx",
        "/app/frontend/src/components/ui/menubar.jsx"
      ],
      "data_display": [
        "/app/frontend/src/components/ui/card.jsx",
        "/app/frontend/src/components/ui/badge.jsx",
        "/app/frontend/src/components/ui/table.jsx",
        "/app/frontend/src/components/ui/tabs.jsx",
        "/app/frontend/src/components/ui/progress.jsx",
        "/app/frontend/src/components/ui/skeleton.jsx"
      ],
      "forms": [
        "/app/frontend/src/components/ui/dialog.jsx",
        "/app/frontend/src/components/ui/drawer.jsx",
        "/app/frontend/src/components/ui/input.jsx",
        "/app/frontend/src/components/ui/textarea.jsx",
        "/app/frontend/src/components/ui/select.jsx",
        "/app/frontend/src/components/ui/checkbox.jsx",
        "/app/frontend/src/components/ui/radio-group.jsx",
        "/app/frontend/src/components/ui/switch.jsx",
        "/app/frontend/src/components/ui/calendar.jsx"
      ],
      "confirmations": [
        "/app/frontend/src/components/ui/alert-dialog.jsx",
        "/app/frontend/src/components/ui/sonner.jsx"
      ]
    },

    "buttons": {
      "style": "Professional / Tactical (medium radius, strong focus ring, clear states)",
      "variants": {
        "primary": "bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] hover:bg-[hsl(var(--primary)/0.9)]",
        "secondary": "bg-[hsl(var(--surface-2))] text-foreground hover:bg-[hsl(var(--surface-2)/0.85)] border border-[hsl(var(--border))]",
        "ghost": "bg-transparent hover:bg-[hsl(var(--surface-2)/0.6)]",
        "danger": "bg-[hsl(var(--destructive))] text-[hsl(var(--destructive-foreground))] hover:bg-[hsl(var(--destructive)/0.9)]"
      },
      "sizes": {
        "sm": "h-8 px-3 text-xs",
        "md": "h-9 px-4 text-sm",
        "lg": "h-10 px-5 text-sm"
      },
      "motion": {
        "hover": "transition-colors duration-150; optional: hover:translate-y-[-1px] (NO transition-all)",
        "press": "active:translate-y-0 active:scale-[0.99]"
      },
      "hold_to_confirm": {
        "pattern": "Для опасных RCON действий: кнопка с прогресс-оверлеем (Progress) + удержание 900–1200ms.",
        "implementation_hint_js": "onPointerDown -> start timer + setProgress via requestAnimationFrame; onPointerUp/Leave -> cancel + reset; onComplete -> execute action + toast."
      }
    },

    "tables": {
      "teams_players": {
        "pattern": "Таблица с закреплённой шапкой + быстрый поиск + bulk actions.",
        "density": "text-xs/ text-sm, row height 44px",
        "must_have": [
          "column: Team logo (Avatar)",
          "Team name",
          "Players count",
          "SteamID64 (mono)",
          "Actions (kebab menu)"
        ],
        "import": {
          "ui": "Dialog с Tabs: CSV Upload / Paste",
          "components": ["dialog", "tabs", "textarea", "input"],
          "data-testid_examples": [
            "teams-import-open-button",
            "teams-import-csv-input",
            "teams-import-paste-textarea",
            "teams-import-submit-button"
          ]
        }
      }
    },

    "bracket": {
      "visual": {
        "style": "CS2 Premier-like panels: тёмные карточки матчей, тонкие линии, яркие CT/T акценты только на активных/выбранных элементах.",
        "match_card": {
          "size": "w-[320px] min-h-[120px]",
          "content": [
            "Round label + BOx",
            "Team A / Team B rows with score",
            "Server badge",
            "Status pill (LIVE/READY/DONE)"
          ],
          "states": {
            "hover": "border-color -> ring/primary 30% + subtle lift",
            "selected": "ring-2 ring-[hsl(var(--ring)/0.6)]",
            "locked_slot": "small lock icon + muted border"
          }
        },
        "zoom_pan": "Обязательны: zoom (Ctrl+wheel), pan (Space+drag), fit-to-screen button."
      },
      "editing": {
        "drag_drop_seeding": "Drag&drop слотов с ghost preview; при drop — открывать Dialog 'Предпросмотр каскада' с diff и кнопками Undo/Apply.",
        "swap_slots": "ContextMenu на слоте: Swap, Fix slot, Clear, Set BYE.",
        "undo": "Локальный стек изменений (10–30 шагов) + toast 'Отменено' с action 'Вернуть'."
      },
      "library_suggestion": {
        "preferred": "Custom (SVG lines + absolute positioned cards) OR reactflow for edges",
        "optional": {
          "reactflow": {
            "install": "npm i reactflow",
            "why": "быстрое построение графа, pan/zoom, кастомные nodes",
            "note": "Desktop-only — можно позволить heavier UI"
          }
        }
      }
    },

    "map_veto": {
      "layout": {
        "header": "Слева Team A, справа Team B, по центру таймер + стадия (Pick/Ban) + coin toss.",
        "map_grid": "12-col grid: карты 3x2 или 4x2 (в зависимости от пула), крупные 16:9 tiles",
        "side_pick": "После выбора карты — модалка выбора стороны CT/T (RadioGroup)"
      },
      "map_card": {
        "style": "AspectRatio 16/9 + overlay gradient + map name + small tags (Pick/Ban/Decider)",
        "no_external_images": "По умолчанию использовать стилизованные фоновые градиенты + тонкий шум + контур карты (SVG placeholder). Опционально: локальные ассеты в /public/maps/*.jpg",
        "states": {
          "idle": "border border-[hsl(var(--border))]",
          "hover": "ring-1 ring-[hsl(var(--ring)/0.35)]",
          "picked_ct": "outline 2px solid CT blue + glow",
          "picked_t": "outline 2px solid T orange + glow",
          "banned": "desaturate + diagonal hatch overlay + label 'Ban'"
        }
      },
      "timer": {
        "style": "font-mono tabular-nums text-2xl",
        "warning": "<10s -> warning color + subtle pulse (framer-motion)"
      }
    },

    "servers_rcon": {
      "server_tiles": {
        "grid": "grid-cols-12 gap-4; tile spans: col-span-4 (3 per row on 1920px)",
        "tile": {
          "content": [
            "Server name + region",
            "Status dot (online/offline/match/live)",
            "Players/bots",
            "Map",
            "Ping",
            "Quick actions row"
          ],
          "quick_actions": [
            "Kick bots",
            "Restart",
            "Warmup",
            "Knife",
            "Pause/Unpause",
            "Change map",
            "Rollback round (from backups)",
            "Say",
            "Record demo"
          ],
          "danger_actions": "Restart/Rollback/Change map — hold-to-confirm"
        }
      },
      "rcon_console": {
        "layout": "Split view: left presets + backups list; right console output + input pinned bottom",
        "console": {
          "style": "bg-[hsl(var(--surface-0))] border border-[hsl(var(--border))] rounded-[var(--radius-lg)] font-mono text-xs",
          "features": [
            "history (↑/↓)",
            "autocomplete for presets",
            "copy last output",
            "multi-server broadcast"
          ]
        },
        "command_palette": {
          "trigger": "Ctrl+K",
          "component": "shadcn Command",
          "groups": [
            "Навигация",
            "Матчи",
            "Серверы",
            "RCON быстрые команды",
            "Оверлеи"
          ],
          "data-testid": "command-palette-input"
        }
      }
    },

    "match_card_page": {
      "sections": [
        "Header: команды + статус + BOx + кнопка 'Открыть оверлей'",
        "Veto panel (Premier-style)",
        "Series maps list with per-map score",
        "Server assignment + one-click MatchZy start",
        "Live score feed (webhook) + confirm result"
      ],
      "confirm_result": {
        "pattern": "AlertDialog с summary + checkbox 'Подтверждаю' + primary button",
        "after": "toast + автопродвижение сетки + highlight next match"
      }
    },

    "audit_log": {
      "pattern": "Table + filters (user/action/module) + time range (Calendar) + export JSON",
      "row": "timestamp (mono), action, entity, diff preview (HoverCard)"
    },

    "overlays_obs": {
      "routes": ["/overlay/bracket", "/overlay/veto/:id", "/overlay/match/:id"],
      "requirements": {
        "background": "transparent-friendly (use rgba surfaces only where needed)",
        "typography": "bigger, fewer details, high contrast",
        "motion": "subtle entrance only; avoid constant animations"
      },
      "implementation": {
        "css": "body { background: transparent; } .overlay-surface { background: rgba(10,12,16,0.55); backdrop-filter: blur(10px); }",
        "data-testid": "overlay-root"
      }
    }
  },

  "motion": {
    "library": "framer-motion",
    "principles": [
      "Fast UI: 120–180ms for hover, 180–240ms for dialogs",
      "Use opacity + translateY small values (4–8px)",
      "No continuous looping except timer warning pulse"
    ],
    "recipes": {
      "card_hover": "whileHover={{ y: -2 }} transition={{ duration: 0.15 }}",
      "dialog_enter": "initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}",
      "danger_hold": "progress fill animation tied to pointer hold"
    }
  },

  "accessibility": {
    "focus": "Все интерактивные элементы: видимый focus ring (box-shadow var(--focus-ring)).",
    "contrast": "Текст на surface-1/2 должен быть >= WCAG AA; muted только для второстепенного.",
    "keyboard": {
      "must_have": [
        "Ctrl+K command palette",
        "Esc closes dialogs",
        "Enter confirms primary",
        "Arrow navigation in Command and menus",
        "Bracket: keyboard nudge selected slot (optional)"
      ]
    },
    "reduced_motion": "Respect prefers-reduced-motion: disable pulses and large transitions."
  },

  "data_testid": {
    "rule": "Все интерактивные и ключевые инфо элементы обязаны иметь data-testid (kebab-case, по роли).",
    "examples": {
      "sidebar": "sidebar-nav-tournaments-link",
      "create_tournament": "tournament-create-submit-button",
      "team_row_action": "teams-table-row-actions-button",
      "bracket_match_card": "bracket-match-card",
      "veto_map_tile": "veto-map-tile",
      "rcon_send": "rcon-send-command-button",
      "danger_restart": "server-restart-hold-button",
      "confirm_result": "match-confirm-result-button"
    }
  },

  "images": {
    "image_urls": {
      "policy": "Избегать внешних CDN для карт. Использовать локальные ассеты или стилизованные градиенты.",
      "map_thumbnails": {
        "category": "local_assets",
        "description": "Опционально добавить стабильные изображения карт в /public/maps/*.jpg (например, de_mirage.jpg). Если нет — использовать градиентные карточки с названием."
      },
      "team_logos": {
        "category": "user_upload",
        "description": "Лого команд загружаются пользователем; отображать через Avatar + fallback initials."
      }
    }
  },

  "instructions_to_main_agent": [
    "Обновить /app/frontend/src/index.css: заменить токены :root/.dark на предложенные semantic_tokens_hsl; включить dark по умолчанию (class 'dark' на html/body/root).",
    "Удалить/не использовать центрирование из App.css (не добавлять .App { text-align:center }). App.css можно минимизировать или убрать демо-стили CRA.",
    "Подключить Google Fonts import (Inter, Space Grotesk, JetBrains Mono) в index.css и настроить Tailwind fontFamily (если есть tailwind.config).",
    "Сделать AppShell: Sidebar (fixed) + Topbar (sticky) + ScrollArea для контента. Desktop-only: можно фиксировать ширины и использовать max-w-[1760px].",
    "Command Palette: использовать shadcn Command (components/ui/command.jsx). Глобальный хоткей Ctrl+K. Команды должны включать навигацию и RCON actions.",
    "Map Veto: реализовать крупные 16:9 tiles (AspectRatio) с overlay gradient и CT/T подсветкой. Таймер — mono + tabular-nums.",
    "Bracket: реализовать zoom/pan + drag&drop посев + preview cascade modal + undo stack. Для линий: SVG overlay или reactflow.",
    "RCON: плитки серверов + детальная консоль. Опасные действия — hold-to-confirm. История команд и вывод — ScrollArea.",
    "OBS overlays: отдельные маршруты с прозрачным фоном; использовать overlay-surface классы только под текстом.",
    "Везде проставлять data-testid на кнопки/инпуты/меню/ключевые статусы."
  ],

  "general_ui_ux_design_guidelines_appendix": "<General UI UX Design Guidelines>  \n    - You must **not** apply universal transition. Eg: `transition: all`. This results in breaking transforms. Always add transitions for specific interactive elements like button, input excluding transforms\n    - You must **not** center align the app container, ie do not add `.App { text-align: center; }` in the css file. This disrupts the human natural reading flow of text\n   - NEVER: use AI assistant Emoji characters like`🤖🧠💭💡🔮🎯📚🎭🎬🎪🎉🎊🎁🎀🎂🍰🎈🎨🎰💰💵💳🏦💎🪙💸🤑📊📈📉💹🔢🏆🥇 etc for icons. Always use **FontAwesome cdn** or **lucid-react** library already installed in the package.json\n\n **GRADIENT RESTRICTION RULE**\nNEVER use dark/saturated gradient combos (e.g., purple/pink) on any UI element.  Prohibited gradients: blue-500 to purple 600, purple 500 to pink-500, green-500 to blue-500, red to pink etc\nNEVER use dark gradients for logo, testimonial, footer etc\nNEVER let gradients cover more than 20% of the viewport.\nNEVER apply gradients to text-heavy content or reading areas.\nNEVER use gradients on small UI elements (<100px width).\nNEVER stack multiple gradient layers in the same viewport.\n\n**ENFORCEMENT RULE:**\n    • Id gradient area exceeds 20% of viewport OR affects readability, **THEN** use solid colors\n\n**How and where to use:**\n   • Section backgrounds (not content backgrounds)\n   • Hero section header content. Eg: dark to light to dark color\n   • Decorative overlays and accent elements only\n   • Hero section with 2-3 mild color\n   • Gradients creation can be done for any angle say horizontal, vertical or diagonal\n\n- For AI chat, voice application, **do not use purple color. Use color like light green, ocean blue, peach orange etc**\n\n</Font Guidelines>\n\n- Every interaction needs micro-animations - hover states, transitions, parallax effects, and entrance animations. Static = dead. \n   \n- Use 2-3x more spacing than feels comfortable. Cramped designs look cheap.\n\n- Subtle grain textures, noise overlays, custom cursors, selection states, and loading animations: separates good from extraordinary.\n   \n- Before generating UI, infer the visual style from the problem statement (palette, contrast, mood, motion) and immediately instantiate it by setting global design tokens (primary, secondary/accent, background, foreground, ring, state colors), rather than relying on any library defaults. Don't make the background dark as a default step, always understand problem first and define colors accordingly\n    Eg: - if it implies playful/energetic, choose a colorful scheme\n           - if it implies monochrome/minimal, choose a black–white/neutral scheme\n\n**Component Reuse:**\n\t- Prioritize using pre-existing components from src/components/ui when applicable\n\t- Create new components that match the style and conventions of existing components when needed\n\t- Examine existing components to understand the project's component patterns before creating new ones\n\n**IMPORTANT**: Do not use HTML based component like dropdown, calendar, toast etc. You **MUST** always use `/app/frontend/src/components/ui/ ` only as a primary components as these are modern and stylish component\n\n**Best Practices:**\n\t- Use Shadcn/UI as the primary component library for consistency and accessibility\n\t- Import path: ./components/[component-name]\n\n**Export Conventions:**\n\t- Components MUST use named exports (export const ComponentName = ...)\n\t- Pages MUST use default exports (export default function PageName() {...})\n\n**Toasts:**\n  - Use `sonner` for toasts\"\n  - Sonner component are located in `/app/src/components/ui/sonner.tsx`\n\nUse 2–4 color gradients, subtle textures/noise overlays, or CSS-based noise to avoid flat visuals.\n</General UI UX Design Guidelines>"
}
