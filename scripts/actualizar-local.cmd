@echo off
title Actualizar MR11 en esta PC
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0actualizar-local.ps1" %*
set RESULTADO=%ERRORLEVEL%
echo.
if not "%RESULTADO%"=="0" echo No se completo la actualizacion. Saca una foto de esta ventana.
pause
exit /b %RESULTADO%
