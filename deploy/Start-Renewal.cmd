@echo off
setlocal
pushd "%~dp0" || exit /b 1
if not exist "runtime\node.exe" (
  echo Extract the entire archive before starting Renewal.
  pause
  popd
  exit /b 1
)
"runtime\node.exe" "deploy\start-portable.mjs" %*
set "RENEWAL_EXIT=%errorlevel%"
if not "%RENEWAL_EXIT%"=="0" if /i not "%~1"=="--no-browser" pause
popd
exit /b %RENEWAL_EXIT%
