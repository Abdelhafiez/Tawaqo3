# Deployment (free tiers)

| Part | Where | Cost |
|---|---|---|
| Web (Next.js) | Vercel Hobby | free (non-commercial) |
| API + jobs + Redis | Oracle Cloud Always Free VM, Docker Compose, Caddy for HTTPS | free |
| Postgres | Neon free | free |
| Weekly model refit | GitHub Actions (`.github/workflows/refit-model.yml`) | free |

Files: `apps/api/Dockerfile`, `deploy/compose.yml`, `deploy/Caddyfile`, `deploy/.env.example`,
`deploy/setup-vm.sh`, `deploy/deploy.sh`, `apps/web/vercel.json`.

## 1. Database (Neon)

1. Create a project at neon.tech (region close to the VM). Copy the **direct** connection string
   (turn off "Connection pooling"); it ends in `?sslmode=require`.
2. Nothing else here: `deploy/deploy.sh` creates the tables, and the first data load runs on the VM (step 2.6).

## 2. VM (Oracle Cloud Always Free)

1. Sign up at cloud.oracle.com (a card is asked for identity checks; Always Free resources are not charged).
   Pick your home region carefully, it can't be changed.
2. Create an instance: image **Ubuntu 24.04**, shape **VM.Standard.A1.Flex** (Ampere ARM), 2 OCPU / 12 GB is
   plenty (free allowance: 4 OCPU / 24 GB total). Add your SSH key. If it says "out of capacity", try another
   availability domain or retry later; `VM.Standard.E2.1.Micro` (1 GB, x86) also works.
3. Open the ports in the cloud firewall: Networking → your VCN → Security List → add ingress rules for
   TCP 80 and 443 (and UDP 443) from `0.0.0.0/0`.
4. Domain: get a free subdomain at duckdns.org (or use a domain you own) and point its A record at the
   VM's public IP.
5. On the VM:
   ```bash
   git clone https://github.com/Abdelhafiez/Tawaqo3.git tawaqo3 && cd tawaqo3
   bash deploy/setup-vm.sh          # Docker, iptables for 80/443, swap; log out and back in after
   cp deploy/.env.example deploy/.env && nano deploy/.env
   bash deploy/deploy.sh
   curl https://<API_DOMAIN>/api/v1/health
   ```
   Updates: `bash deploy/deploy.sh` again (pull, build, migrate, restart).
6. First data load, on the VM inside the API container (afterwards the scheduled jobs keep it current):
   ```bash
   c="docker compose -f deploy/compose.yml"
   $c run --rm api node dist/cli/ingest.js sync-leagues
   $c run --rm api node dist/cli/ingest.js sync-fixtures epl all
   ```
   Model params, from your machine (official Node 22, not the distro build):
   `pnpm model:fit && DATABASE_URL='<neon-url>' pnpm db:load-params`

| Symptom | Likely cause |
|---|---|
| `curl` times out | ports not open: cloud security list, or re-run `setup-vm.sh` (VM iptables) |
| TLS / certificate error | DNS not pointing at the VM yet: `$c logs caddy` |
| `database: down` | wrong `DATABASE_URL`, or the pooled string: `$c logs api` |
| API restarting | an env var failed validation: `$c logs api` |

Useful: `docker compose -f deploy/compose.yml logs -f api`, `... ps`, `... restart api`.

## 3. Web (Vercel)

1. Import the GitHub repo in Vercel. **Root Directory:** `apps/web` (framework: Next.js; install and build
   commands come from `apps/web/vercel.json`).
2. Environment variables: `API_BASE_URL=https://<API_DOMAIN>`, `USE_MOCKS=false`.
3. Deploy, then put the Vercel URL in `WEB_ORIGIN` in `deploy/.env` on the VM and run `bash deploy/deploy.sh`.

## 4. Weekly refit (GitHub Actions)

Add the repository secret `DATABASE_URL` (the Neon URL): Settings → Secrets and variables → Actions.
The workflow runs Tuesdays 04:00 UTC; trigger it by hand from the Actions tab to test.

## Limits to keep in mind

- API-Football free plan only serves seasons 2022–2024: no live fixtures until a paid plan (or another source).
- Neon free: ~0.5 GB storage; `raw_payloads` is the table that grows, prune it if needed.
- Oracle may reclaim Always Free instances that sit idle (very low CPU) for 7 days; the scheduled jobs
  usually keep it busy enough. Upgrading the account to Pay-As-You-Go (still free within limits) removes this.
