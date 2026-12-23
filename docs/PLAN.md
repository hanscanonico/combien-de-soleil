# Combien de soleil: design of record

"Combien de soleil chez vous ?"

Type any address in France. Your own street appears as a plaster model on a round table, every roof, hedge and tree in its place, and the sun of today crosses it. Touch your terrace, your vegetable patch or a window on the second floor: the page says how many hours of sun that spot gets, month by month, and what stands in the way. Draw the building a neighbour wants to put up: the page says what it takes from you.

The site is meant to be able to earn money (asked by the owner on 2026-12-23, for this project only). It stands alone: it is not listed in the gallery of the websites collection.

## Who comes, and what they need

| Visitor | Moment | Needs |
|---|---|---|
| Somebody buying or renting | visited once, in November, at six in the evening | sun in the living room in June, in December, floor by floor |
| Somebody with a garden | choosing where the vegetables, the terrace or the pool go | the hours of every corner, not of the town |
| Somebody whose neighbour builds | a sign on the fence, two months to react | before and after, in hours, on paper |
| Somebody who builds | wants to know what the project takes from the neighbours | the same study, from the other side |

What exists (looked at on 2026-12-23): Domovalia sells an address report for 4.99 €, sun counted from buildings and relief, trees drawn but their shade not counted; Shadowmap is a subscription (10 a month for homes), its detailed trees in France cover Paris only; JveuxDuSoleil shows café terraces in a few towns; a surveyor's study costs from 1,500 to 3,500 € according to a site of construction lawyers. Nobody was found who counts trees at half a metre all over France, or gives a private person a before-and-after study in hours for a small price.

## Free and paid

