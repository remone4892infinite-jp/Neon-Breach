@echo off
setlocal
cd /d "%~dp0"

set "PYTHON="
py -3 -c "import sys" >nul 2>nul
if not errorlevel 1 set "PYTHON=py -3"

if not defined PYTHON (
  python -c "import sys" >nul 2>nul
  if not errorlevel 1 set "PYTHON=python"
)

if not defined PYTHON (
  python3 -c "import sys" >nul 2>nul
  if not errorlevel 1 set "PYTHON=python3"
)

if not defined PYTHON (
  echo Python 3 was not found.
  echo Install it from https://www.python.org/downloads/
  echo and enable "Add python.exe to PATH" during setup.
  pause
  exit /b 1
)

%PYTHON% run.py %*
if errorlevel 1 pause
