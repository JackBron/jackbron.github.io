# The Recipe Box

A buildless recipe-card viewer at `/recipes/`. Serve the repository over HTTP
(for example, `python -m http.server 4173`) and open `/recipes/`.
There are no external scripts, fonts, services, or runtime dependencies.

Browse the rotary stack with the arrows, Left/Right keys, or a horizontal swipe.
Click a card or **Turn card over** (Space when a form/control is not focused)
to see its reverse. **Read closer** opens a larger, zoomable view. Cards with
more than two scans have extra back-side buttons. A single scanned side gets a
notes reverse, never an unrelated recipe. The URL remembers the selected card.

## Correcting the collection

**Organize the box** or **Edit this card** opens the editor. You can:

- Correct the title, divider, notes, or an optional checked transcription.
- Rotate individual scans, promote a side to the front, and attach another scan.
- Separate a side to create another independent card.
- Mark a recipe's title and sides reviewed; filter the remaining review queue.
- Undo catalog edits made in this visit.
- Import or export a complete `catalog.json`.

Attaching a scan transfers it from its previous card on save. Separating a side
creates a standalone card on save. Every original scan must remain on exactly
one card; imports reject missing, unknown, or repeated scans. Imports can be
undone. Unsaved form changes are discarded when another card is selected.

Edits are stored only in the current browser, under `recipebox.catalog.v1`.
Favorites use `recipebox.favorites.v1`. These are not account-backed and do not
sync across devices. Export periodically to keep a backup. To publish edits,
replace `recipes/data/catalog.json` with the exported file, then commit and push
through the repository's usual GitHub Pages workflow. No browser editor can
write directly to a GitHub Pages repository.

## Scans and initial catalog

`data/scans.json` inventories every original relative filename, its category,
stable ID, dimensions, locally recognized search text and suggested title.
`data/catalog.json` groups scan IDs into recipe cards. Recipe ingredients and
instructions remain in the facsimiles: OCR is used as a search aid, not as a
verified cooking transcription. Initial unverified titles and pairings are
explicitly marked for review. The source scans remain untouched outside this
repository. WebP copies are limited to 2400 pixels on the longest edge; small
thumbnails keep the organizer and card list lightweight. Only the selected card
and its neighbors load full-sized images.

The initial collection contains **364 recipe and reference cards, 501 scans,
and 135 cards with multiple sides**. All titles were named from visual review;
content continuations were matched manually rather than assuming alternating
front/back scans. The review checkboxes remain available for the owner's final
check. Twenty-seven scanned category dividers are represented in navigation.
Four unrelated postcard scans (two fronts and two backs) are excluded from the
web assets. `data/excluded-sources.json` records those exclusions so re-importing
does not accidentally add them again.

To prepare additional images, install Pillow and run:

```text
python recipes/tools/import-scans.py "<original-scan-directory>"
```

Stable IDs derive from source-relative filenames. The importer updates the scan
inventory and web assets; it deliberately does not overwrite an edited catalog.
New scans must also be assigned to cards in `catalog.json` before deployment.
The optional local Windows OCR helper uses the English Windows OCR feature:

```text
powershell.exe -NoProfile -File recipes/tools/read-scans.ps1
```

It writes local review output to the ignored `.recipe-work/` directory.

## Checks

```text
node --test recipes/test/catalog.test.mjs
node --check recipes/app.js
```

The catalog checks cover scan conservation through merge/split operations,
invalid imports, and search. Keep the home-page status as `wip` while the
collection's titles and scan pairings await review.
