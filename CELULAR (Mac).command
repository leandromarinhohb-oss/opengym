#!/bin/bash
# Configura o openGym para ser usado no celular via Tailscale (HTTPS com certificado válido).
cd "$(dirname "$0")" || exit 1
sair() { echo; echo " [!] $1"; read -n1 -rsp " Pressione uma tecla para sair..."; exit 1; }

TS="$(command -v tailscale)"
[ -z "$TS" ] && [ -x /Applications/Tailscale.app/Contents/MacOS/Tailscale ] && TS=/Applications/Tailscale.app/Contents/MacOS/Tailscale
[ -z "$TS" ] && sair "Tailscale não encontrado. Instale em https://tailscale.com/download, entre na sua conta e rode este arquivo de novo."

JSON="$("$TS" status --json 2>/dev/null)"
echo "$JSON" | grep -q '"BackendState": *"Running"' || sair "O Tailscale não está conectado. Abra o Tailscale, entre na sua conta e rode este arquivo de novo."
DNS="$(printf '%s' "$JSON" | /usr/bin/plutil -extract Self.DNSName raw -o - - 2>/dev/null)"
[ -z "$DNS" ] && DNS="$(printf '%s' "$JSON" | awk '/"Self"/{f=1} f && /"DNSName"/{print; exit}' | sed -E 's/.*"DNSName": *"([^"]*)".*/\1/')"
DNS="${DNS%.}"
[ -z "$DNS" ] && sair "O MagicDNS está desligado. Ative em https://login.tailscale.com/admin/dns e rode de novo."

echo; echo " Endereço do openGym no Tailscale: https://$DNS"
echo " Ligando o HTTPS do Tailscale para a porta 8080..."
echo " (se aparecer um link para ativar HTTPS/Serve, abra, confirme e rode este arquivo de novo)"
"$TS" serve --bg 8080 || sair "O Tailscale não conseguiu ativar o HTTPS. Siga o link acima e rode este arquivo de novo."

[ -f .env ] || cp .env.example .env
sed -E -e "s|^RP_ID=.*|RP_ID=$DNS|" -e "s|^ORIGIN=.*|ORIGIN=https://$DNS|" .env > .env.tmp && mv .env.tmp .env

echo " Reiniciando o openGym com o novo endereço..."
docker compose up -d || sair "O Docker não conseguiu reiniciar o openGym. Confira se o Docker Desktop está aberto."

echo; echo " Pronto! No iPhone (com o app Tailscale conectado), abra no Safari:"
echo "     https://$DNS"
echo " Depois: Compartilhar > Adicionar à Tela de Início."
open "https://$DNS" 2>/dev/null
