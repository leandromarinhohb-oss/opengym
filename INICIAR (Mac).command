#!/bin/bash
cd "$(dirname "$0")" || exit 1
echo; echo " === openGym ==="; echo
if ! command -v docker >/dev/null 2>&1; then
  echo " [!] Docker não encontrado. Instale o Docker Desktop:"
  echo "     https://www.docker.com/products/docker-desktop/"
  read -n1 -rsp " Pressione uma tecla para sair..."; exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo " [!] O Docker Desktop está instalado, mas não está aberto."
  echo "     Abra o Docker Desktop, espere ficar pronto e rode este arquivo de novo."
  read -n1 -rsp " Pressione uma tecla para sair..."; exit 1
fi
[ -f .env ] || cp .env.example .env
echo " Montando e iniciando o openGym..."
echo " (na primeira vez demora alguns minutos e baixa ~140 MB de imagens de exercícios)"; echo
if ! docker compose up -d --build; then
  echo; echo " [!] Algo deu errado. Copie as mensagens acima e me mande."
  read -n1 -rsp " Pressione uma tecla para sair..."; exit 1
fi
echo; echo " Aguardando o app responder..."
for i in $(seq 1 90); do
  if curl -s -f http://localhost:8080/api/health >/dev/null 2>&1; then
    ORIGIN="$(grep -m1 '^ORIGIN=' .env | cut -d= -f2-)"; ORIGIN="${ORIGIN:-http://localhost:8080}"
    echo " Pronto! Abrindo $ORIGIN"
    (open "$ORIGIN" 2>/dev/null || xdg-open "$ORIGIN" 2>/dev/null) &
    exit 0
  fi
  sleep 2
done
echo " [!] O app ainda não respondeu. Tente abrir http://localhost:8080 daqui a pouco."
