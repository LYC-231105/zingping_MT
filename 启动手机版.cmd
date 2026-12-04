@echo off
chcp 65001 >nul
setlocal
rem 移动端版本：与 PC 版同时存在，端口错开，互不影响
set "ZIPING_PORT=4318"
rem 让同一 Wi-Fi 下的手机能打开此页面
set "ZIPING_HOST=0.0.0.0"

set "ZIPING_NODE="
for /f "delims=" %%N in ('where node 2^>nul') do if not defined ZIPING_NODE set "ZIPING_NODE=%%N"
if not defined ZIPING_NODE set "ZIPING_NODE=C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1112-737-0_26.1112.737.0_x64__3k8sg7r9htsxt\dependencies\node\bin\node.exe"
if not exist "%ZIPING_NODE%" (
  echo 未找到 Node.js。你可以直接把本目录放到手机里，用浏览器打开 index.html，
  echo 排盘、详批、教学和古籍阅读都能离线使用。
  pause
  exit /b 1
)

echo.
echo   子平研习 · 移动版
echo   ---------------------------------------------
echo   电脑上看：http://127.0.0.1:4318
echo   手机上看：与本机连同一个 Wi-Fi，用下面的地址打开
echo.
"%ZIPING_NODE%" "%~dp0server.cjs"
if errorlevel 1 pause
endlocal
