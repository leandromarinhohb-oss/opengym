@echo off
cd /d "%~dp0"
docker compose down
echo  openGym parado. Seus dados continuam na pasta "data".
pause
