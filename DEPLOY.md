# Deploying Wren on one small server

This sets up everything on **one server**: your React app, the API, the database and an automatic HTTPS certificate. Visitors and customers use one address, for example `https://wren.example.com`.

```
Internet ──► Caddy (ports 80/443, HTTPS) ──┬─► your React app (static files)
                                            └─► backend (API, widget.js)  ──► database (a Docker volume)
```

## What you need

1. **A domain name** you can edit DNS records for.
2. **A server**: a small Linux VPS running Ubuntu 24.04. As a rule of thumb, 2 GB of RAM is comfortable. With 1 GB, add swap space or the build step may run out of memory.
3. **An Anthropic API key** from platform.claude.com. Optional at first: without it the bot runs in dev mode (no AI).
4. Your project in a **private** Git repository (so you can pull updates onto the server).

Pick a server location close to most of your customers' visitors.

## 1. Prepare the project (on your computer)

- Make sure `backend/package-lock.json` and `Frontend/package-lock.json` exist and are committed. `npm install` creates them.
- Put these files in your project:

```
your-project/
├── docker-compose.yml        ← from this folder
├── .env.example              ← from this folder (you will copy it to .env on the server)
├── DEPLOY.md
├── backend/
│   ├── Dockerfile            ← new
│   ├── .dockerignore         ← new
│   ├── scripts/backup.js     ← new
│   └── src/server.js         ← updated
└── Frontend/
    ├── Dockerfile            ← new
    ├── Caddyfile             ← new
    └── .dockerignore         ← new
```

- Add a `.gitignore` at the project root containing `.env`, so secrets never reach Git.
- Delete `Frontend/public/widget-test.html` before deploying. It is only for testing.
- Check that `npm run build` works in `Frontend/` and creates a `dist/` folder. (If your build tool writes somewhere else, change `/app/dist` in `Frontend/Dockerfile`.)

## 2. Set up the server

Log in with SSH and run:

```bash
# update and install Docker
sudo apt update && sudo apt upgrade -y
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER      # then log out and back in

# firewall: SSH for you, 80/443 for the web
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 443/udp
sudo ufw enable
```

Use SSH keys instead of passwords, and turn password login off, if your provider has not already done it.

## 3. Point your domain at the server

At your domain provider, create an **A record**: name `wren` (or `@` for the bare domain), value = your server's IP address. Check it from your computer:

```bash
dig +short wren.example.com        # should print your server's IP
```

Wait until this works before starting Wren. The certificate cannot be issued until the domain points to the server.

## 4. Put the project on the server and configure it

```bash
sudo mkdir -p /opt/wren && sudo chown $USER /opt/wren
git clone <your-private-repo-url> /opt/wren
cd /opt/wren
cp .env.example .env
nano .env                          # set DOMAIN and ANTHROPIC_API_KEY
```

## 5. Start it

```bash
docker compose up -d --build
docker compose ps                  # both services should be running; backend "healthy"
docker compose logs -f backend     # Ctrl+C to leave
```

The first build takes a few minutes. Then open `https://your-domain` and:

- [ ] The landing page loads with a padlock (HTTPS).
- [ ] You can sign up and reach the dashboard.
- [ ] Overview shows an install snippet that starts with `https://your-domain/widget.js`.
- [ ] Add a FAQ, put the snippet on any test page, and chat with the bot.
- [ ] The reply is real AI, not "(dev mode: no AI key set...)". If you see that text, `ANTHROPIC_API_KEY` is missing or wrong.

## 6. Updating later

```bash
cd /opt/wren
git pull
docker compose up -d --build
```

Your data stays safe in the `wren-data` volume. The backend shuts down cleanly when it is replaced.

## 7. Backups (do this on day one)

The database holds your customers' accounts, knowledge and chats.

```bash
# make a backup now (also checks that it is readable)
docker compose exec -T backend node scripts/backup.js

# every night at 03:00, keeping the last 14
( crontab -l 2>/dev/null; echo '0 3 * * * cd /opt/wren && docker compose exec -T backend node scripts/backup.js >> /var/log/wren-backup.log 2>&1' ) | crontab -
```

These backups sit on the same server, so they do not protect you if the server is lost. **Copy them somewhere else regularly**:

```bash
# on your own computer:
ssh you@your-server "cd /opt/wren && docker compose cp backend:/data/backups ./backups"
scp -r you@your-server:/opt/wren/backups ./wren-backups
```

**Restoring** (replace the file name with one of yours):

```bash
cd /opt/wren
docker compose stop backend
docker compose run --rm --no-deps -v "$(pwd)/backups:/restore" backend \
  sh -c 'cp /restore/wren-2026-11-24-03-00.db /data/wren.db && rm -f /data/wren.db-wal /data/wren.db-shm'
docker compose start backend
```

Try a restore once on a test server before you need it for real.

## 8. Before real customers use it

- [ ] **Spending:** set a monthly spending limit in the Anthropic console if it offers one, and keep `DAILY_MESSAGE_LIMIT` modest to start.
- [ ] **Privacy policy and terms:** chats are saved and may contain personal details. Say so, and look up the data-protection rules that apply where you and your customers are.
- [ ] **Monitoring:** point a free uptime checker at `https://your-domain/api/health`.
- [ ] **Secrets:** `.env` is not in Git, and the Anthropic key is only on the server.
- [ ] **Updates:** run `sudo apt update && sudo apt upgrade` on the server now and then.

## Troubleshooting

| What you see | Likely cause and fix |
|---|---|
| Browser says the connection is not private | Certificate not issued yet. Check `dig` shows the right IP, ports 80/443 are open, then `docker compose logs web`. |
| 502 or "Bad Gateway" | Backend is not healthy. Run `docker compose logs backend`. |
| Backend exits at start-up | Read the first log line. It names the missing or unsafe setting (for example `DOMAIN`). |
| You log in but get sent back to the login page | You are using a different address from `DOMAIN` (for example `www.` or `http://`). Use exactly the address in `.env`. |
| Chat replies end with "(dev mode: no AI key set...)" | `ANTHROPIC_API_KEY` is empty. Edit `.env`, then `docker compose up -d`. |
| Chat says the assistant is unavailable | The AI call failed. `docker compose logs backend` prints the exact reason (wrong key, no credit, and so on). |
| Build runs out of memory | Add swap space or use a server with more RAM. |

## What has and has not been tested

Tested separately: the Caddy configuration (validated and run with real Caddy as a proxy in front of the backend), the backend in production mode (refuses unsafe settings, Secure cookies, per-visitor rate limits, clean shutdown), and the backup and restore script.

**Not tested:** the Dockerfiles and `docker-compose.yml` themselves, because Docker was not available where they were written, and the real HTTPS certificate flow. Expect to fix small things on the first run, and tell me the exact error you see.
