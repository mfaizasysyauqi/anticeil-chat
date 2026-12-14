#!/usr/bin/env bash
set -euo pipefail

TARGET="${TARGET:-prod}"
MODE="${MODE:-build}"
BRANCH="${BRANCH:-}"
DEPLOY_DIR="${DEPLOY_DIR:-}"
SOURCE_DIR="${SOURCE_DIR:-}"
LOCAL="${LOCAL:-false}"
DRY_RUN="${DRY_RUN:-false}"
OWNER="${GH_OWNER:-mfaizasysyauqi}"
REPO="${GH_REPO:-anticeil-chat}"

ORACLE_HOST="${ORACLE_HOST:-}"
ORACLE_USER="${ORACLE_USER:-}"
ORACLE_PORT="${ORACLE_PORT:-22}"
ORACLE_SSH_KEY="${ORACLE_SSH_KEY:-}"

usage() {
  cat <<'EOF'
Usage: deploy-oracle.sh [options]

Fallback deploy for the Oracle VM when GitHub-hosted runners are blocked.

Options:
  --target <prod|dev>      prod = app.anticeil.com, dev = dev-app.anticeil.com (default: prod)
  --mode <build|pull>      build = build the web image from a source checkout on the VM,
                           pull = use the image already published to GHCR (default: build)
  --branch <branch>        Branch to pull in --mode build (default: main for prod, dev for dev)
  --deploy-dir <path>      Directory with docker-compose.yml and .env on the VM
  --source-dir <path>      Checkout of anticeil-chat used for --mode build (default: --deploy-dir)
  --local                  Run on this machine (use it directly on the Oracle VM)
  --dry-run                Print the commands without running them
  -h, --help               Show this help

Environment for remote deploys:
  ORACLE_HOST, ORACLE_USER, ORACLE_PORT (default 22), ORACLE_SSH_KEY (path to private key)
  DEPLOY_DIR and SOURCE_DIR can replace --deploy-dir and --source-dir.

Examples:
  ORACLE_HOST=161.118.212.104 ORACLE_USER=ubuntu ORACLE_SSH_KEY=~/.ssh/oracle_key \
    ./scripts/deploy/deploy-oracle.sh --target prod --mode build --deploy-dir /home/ubuntu/anticeil

  ./scripts/deploy/deploy-oracle.sh --target dev --mode pull --deploy-dir /home/ubuntu/anticeil --local
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    --target) TARGET="$2"; shift 2 ;;
    --mode) MODE="$2"; shift 2 ;;
    --branch) BRANCH="$2"; shift 2 ;;
    --deploy-dir) DEPLOY_DIR="$2"; shift 2 ;;
    --source-dir) SOURCE_DIR="$2"; shift 2 ;;
    --local) LOCAL=true; shift ;;
    --dry-run) DRY_RUN=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown argument: $1" >&2; usage; exit 1 ;;
  esac
done

case "$TARGET" in
  prod|production) TARGET=prod ;;
  dev|development) TARGET=dev ;;
  *) echo "--target must be prod or dev" >&2; exit 1 ;;
esac

case "$MODE" in
  build|pull) ;;
  *) echo "--mode must be build or pull" >&2; exit 1 ;;
esac

if [ -z "$BRANCH" ]; then
  if [ "$TARGET" = prod ]; then BRANCH=main; else BRANCH=dev; fi
fi

[ -n "$DEPLOY_DIR" ] || { echo "Set --deploy-dir or DEPLOY_DIR" >&2; exit 1; }
[ -n "$SOURCE_DIR" ] || SOURCE_DIR="$DEPLOY_DIR"

if [ "$TARGET" = prod ]; then
  IMAGE_TAG=latest
  HEALTH_URL="http://127.0.0.1:3005/"
else
  IMAGE_TAG=dev
  HEALTH_URL="http://127.0.0.1:3006/"
fi

