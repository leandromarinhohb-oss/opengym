#!/bin/bash
cd "$(dirname "$0")" || exit 1
docker compose down
echo " openGym parado. Seus dados continuam na pasta \"data\"."
