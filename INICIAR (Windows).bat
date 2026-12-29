@echo off
title openGym
cd /d "%~dp0"
echo.
echo  === openGym ===
echo.
where docker >nul 2>&1
if errorlevel 1 (
  echo  [!] Docker nao encontrado. Instale o Docker Desktop:
  echo      https://www.docker.com/products/docker-desktop/
  echo      Depois abra o Docker Desktop e rode este arquivo de novo.
  pause
  exit /b 1
)
docker info >nul 2>&1
if errorlevel 1 (
  echo  [!] O Docker Desktop esta instalado, mas nao esta aberto.
  echo      Abra o Docker Desktop, espere ele ficar pronto e rode este arquivo de novo.
  pause
  exit /b 1
)
if not exist ".env" copy ".env.example" ".env" >nul
echo  Montando e iniciando o openGym...
echo  (na primeira vez demora alguns minutos e baixa ~140 MB de imagens de exercicios)
echo.
docker compose up -d --build
if errorlevel 1 (
  echo.
  echo  [!] Algo deu errado. Copie as mensagens acima e me mande.
  pause
  exit /b 1
)
echo.
echo  Aguardando o app responder...
for /l %%i in (1,1,90) do (
  curl -s -f http://localhost:8080/api/health >nul 2>&1 && goto pronto
  timeout /t 2 /nobreak >nul
)
echo  [!] O app ainda nao respondeu. Tente abrir http://localhost:8080 daqui a pouco.
pause
exit /b 0
:pronto
set "ORIGIN=http://localhost:8080"
for /f "tokens=1,* delims==" %%a in ('findstr /b "ORIGIN=" .env') do set "ORIGIN=%%b"
echo  Pronto! Abrindo %ORIGIN%
start "" %ORIGIN%
timeout /t 5 >nul
