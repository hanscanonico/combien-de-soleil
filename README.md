# Combien de soleil

How much sun a garden, a terrace or a window in France really gets, from IGN's laser survey: every roof, every tree, every hour of the year. https://soleil.vantage-ledger.com

- `docs/PLAN.md`: what it is, for whom, how it is calculated, how it looks.

## Run

`node server/serve.mjs 8840`, then http://127.0.0.1:8840. No dependency, Node 22 or later. `STATE=folder` keeps the counters there; `LIVE=1` reads the files again at each request.

## Test

- `node --test tests/*.test.mjs`: sun, shadows, links, PDF, server and till, over an invented corner of France (`tests/ign.mjs`). No network.
- `node tests/page.mjs chromium` (or `webkit`, `firefox`): the same corner in a real browser. Needs playwright-core.
- `node tools/typo.mjs`: French spacing in the page; `--check` only looks.
- `node tools/shadows.mjs chambord 588604 6725015`: calculated shadows against the ones in IGN's aerial photograph.
- `node tools/andrieux.mjs`: the hamlet that loses the sun every winter.

GitHub runs the first three on every change, the second in three browsers.

## Publish

`host/deploy <ssh name>` puts GitHub's `main` on the computer that serves the site, through ssh, since the repository is private. There, under `~/.local/share/soleil/`:

- `versions/<commit>/`: the last three versions. `now` points at the one running.
- `state/`: the counters, and later `offre.json` and `stripe.key`. Never overwritten, never in the repository.

To go back: `cd ~/.local/share/soleil/versions/<commit>/host && STATE=~/.local/share/soleil/state RUN_AS=$(id -u):$(id -g) docker compose up -d`.

The address goes through the Cloudflare tunnel of the `websites` repository (`server/tunnel.yml` there, plus a DNS record).

How much it is used, day by day: `docker exec soleil-web-1 node server/compte.mjs /state` on that computer.
