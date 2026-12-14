#!/usr/bin/env bash
set -euo pipefail

OWNER="${GH_OWNER:-mfaizasysyauqi}"
REPOS="${GH_REPOS:-anticeil-chat}"
PACKAGES="${GH_PACKAGES:-anticeil-chat,anticeil-chat-api}"
KEEP_TAGS="${KEEP_TAGS:-latest,dev}"
KEEP_TAGGED="${KEEP_TAGGED:-10}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
CACHE_CAP_GB="${CACHE_CAP_GB:-3}"
CACHE_LIMIT="${CACHE_LIMIT:-10000}"
PRUNE_UNTAGGED="${PRUNE_UNTAGGED:-false}"
APPLY="${APPLY:-false}"

usage() {
  cat <<'EOF'
Usage: cleanup-ghcr.sh [options]

Prunes GitHub Actions caches and old GHCR container versions. Dry-run by default.

Options:
  --owner <owner>          GitHub user/org (default: mfaizasysyauqi)
  --repos <a,b>            Repositories whose Actions caches are pruned (default: anticeil-chat)
  --packages <a,b>         GHCR packages whose versions are pruned (default: anticeil-chat,anticeil-chat-api)
  --keep-tags <a,b>        Image tags that are never deleted (default: latest,dev)
  --keep-tagged <n>        Newest tagged versions to keep per package (default: 10)
  --days <n>               Retention for caches and untagged versions (default: 14)
  --cache-cap-gb <n>       Max Actions cache size per repository (default: 3)
  --prune-untagged         Also delete unreferenced untagged versions older than --days
  --apply                  Actually delete (default: dry-run)
  --dry-run                Print what would be deleted
  -h, --help               Show this help

GHCR pruning needs a token with read:packages and delete:packages, for example:
  gh auth refresh -h github.com -s read:packages,delete:packages
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    --owner) OWNER="$2"; shift 2 ;;
    --repos) REPOS="$2"; shift 2 ;;
    --packages) PACKAGES="$2"; shift 2 ;;
    --keep-tags) KEEP_TAGS="$2"; shift 2 ;;
    --keep-tagged) KEEP_TAGGED="$2"; shift 2 ;;
    --days) RETENTION_DAYS="$2"; shift 2 ;;
    --cache-cap-gb) CACHE_CAP_GB="$2"; shift 2 ;;
    --prune-untagged) PRUNE_UNTAGGED=true; shift ;;
    --apply) APPLY=true; shift ;;
    --dry-run) APPLY=false; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown argument: $1" >&2; usage; exit 1 ;;
  esac
done

log() { printf '%s\n' "$*"; }

printed=0
PRINT_LIMIT="${PRINT_LIMIT:-20}"

run() {
  if [ "$APPLY" = true ]; then
    if ! "$@" < /dev/null; then log "  ! failed: $*"; fi
    return
  fi
  printed=$(( printed + 1 ))
  if [ "$printed" -le "$PRINT_LIMIT" ]; then
    printf '[dry-run] %s\n' "$*"
  elif [ "$printed" -eq $(( PRINT_LIMIT + 1 )) ]; then
    printf '[dry-run] ...\n'
  fi
}

cutoff_iso() {
  date -u -d "$RETENTION_DAYS days ago" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null \
    || date -u -v-"${RETENTION_DAYS}"d +%Y-%m-%dT%H:%M:%SZ
}

to_gb() { awk -v b="$1" 'BEGIN { printf "%.2f", b / 1024 / 1024 / 1024 }'; }

command -v gh >/dev/null 2>&1 || { echo "gh CLI is required" >&2; exit 1; }

clean_caches() {
  local repo="$OWNER/$1" cutoff rows id size created ref key
  local total=0 deleted=0 remaining cap_bytes
  local -A gone=()

  cutoff="$(cutoff_iso)"
  cap_bytes=$(( CACHE_CAP_GB * 1024 * 1024 * 1024 ))

  log ""
  log "== Actions caches: $repo =="
  rows="$(gh cache list -R "$repo" --limit "$CACHE_LIMIT" \
    --json id,key,ref,sizeInBytes,createdAt \
    --jq '.[] | [.id,.sizeInBytes,.createdAt,.ref,.key] | @tsv' | sort -t "$(printf '\t')" -k3,3)"
  if [ -z "$rows" ]; then
    log "No caches found."
    return
  fi

  while IFS=$'\t' read -r id size created ref key; do
    [ -n "$id" ] || continue
    total=$(( total + size ))
  done <<< "$rows"
  remaining="$total"
  log "Total: $(to_gb "$total") GB in $(printf '%s\n' "$rows" | wc -l | tr -d ' ') entries (cutoff $cutoff, cap ${CACHE_CAP_GB} GB)"

  while IFS=$'\t' read -r id size created ref key; do
    [ -n "$id" ] || continue
    if [[ "$created" < "$cutoff" ]]; then
      run gh cache delete "$id" -R "$repo"
      gone["$id"]=1
      remaining=$(( remaining - size ))
      deleted=$(( deleted + 1 ))
    fi
  done <<< "$rows"

  while IFS=$'\t' read -r id size created ref key; do
    [ -n "$id" ] || continue
    [ "$remaining" -le "$cap_bytes" ] && break
    [ -n "${gone[$id]:-}" ] && continue
    run gh cache delete "$id" -R "$repo"
    gone["$id"]=1
    remaining=$(( remaining - size ))
    deleted=$(( deleted + 1 ))
  done <<< "$rows"

  log "Deleted $deleted entries, $(to_gb $(( total - remaining ))) GB freed, $(to_gb "$remaining") GB kept."
}