Everything on the screen is free, without an account: the model, the hours, the map, the neighbour's project.
What can be sold is the document: a PDF file one hands to a buyer, a neighbour, an architect or a town hall. Until the owner has opened a payment account and registered an activity, the document is free as well, and the page says so without announcing prices. The switch is two files on the server (`offre.json` with the price and the seller's details, `stripe.key`); nothing in the page has to change, and the till refuses to open while a detail the law asks for is missing.

The document is always shown before it is bought. No subscription, no countdown, no "only today".

## What the page may say

Facts, hours, dates, sources and limits. Never a legal opinion ("you will win", "this is a nuisance"): that is a reserved profession. It links to the official pages (service-public.fr) instead. The study says on its first page that it is a calculation, not an expert's report.

## Privacy

An address is somebody's home. The search and all the data go from the visitor's browser straight to IGN, the national mapping agency; our server never sees the address. The place stays in the part of the web address after `#`, which browsers do not send. A study is kept in that same part of the address (`public/lien.mjs`: place, spots, buildings added, things removed), so a link is enough to find it again or send it. We count events without any detail (visits, models, spots, maps, projects, files, links, purchases), per day, no cookie, no visitor number.

## Data (all under Licence Ouverte 2.0, commercial use allowed, source to be named)

| What | From | Detail |
|---|---|---|
| Heights of everything (roofs, trees, ground) | IGN LiDAR HD, surface model | 0.5 m, 300 × 300 m around the place; 2 m, 1.2 × 1.2 km |
| What it is (building, vegetation, ground, water) | IGN LiDAR HD, class map | 0.5 m |
| Relief near | IGN RGE ALTI | 25 m, 12 × 12 km |
| Relief far, abroad too | SRTM through IGN | 250 m, 120 × 120 km |
| Façades, floors | IGN BD TOPO, buildings | outlines |
| Photograph | IGN BD ORTHO | 0.2 m |
| Addresses | Base Adresse Nationale, through IGN | |
| Sunshine really measured | Météo-France, monthly climatological data | stations, 1991 to 2020 |

Where the laser survey is missing (2 towns out of 60 tried), the older surface model made from photographs takes its place and the page says the result is coarser.

## The calculation

1. **Sun**: position to 0.01°, with refraction, in legal time (summer time included). Lambert-93's north is not true north (up to 6° off in Brittany, 25 minutes of sun): the angle is corrected.
2. **One spot**: the skyline seen from it, 0.25° by 0.25°, through the four nested maps, with the curve of the Earth. For each direction: how high, how far, and what (building, tree, relief). Then every day of the year, five minutes by five minutes, against that skyline.
3. **Every spot at once** (the map): for each of 120 directions the grid is swept in lines from the sun's side; a stack of the obstacles still visible gives each cell its skyline in constant time. 360,000 cells, whole year, in a worker, a few seconds.
4. **Trees** are counted apart: an opaque crown; the visitor says whether they keep their leaves all year, lose them in winter, or should not count at all, since nobody else knows.
5. **Clouds**: the hours above are those of a clear sky. Next to them, the hours to expect, from the share of possible sunshine really measured at the nearest station, month by month.
6. **A project**: a box or a gabled house set on the model, or a building or tree taken away; the same calculation again; the difference in hours.

## Proof

- Unit tests of the sun against published ephemerides, of the projection against IGN's figures, of the sweep against the slow way.
- Shadows computed for the day of an aerial photograph laid over the shadows in the photograph.
- Les Andrieux (Valgaudemar, Hautes-Alpes): the hamlet that loses the sun for a hundred days and celebrates its return on 10 February. The calculation finds 101 to 113 days depending on the house, back between 10 and 15 February.
- Results on 2026-12-23: at Chambord the calculated shadows agree with the photographed ones on 93 % of the ground; in seven other towns on 76 to 87 %, where cars, awnings and things changed between the two flights count as errors. Moving the calculated shadows by a metre makes every one of the eight worse.

## Look

**The world**: the architect's plaster model under a lamp that plays the sun, which French schools of architecture call a *héliodon*; and the railway posters that sold the sun of the Riviera, "le soleil toute l'année": flat strong colours, long violet shadows.

- **Colour**: sun `#FFC31F`, plaster `#FFF3DA`, shadow `#5B57A6`, ink `#241F55`, leaf `#4F9A5B`, pin `#F0452E`. Yellow always means sun, violet always means shade, on the model, in the diagrams and on the page itself: nothing else is yellow or violet. Neutral surfaces are white and a very pale violet, never cream.
- **Type**: chosen by looking at specimens in these colours (see the end of this file).
- **Layout**: the table is the page. The model stands on it, round, with a compass around its edge and the three hoops of the sun (June, equinox, December) above. The front page shows Bram (Aude), a village built in circles around its church: a sundial by itself. In the tool the model fills the window and the answers stand beside it (under it on a phone).
- **The one memorable thing**: you take the sun in your hand. Drag it along its hoop, the hour changes; from hoop to hoop, the season does. The sliders say and do the same for keyboards and small screens.

Not used: uppercase eyebrows, middle dots, numbered markers, cards in rows, gradients as decoration, arrows on buttons, slogans.

## Parts

```
public/   the page: no framework, no build step
  sun.mjs        sun, legal time, Lambert-93
  data.mjs       IGN's services
  skyline.mjs    one spot
  sweep.mjs      every spot (runs in worker.mjs)
  model.mjs      the plaster model, WebGL 2; scene.mjs moves it
  page.mjs       address, time, front page; tool.mjs, project.mjs, dossier.mjs its four tabs
  pdf.mjs        writes the file in the browser
  lien.mjs       a study as a link; vente.mjs the terms of sale
server/   serve.mjs files, compte.mjs counts, caisse.mjs payment when it is switched on
tools/    what prepares the data that ships with the page
tests/
host/     how it runs on the owner's machine
```

## Order of work

1. Sun, projection, skyline, sweep, with their tests; Les Andrieux.
2. The model.
3. The tool: address, spot, calendar, map.
4. The project next door.
5. The document.
6. Front page, proof, sources, legal pages.
7. Server, counts, payment switched off; publish.
8. Then: a view from the street with the sun's path drawn on it (Panoramax photographs, open; Google Street View if the owner provides a key), pages by town.
