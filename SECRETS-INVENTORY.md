# Secrets Inventory (names only — NO values)

Last verified: 2026-12-24

Purpose: answer "where are all these API keys stored so we don't lose them?"
without ever putting a secret value in git or chat. Values live in LastPass;
this file records names, locations and recovery notes only.

## Canonical vault

- **LastPass** (`2823phillip@gmail.com`), group **`Askeo/`** — cloud-synced,
  so it is the recoverable master copy for everything below.
- CLI: `lpass` v1.6.2 (`/opt/homebrew/bin/lpass`). Session established with
  `LPASS_ASKPASS=$HOME/.config/lpass/askpass.sh LPASS_DISABLE_PINENTRY=1
  LPASS_AGENT_TIMEOUT=0 lpass login 2823phillip@gmail.com`. The askpass helper
  shows a native macOS hidden-answer dialog so the master password/MFA is
  entered by the user, never by Hermes or in chat. `LPASS_AGENT_TIMEOUT=0`
  keeps the agent alive for headless access.
- **`lpass` can READ attachments (`show --attach=... --quiet`) but cannot UPLOAD
  them** — attaching a file requires the LastPass browser UI. For that reason
  the `.p8` is also kept as a `.txt` copy (LastPass rejects the `.p8`
  extension); rename to `.p8` on retrieval.

## Vault items (`Askeo/` group)

| Item | Holds |
|---|---|
| `Askeo/App Store Connect Hermes API` | Active **Admin** ASC API key `X4CVUC5G52` (the only active key), Issuer ID, Team ID, and attachment `att-4443843193097268278-69922` (`AuthKey_X4CVUC5G52.txt`, byte-identical to the working `.p8`). Drives `scripts/upload-testflight.sh`. |
| `Askeo/Fly smartlift-api Secrets` | `DATABASE_URL`, `CORS_ORIGINS`, `OPENROUTER_API_KEY`, `NOUS_API_KEY`, `ADMIN_BOOTSTRAP_SECRET` (captured from the running machine's env). |
| `Askeo/Fly askeo-meal-planner-api Secrets` | `DATABASE_URL`, `APP_ENCRYPTION_KEY`, `APP_SECRET_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CREDENTIALS_JSON`, `CALENDAR_OAUTH_SUCCESS_URL`, `FRONTEND_URL`. |
| `Askeo/SmartLift Production DATABASE_URL` | Legacy single-item copy of the production Postgres URL (pre-dates the Fly backfill). |
| `Askeo/Askeo`, `Askeo/SmartLift` | Pre-existing account items. |

## Other stores (names only)

- **Fly.io secrets are write-only**: `fly secrets list` shows names, values
  cannot be read back via CLI. Recovery is now via the LastPass items above;
  re-set with `fly secrets set KEY=VALUE -a <app>`.
- **Local `.env` files, gitignored, single-copy on this Mac:**
  - `askeo/repo/backend/.env`: `MUSCLEWIKI_API_KEY`, `NOTION_TOKEN`
  - `askeo/repo/frontend/.env`: `VITE_API_BASE`, `VITE_GOOGLE_CLIENT_ID`
  - `meal-prep-organizer/backend/.env`: `APP_ENCRYPTION_KEY`, `APP_SECRET_KEY`
    (also in the Fly note now)
  - `meal-prep-organizer/frontend/.env.production`: `VITE_API_BASE`, `VITE_GOOGLE_CLIENT_ID` (committed, public values)
  - `trading-bot/.env`: `ALPACA_API_KEY`, `ALPACA_SECRET_KEY` — was tracked in
    one commit. History was rewritten 2026-12-24 (`git filter-branch
    --index-filter`, then reflog expire + `gc --prune=now`); no `.env` blob is
    reachable and the local file was removed. The remote
    `github.com/phillip28237/trading-bot` is unreachable (404 / keychain error),
    so no force-push was possible. Keys still need rotation at Alpaca and a
    fresh gitignored `.env` if that bot is used again.
- **Local credential files / keychain:** meal-planner `backend/credentials.json`
  and `token.json` (Google OAuth, gitignored), `~/.fly/config.yml` (Fly token),
  `~/.ssh/id_ed25519` (GitHub SSH key), `~/.hermes/.env` (Slack tokens plus
  settings), `~/.hermes/auth.json`, macOS login keychain (Apple Development
  cert + private key, `gh:_refreshable:github.com`), and
  `~/.appstoreconnect/private_keys/AuthKey_X4CVUC5G52.p8` (mode 600).
- **Google OAuth client secrets in `~/Downloads/`**: three
  `client_secret_*.apps.googleusercontent.com.json` files plus a Google client
  `.plist`. Not in the vault yet.

## Recovery notes

- The ASC `.p8` is a PEM private key and is downloadable **once** from ASC. If
  lost, revoke the key and mint a new one; the vault attachment is the backup.
- Cloud-managed distribution signing requires an **Admin** ASC API key; a
  Developer-role key authenticates to the ASC API but cannot cloud-sign. The
  Developer key `B9HJ58PBRZ` was revoked 2026-12-24 (ASC API returns 401); its
  local copies were removed.
- `scripts/upload-testflight.sh` reads Key ID / Issuer ID from the vault note,
  uses the local `.p8`, and can restore it from the attachment via
  `ASC_ATTACHMENT_ID`. No credentials in the script.

## Open items

- Revoke the Alpaca **paper** key that was exposed in `trading-bot/.env` (only
  the user can do this in the Alpaca dashboard at `app.alpaca.markets`). The bot
  hardcodes `ALPACA_PAPER = True` / `https://paper-api.alpaca.markets`, so these
  are paper-trading credentials — no real money can move. Rotation is hygiene,
  not urgent; the local `.env` was removed and history is clean, so the old key
  values no longer exist on this machine. Generate a fresh paper key and a
  gitignored `.env` only if that bot is used again.
- Optional: backfill the local-only `.env` keys and Google OAuth files above.