clean_package() {
  local pkg="$1" image="ghcr.io/$OWNER/$1" err rows row raw
  local -a ids=() tags=() updated=() names=()
  local keep_ids=" " keep_digests=" " cutoff tag tag_list id stamp name
  local i deleted=0 kept=0 tagged_seen=0 is_protected protection_ok=false

  cutoff="$(cutoff_iso)"
  log ""
  log "== GHCR package: $image =="

  err="$(mktemp)"
  if ! rows="$(gh api "/users/$OWNER/packages/container/$pkg/versions?per_page=100" --paginate \
      --jq '.[] | [.id, ((.metadata.container.tags // []) | join(",")), .updated_at, .name] | join("|")' 2>"$err")"; then
    log "Skipped: $(head -1 "$err")"
    log "Grant package access with: gh auth refresh -h github.com -s read:packages,delete:packages"
    rm -f "$err"
    return
  fi
  rm -f "$err"

  if [ -z "$rows" ]; then
    log "No versions found."
    return
  fi

  while IFS='|' read -r id tag_list stamp name; do
    ids+=("$id"); tags+=("$tag_list"); updated+=("$stamp"); names+=("$name")
  done < <(printf '%s\n' "$rows" | sort -t '|' -k3,3r)

  for i in "${!ids[@]}"; do
    local old_ifs="$IFS"; IFS=","
    for tag in ${tags[$i]}; do
      case ",$KEEP_TAGS," in
        *",$tag,"*) keep_ids="$keep_ids ${ids[$i]} " ;;
      esac
    done
    IFS="$old_ifs"
  done

  if command -v docker >/dev/null 2>&1; then
    local old_ifs="$IFS"; IFS=","
    for tag in $KEEP_TAGS; do
      if raw="$(docker buildx imagetools inspect "$image:$tag" --raw 2>/dev/null)"; then
        protection_ok=true
        while read -r digest; do
          [ -n "$digest" ] && keep_digests="$keep_digests $digest "
        done < <(printf '%s' "$raw" | grep -oE 'sha256:[a-f0-9]{64}' | sort -u)
      fi
    done
    IFS="$old_ifs"
  fi

  for i in "${!ids[@]}"; do
    id="${ids[$i]}"; tag_list="${tags[$i]}"; stamp="${updated[$i]}"; name="${names[$i]}"
    is_protected=false
    case " $keep_digests " in *" $name "*) is_protected=true ;; esac
    case "$keep_ids" in *" $id "*) is_protected=true ;; esac

    if [ "$tag_list" != "" ]; then
      tagged_seen=$(( tagged_seen + 1 ))
    fi

    if [ "$is_protected" = true ]; then
      kept=$(( kept + 1 ))
      continue
    fi

    if [ "$tag_list" != "" ]; then
      if [ "$tagged_seen" -le "$KEEP_TAGGED" ]; then
        kept=$(( kept + 1 ))
        continue
      fi
    else
      if [ "$PRUNE_UNTAGGED" != true ] || [ "$protection_ok" != true ] || [[ ! "$stamp" < "$cutoff" ]]; then
        kept=$(( kept + 1 ))
        continue
      fi
    fi

    run gh api -X DELETE "/users/$OWNER/packages/container/$pkg/versions/$id"
    deleted=$(( deleted + 1 ))
  done

  if [ "$PRUNE_UNTAGGED" = true ] && [ "$protection_ok" != true ]; then
    log "Untagged versions were kept: could not resolve manifests for the keep tags."
  fi
  log "Versions: ${#ids[@]} total, $kept kept, $deleted $([ "$APPLY" = true ] && echo deleted || echo 'to delete')."
}

log "Cleanup owner=$OWNER repos=$REPOS packages=$PACKAGES keep-tags=$KEEP_TAGS retention=${RETENTION_DAYS}d apply=$APPLY"

while IFS= read -r repo; do [ -n "$repo" ] && clean_caches "$repo"; done \
  < <(printf '%s\n' "$REPOS" | tr ',' '\n')
while IFS= read -r pkg; do [ -n "$pkg" ] && clean_package "$pkg"; done \
  < <(printf '%s\n' "$PACKAGES" | tr ',' '\n')

log ""
log "Done."
