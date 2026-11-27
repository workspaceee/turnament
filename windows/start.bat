@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0.."

if not exist ".venv\Scripts\python.exe" (echo Сначала запустите windows\setup.bat & pause & exit /b 1)
if not exist "frontend\build\index.html" (echo Интерфейс не собран — запустите windows\setup.bat & pause & exit /b 1)

rem --- defaults (override in windows\local.env) ---
set "MONGO_URL=mongodb://localhost:27017"
set "DB_NAME=cs2_tournament"
set "PORT=8080"
set "HOST=0.0.0.0"
if exist "windows\local.env" (
  for /f "usebackq eol=# tokens=1,* delims==" %%a in ("windows\local.env") do set "%%a=%%b"
)
set "SERVE_FRONTEND_DIR=%cd%\frontend\build"
set "CORS_ORIGINS=*"

rem --- MongoDB check ---
powershell -NoProfile -Command "if (-not (Test-NetConnection -ComputerName localhost -Port 27017 -InformationLevel Quiet -WarningAction SilentlyContinue)) { exit 1 }" >nul 2>nul
if errorlevel 1 (
  echo [ВНИМАНИЕ] MongoDB не отвечает на localhost:27017.
  echo Установите MongoDB Community Server как службу Windows или запустите mongod вручную.
  echo Пробую запустить службу MongoDB...
  net start MongoDB >nul 2>nul
)

echo === CS2 Tournament Control ===
echo Панель: http://localhost:%PORT%
echo Для MatchZy на других ПК используйте IP этого компьютера: http://IP:%PORT%
echo (разрешите входящие подключения на порт %PORT% в брандмауэре Windows)
echo Закройте это окно, чтобы остановить панель.
start "" "http://localhost:%PORT%"
cd backend
"..\.venv\Scripts\python.exe" -m uvicorn server:app --host %HOST% --port %PORT%
pause
