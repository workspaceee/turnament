# CS2 Tournament Control — локальная панель организатора

FastAPI + React + MongoDB. Без авторизации, для запуска на компьютере организатора.

- Запуск на Windows: см. `windows/README_WINDOWS.md` (`setup.bat` → `start.bat`).
- Модули: команды/составы, сетка (Single/Double Elim, BO1/3/5, матч за 3-е), вето карт в стиле Premier,
  серверы + RCON, интеграция MatchZy (конфиг матча + события), результаты с автопродвижением,
  журнал с отменой, экспорт/импорт JSON, OBS-оверлеи, диагностика, архив турниров.
- Тесты: `python tests/test_core.py` (ядро), `python tests/e2e_flow.py` (полный цикл через API;
  нужен тестовый RCON-сервер `python tests/fake_cs2_server.py`).
