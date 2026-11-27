@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0.."
echo === CS2 Tournament Control: первичная установка ===

where python >nul 2>nul || (echo [ОШИБКА] Не найден Python 3.11+. Установите с python.org и отметьте "Add to PATH". & pause & exit /b 1)
where node >nul 2>nul || (echo [ОШИБКА] Не найден Node.js 18+. Установите с nodejs.org. & pause & exit /b 1)

if not exist ".venv" (
  echo Создаю виртуальное окружение Python...
  python -m venv .venv || (echo [ОШИБКА] venv не создан & pause & exit /b 1)
)
call .venv\Scripts\activate.bat
python -m pip install --upgrade pip >nul
pip install -r windows\requirements-win.txt || (echo [ОШИБКА] pip install & pause & exit /b 1)

echo Собираю интерфейс (несколько минут)...
cd frontend
call npx --yes yarn@1 install --frozen-lockfile || call npx --yes yarn@1 install || (echo [ОШИБКА] yarn install & pause & exit /b 1)
set "REACT_APP_BACKEND_URL="
set "GENERATE_SOURCEMAP=false"
call npx --yes yarn@1 build || (echo [ОШИБКА] сборка интерфейса & pause & exit /b 1)
cd ..

if not exist "windows\local.env" copy "windows\local.env.example" "windows\local.env" >nul
echo.
echo Готово. Запускайте windows\start.bat
pause
