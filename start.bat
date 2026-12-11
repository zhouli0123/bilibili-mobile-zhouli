@echo off
chcp 936 >nul
title zhouli-bilibili-backend-8532
echo ============================================================
echo  Starting Bilibili backend on port 8532...
echo  Browser: http://localhost:8532/index.html
echo ============================================================
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0zl_start_backend.ps1"
echo.
pause
