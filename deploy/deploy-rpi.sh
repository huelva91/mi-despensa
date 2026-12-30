#!/usr/bin/env bash
set -euo pipefail

# Script de despliegue rápido para Raspberry Pi (ARM64 / ARMv7) o cualquier Linux con Docker.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$SCRIPT_DIR"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker no está instalado. Instálalo primero en tu Raspberry Pi con:"
  echo "  curl -fsSL https://get.docker.com | sh && sudo usermod -aG docker \$USER"
  exit 1
fi

if [ ! -f .env ]; then
  cp .env.example .env
  RAND_JWT="$(python3 -c 'import secrets; print(secrets.token_urlsafe(48))' 2>/dev/null || openssl rand -hex 32)"
  RAND_OAUTH="$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))' 2>/dev/null || openssl rand -hex 24)"
  sed -i "s|JWT_SECRET_KEY=.*|JWT_SECRET_KEY=${RAND_JWT}|" .env
  sed -i "s|ALEXA_OAUTH_CLIENT_SECRET=.*|ALEXA_OAUTH_CLIENT_SECRET=${RAND_OAUTH}|" .env
  echo "Archivo .env creado con secretos aleatorios."
fi

# Cargar variables de .env para comprobar si hay Cloudflare Tunnel configurado
set -a
# shellcheck disable=SC1091
source .env
set +a

if [ -n "${CLOUDFLARE_TUNNEL_TOKEN:-}" ]; then
  echo "Levantando Mi Despensa + Cloudflare Tunnel HTTPS..."
  docker compose --profile tunnel up -d --build
else
  echo "Levantando Mi Despensa (Web + API + PostgreSQL)..."
  docker compose up -d --build
fi

LOCAL_IP="$(hostname -I 2>/dev/null | awk '{print $1}' || echo 'localhost')"
echo ""
echo "====================================================="
echo "  Mi Despensa desplegado correctamente!"
echo "  Web local:  http://${LOCAL_IP}:${APP_PORT:-8080}"
echo "  API Docs:   http://${LOCAL_IP}:${APP_PORT:-8080}/api/docs"
echo "  Usuario:    ${SEED_ADMIN_USERNAME:-admin}"
echo "  Contraseña: ${SEED_ADMIN_PASSWORD:-1234}"
echo "====================================================="
