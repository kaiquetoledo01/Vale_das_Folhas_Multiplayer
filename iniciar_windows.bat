@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  echo Instale o Python 3.12 ou mais recente antes de iniciar.
  pause
  exit /b 1
)
py -3 -m venv .venv
if errorlevel 1 goto fail
.venv\Scripts\python.exe -m pip install -r requirements.txt
if errorlevel 1 goto fail
echo Abra http://localhost:8080 no navegador. Mantenha esta janela aberta.
.venv\Scripts\python.exe server.py
:fail
pause
