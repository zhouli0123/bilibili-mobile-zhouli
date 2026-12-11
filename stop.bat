@echo off
chcp 936 >nul
title zhouli-stop-backend
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0zl_stop_backend.ps1"
pause
