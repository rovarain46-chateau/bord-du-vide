@echo off
chcp 65001 >nul
title Bord du vide
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Il manque Node.js sur cet ordinateur. Installe-le depuis https://nodejs.org puis relance Jouer.
  echo.
  pause
  exit /b
)
if "%~1"=="" (node serveur.js --ouvrir) else (node serveur.js %*)
pause
