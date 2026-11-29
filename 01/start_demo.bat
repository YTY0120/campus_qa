@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
set "demo_python=.venv-demo\Scripts\python.exe"
if exist "%demo_python%" goto dependencies
py -3.12 -c "import sys" >nul 2>&1
if not errorlevel 1 (
    py -3.12 -m venv ".venv-demo"
    goto environment
)
py -3.11 -c "import sys" >nul 2>&1
if not errorlevel 1 (
    py -3.11 -m venv ".venv-demo"
    goto environment
)
python -c "import sys; sys.exit(sys.version_info < (3,11))" >nul 2>&1
if errorlevel 1 (
    echo Install 64-bit Python 3.12 with the Python Launcher and run this file again.
    goto failure
)
python -m venv ".venv-demo"
:environment
if not exist "%demo_python%" goto failure
:dependencies
"%demo_python%" -m pip install --disable-pip-version-check -r "requirements-demo.txt"
if errorlevel 1 goto failure
"%demo_python%" "run_demo.py" %*
if errorlevel 1 goto failure
popd
exit /b 0
:failure
echo Startup failed. See START_HERE.md for help.
pause
popd
exit /b 1
