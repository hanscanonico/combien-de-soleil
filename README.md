# Combien de soleil

How much sun a garden, a terrace or a window in France really gets, from IGN's laser survey: every roof, every tree, every hour of the year. https://soleil.vantage-ledger.com

- `docs/PLAN.md`: what it is, for whom, how it is calculated, how it looks.

## Run

`node server/serve.mjs 8840`, then http://127.0.0.1:8840. No dependency, Node 22 or later. `STATE=folder` keeps the counters there; `LIVE=1` reads the files again at each request.

## Guides

Three pages for people who come with a question, each with a drawing to play with and figures of its own: `/quel-etage` (which floors get sun in the twenty largest towns), `/voisin-construit` (what a new building takes from a terrace, and what the law allows), `/ou-mettre-le-potager` (where to put a vegetable bed). Every `public/*.html` is a page: the server finds it, and announces it to search engines.

Their figures are calculated, then written into the pages:

- `node tools/etages.mjs page`: the floors, from `public/etages.json`. `measure` and `gather` made that file, from 154 squares of 300 m around twenty town halls.
- `node tools/jardins.mjs`: the two imaginary gardens, by the calculation that also draws them (`public/jardin.mjs`).
- `node tools/roi.mjs page`: both sides of a wall of the King's garden in Versailles, from `tools/roi.json`, which `measure` made.
- `node tools/images.mjs http://127.0.0.1:8840`: the pictures, taken from the site itself. Needs playwright-core.

A link may say what to open first, at its end: `;vavril` for the map of April (or any other of `PERIODS` in `public/lien.mjs`), `;vprojet` for the project.

## Test

- `node --test tests/*.test.mjs`: sun, shadows, links, PDF, server and till, over an invented corner of France (`tests/ign.mjs`). No network.
- `node tests/page.mjs chromium` (or `webkit`, `firefox`): the same corner in a real browser. Needs playwright-core.
- `node tools/typo.mjs`: French spacing in the pages. With `--check` it only looks, and so do `etages.mjs page`, `jardins.mjs` and `roi.mjs page`.
- `node tools/shadows.mjs chambord 588604 6725015`: calculated shadows against the ones in IGN's aerial photograph.
- `node tools/andrieux.mjs`: the hamlet that loses the sun every winter.

GitHub runs the first three on every change, the second in three browsers, and checks that the guides quote the figures that are calculated.

## Publish

`host/deploy <ssh name>` puts GitHub's `main` on the computer that serves the site, through ssh: that computer needs no access to GitHub. There, under `~/.local/share/soleil/`:

- `versions/<commit>/`: the last three versions. `now` points at the one running.
- `state/`: the counters, `indexnow.key`, and later `offre.json` and `stripe.key`. Never overwritten, never in the repository.

To go back: `cd ~/.local/share/soleil/versions/<commit>/host && STATE=~/.local/share/soleil/state RUN_AS=$(id -u):$(id -g) docker compose up -d`.

The address goes through the Cloudflare tunnel of the `websites` repository (`server/tunnel.yml` there, plus a DNS record).

A page that is new or has changed is announced to Bing, and to the engines that draw on it, by `docker exec soleil-web-1 node server/annoncer.mjs /the-page` on that computer. Google learns it from its own Search Console.

How much it is used, day by day: `docker exec soleil-web-1 node server/compte.mjs /state` on that computer.
