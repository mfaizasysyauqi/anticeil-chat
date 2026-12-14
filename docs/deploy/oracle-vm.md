# Oracle VM deployment

Both environments run on one arm64 Oracle VM. `app.anticeil.com` is production, `dev-app.anticeil.com` is development.

| Environment | Domain | Branch | Web image tag | Web health |
| --- | --- | --- | --- | --- |
| Production | `app.anticeil.com` | `main` | `latest` | `http://127.0.0.1:3005/` |
| Development | `dev-app.anticeil.com` | `dev` | `dev` | `http://127.0.0.1:3006/` |

The VM is arm64, so every image built for it must be `linux/arm64`.

## Workflows

- `deploy-web.yml` builds `ghcr.io/<owner>/anticeil-chat` and deploys it over SSH.
- `deploy-api.yml` copies `server_elixir/`, `server_rust/` and `Dockerfile.api` to the VM, builds `anticeil-chat-api` there and restarts the container.

Both workflows accept a `runner` input on `workflow_dispatch`. Set the repository variable `DEPLOY_RUNNER=self-hosted` to switch every run (pushes included) to a self-hosted runner without editing the workflow.

## Storage hygiene

Baseline measured on 2026-12-14:

| Store | Observed | Policy |
| --- | --- | --- |
| `anticeil-chat` Actions caches | 10.05 GB in 886 entries | at most 3 GB, 14 days |
| Oracle VM Docker build cache | 43.5 GB | pruned to 7.6 GB; workflows keep 7 days |
| `ghcr.io/.../anticeil-chat` | 1000+ tags | `latest`/`dev` + newest 10 tagged |
| `ghcr.io/.../anticeil-chat-api` | private image | same, needs `read:packages` |

Every push used to grow two stores without bound:

- GitHub Actions caches from `cache-to: type=gha,mode=max` (`index-buildkit-*` and `buildkit-blob-*` entries per build).
- GHCR versions from the moving tags plus one tag per commit SHA.

The workflows now:

- build only `linux/arm64` (the VM architecture),
- push a short `sha-<7>` tag in addition to `latest`/`dev`,
- write `mode=min` cache scoped per image instead of `mode=max`,
- disable provenance/SBOM attestations,
- prune images older than 7 days and cap the VM builder cache at 8 GB after each deploy.

### Cleanup script

`scripts/ci/cleanup-ghcr.sh` prunes Actions caches (retention + total size cap) and old GHCR versions. It is dry-run by default.

```bash
# report only
bash scripts/ci/cleanup-ghcr.sh

# delete caches older than 14 days, keep 3 GB per repo, keep latest/dev and 10 tagged versions
bash scripts/ci/cleanup-ghcr.sh --apply

# also remove untagged versions when no kept tag references them
bash scripts/ci/cleanup-ghcr.sh --prune-untagged --apply
```

GHCR version listing and deletion need package scopes:

```bash
gh auth refresh -h github.com -s read:packages,delete:packages
```

The `Cleanup Storage` workflow runs the script every Monday and on demand. It uses `GHCR_CLEANUP_TOKEN` when that secret exists (a classic PAT with `repo`, `read:packages` and `delete:packages`), otherwise `GITHUB_TOKEN` (caches only).

## Fallback deploy when GitHub runners are blocked

A billing lock on hosted runners stops every job before the first step. Three independent paths keep deploys possible.

### 1. Deploy from your machine over SSH

`scripts/deploy/deploy-oracle.sh` runs the deploy on the VM over SSH, or directly on the VM with `--local`.

`/home/ubuntu/anticeil` on the VM is not a git checkout: it holds `docker-compose.yml`, `.env` and the compose service `chat`. Development runs as a plain container (`anticeil_chat_dev`), not a compose service. So `--mode build` needs `--source-dir` pointing at an `anticeil-chat` checkout on the VM; `--mode pull` only needs the deploy dir.

```bash
export ORACLE_HOST=<vm-host>
export ORACLE_USER=<vm-user>
export ORACLE_SSH_KEY=~/.ssh/<key>

# production: build from a checkout on the VM, then recreate the compose chat service
bash scripts/deploy/deploy-oracle.sh --target prod --mode build \
  --source-dir /home/<user>/anticeil-chat --deploy-dir /home/<user>/anticeil

# development: use the image already in GHCR
bash scripts/deploy/deploy-oracle.sh --target dev --mode pull --deploy-dir /home/<user>/anticeil
```

Use `--dry-run` to print the remote script without executing it.

### 2. Self-hosted runner on the VM

Install a GitHub Actions runner on the VM (repository or organization level, labels `self-hosted`), register it as a service, then set `DEPLOY_RUNNER=self-hosted` in repository variables or pick `self-hosted` when dispatching a workflow manually. The same workflows then run on the VM and deploy normally even while hosted-runner billing is blocked.

### 3. Manual build on the VM

```bash
ssh <vm-host>
cd <anticeil-chat checkout>
git fetch origin main && git checkout main && git pull --ff-only
docker build -f Dockerfile.web -t ghcr.io/<owner>/anticeil-chat:latest .
cd /home/ubuntu/anticeil
docker compose up -d --no-build --force-recreate chat
curl -fsS http://127.0.0.1:3005/ >/dev/null && echo healthy
docker image prune -af --filter "until=168h"
docker builder prune -f --keep-storage 8GB
```

## Billing

If a run fails with `The job was not started because recent account payments have failed or your spending limit needs to be increased`, only the account owner can clear it in **GitHub → Settings → Billing & plans** (settle failed payments, raise or remove the spending limit). Public repositories use free Actions minutes, but the account-level block still applies. The fallback paths above do not depend on hosted runners.
