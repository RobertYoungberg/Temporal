# Temporal Matching Daily Email Agent

Sends a daily email summarizing a randomly selected concept from
**Temporal Matching → Area → Resource 1** on prism.sustainability-directory.com.

---

## Files

| File | Purpose |
|---|---|
| `agent.js` | Core script — pick concept, call Claude, send email |
| `scheduler.js` | Long-running daily scheduler (for hosted deployments) |
| `package.json` | Node dependencies |
| `.env.example` | Template for your secrets |

---

## Quick start (local machine)

### 1. Prerequisites
- Node.js 18+
- A Gmail account with 2-Step Verification enabled

### 2. Install dependencies
```bash
npm install
```

### 3. Create your .env file
```bash
cp .env.example .env
```
Edit `.env` with your values:

| Variable | Where to get it |
|---|---|
| `ANTHROPIC_API_KEY` | https://console.anthropic.com/settings/keys |
| `GMAIL_USER` | your Gmail address |
| `GMAIL_APP_PASSWORD` | https://myaccount.google.com/apppasswords |
| `RECIPIENT_EMAIL` | email address to receive the digest |

> **Gmail App Password**: Go to your Google Account → Security → 2-Step Verification → App passwords.
> Select "Mail" + "Other (custom name)", name it "Temporal Agent", copy the 16-char password.

### 4. Test with a preview (no email sent)
```bash
node --env-file=.env agent.js --preview
```

### 5. Send a test email right now
```bash
node --env-file=.env agent.js
```

### 6. Force a specific concept (0-23)
```bash
node --env-file=.env agent.js --concept 7
```

---

## Option A — Mac/Linux cron (simplest, runs on your machine)

Add a daily cron job that fires at 7:00 AM Mountain time:

```bash
crontab -e
```

Paste this line (update the path):
```
0 7 * * * cd /path/to/temporal-email-agent && /usr/local/bin/node --env-file=.env agent.js >> cron.log 2>&1
```

Check your Node path with: `which node`

---

## Option B — Railway (free tier, always-on cloud)

Railway gives you a free always-on container — perfect for a lightweight agent.

1. Push this folder to a GitHub repo
2. Go to https://railway.app → New Project → Deploy from GitHub repo
3. In Railway dashboard → your service → Variables, add:
   - `ANTHROPIC_API_KEY`
   - `GMAIL_USER`
   - `GMAIL_APP_PASSWORD`
   - `RECIPIENT_EMAIL`
   - `TZ=America/Denver`
   - `SEND_HOUR=7`
   - `SEND_MINUTE=0`
4. In Railway → Settings → Start command: `node scheduler.js`
5. Deploy — it runs `scheduler.js` which fires `agent.js` every day at 7 AM Mountain

---

## Option C — Render (free tier, cron job)

Render has a native Cron Job service type.

1. Push to GitHub
2. New → Cron Job on https://render.com
3. Build command: `npm install`
4. Schedule: `0 14 * * *` (7 AM Mountain = 2 PM UTC)
5. Start command: `node agent.js`
6. Add env vars in the Render dashboard

---

## Option D — GitHub Actions (no server needed)

Create `.github/workflows/daily-email.yml` in your repo:

```yaml
name: Daily Temporal Concept Email

on:
  schedule:
    - cron: '0 14 * * *'   # 7 AM Mountain (UTC-7 summer / UTC-6 winter)
  workflow_dispatch:        # also allows manual trigger

jobs:
  send-email:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm install
      - run: node agent.js
        env:
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
          GMAIL_USER: ${{ secrets.GMAIL_USER }}
          GMAIL_APP_PASSWORD: ${{ secrets.GMAIL_APP_PASSWORD }}
          RECIPIENT_EMAIL: ${{ secrets.RECIPIENT_EMAIL }}
```

Add secrets at: GitHub repo → Settings → Secrets and variables → Actions.
GitHub Actions is free for public repos and ~2,000 min/month for private repos.

---

## Concept rotation

24 concepts are included, rotating daily based on the date. The full cycle repeats every 24 days.

To add concepts, edit the `CONCEPTS` array in `agent.js`:
```js
{ name: "Your Concept Name", slug: "your-concept-slug" },
```
The slug must match the URL pattern at:
`https://prism.sustainability-directory.com/area/[slug]/resource/1/`

---

## Logs

- `agent.log` — every run by `agent.js`
- `scheduler.log` — scheduler heartbeat (when using `scheduler.js`)
- `cron.log` — cron stdout if using Option A
