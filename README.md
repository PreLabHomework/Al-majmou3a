# Al Majmoua

My dad's graded Pokemon slabs in a 3D display case. Search by cert number, see what each one cost and what it goes for now, in riyals or dollars.

**[Open the site](https://prelabhomework.github.io/Al-majmou3a/)**

- `index.html` is the slab page. `sealed.html` has the sealed boxes and singles (`data/sealed.json`, `data/singles.json`). `cards.html` is the older raw card tracker and scanner.
- `data/slabs.json` is the slab list, `data/coming.json` is slabs bought but not photographed, `data/prices.json` is current prices.
- `slabs/` has three pictures per slab: card, label and shelf.

No build step, GitHub Pages serves `main`. Run `node check-encoding.js` before committing, and bump `CACHE` in `sw.js` on each release.

Prices come from PriceCharting and Collectr. For daily updates, add a free pokemonpricetracker.com key as an Actions secret named `PRICE_API_KEY`.
