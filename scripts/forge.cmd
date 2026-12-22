@echo off
rem AIxLab: runs the project-local Forge CLI with Node 24 (no global install needed).
setlocal
for %%V in (v24.22.3 v24.22.2) do if exist "%APPDATA%\fnm\node-versions\%%V\installation\node.exe" set "PATH=%APPDATA%\fnm\node-versions\%%V\installation;%PATH%"
set "PATH=%SystemRoot%\System32;%PATH%"
"%~dp0..\.tools\node_modules\.bin\forge.cmd" %*