read -r -d '' REMOTE_SCRIPT <<'REMOTE' || true
set -euo pipefail
TARGET="$1"; MODE="$2"; BRANCH="$3"; DIR="$4"; SRC="$5"; OWNER="$6"; REPO="$7"; TAG="$8"; HEALTH_URL="$9"
IMAGE="ghcr.io/$OWNER/$REPO:$TAG"

if [ "$MODE" = pull ]; then
  docker pull "$IMAGE"
else
  cd "$SRC"
  if [ -d .git ]; then
    git fetch origin "$BRANCH"
    git checkout "$BRANCH"
    git pull --ff-only origin "$BRANCH"
  else
    echo "WARN: $SRC is not a git checkout, building the current working tree" >&2
  fi
  docker build -f Dockerfile.web -t "$IMAGE" .
fi

cd "$DIR"
if [ "$TARGET" = prod ]; then
  docker compose up -d --no-build --force-recreate chat
else
  docker network inspect anticeil_chat_dev_net >/dev/null 2>&1 || docker network create anticeil_chat_dev_net
  docker rm -f anticeil_chat_dev 2>/dev/null || true
  docker run -d \
    --name anticeil_chat_dev \
    --network anticeil_chat_dev_net \
    --memory 256m \
    -p 3006:3005 \
    -e CHAT_API_UPSTREAM=http://anticeil-chat-api-dev:3007 \
    --restart unless-stopped \
    "$IMAGE"
fi

for _ in $(seq 1 20); do
  if curl -sf "$HEALTH_URL" >/dev/null 2>&1; then
    echo "Healthy: $HEALTH_URL"
    docker image prune -af --filter "until=168h" >/dev/null 2>&1 || true
    docker builder prune -f --keep-storage 8GB >/dev/null 2>&1 || docker builder prune -f --filter "until=168h" >/dev/null 2>&1 || true
    exit 0
  fi
  sleep 3
done
echo "Health check failed: $HEALTH_URL" >&2
docker compose ps >&2 || true
docker logs --tail 80 anticeil-chat >&2 || docker logs --tail 80 anticeil_chat_dev >&2 || true
exit 1
REMOTE

args=( "$TARGET" "$MODE" "$BRANCH" "$DEPLOY_DIR" "$SOURCE_DIR" "$OWNER" "$REPO" "$IMAGE_TAG" "$HEALTH_URL" )

if [ "$LOCAL" = true ]; then
  if [ "$DRY_RUN" = true ]; then
    printf 'bash -s --'; printf ' %q' "${args[@]}"; printf '\n%s\n' "$REMOTE_SCRIPT"
    exit 0
  fi
  printf '%s\n' "$REMOTE_SCRIPT" | bash -s -- "${args[@]}"
  exit 0
fi

[ -n "$ORACLE_HOST" ] || { echo "ORACLE_HOST is required (or use --local)" >&2; exit 1; }
[ -n "$ORACLE_USER" ] || { echo "ORACLE_USER is required (or use --local)" >&2; exit 1; }

ssh_opts=( -o BatchMode=yes -o StrictHostKeyChecking=accept-new -p "$ORACLE_PORT" )
if [ -n "$ORACLE_SSH_KEY" ]; then
  ssh_opts+=( -i "$ORACLE_SSH_KEY" )
fi

remote_cmd="bash -s --"
for arg in "${args[@]}"; do remote_cmd+=" $(printf '%q' "$arg")"; done

if [ "$DRY_RUN" = true ]; then
  printf 'ssh'; printf ' %q' "${ssh_opts[@]}" "$ORACLE_USER@$ORACLE_HOST" "$remote_cmd"; printf '\n%s\n' "$REMOTE_SCRIPT"
  exit 0
fi

printf '%s\n' "$REMOTE_SCRIPT" | ssh "${ssh_opts[@]}" "$ORACLE_USER@$ORACLE_HOST" "$remote_cmd"
