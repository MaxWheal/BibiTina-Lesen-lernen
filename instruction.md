# Instruction: Adding a new image / level (for use with OpenCode)

This document is a self-contained runbook. Follow it exactly to add a new
Wimmelbild image with words and bounding boxes. **No code research is needed** –
everything you need is listed here.

---

## 1. How levels work (concept)

A "level" = one image + a list of words, each with a normalized bounding box.

Levels live in **static JSON files** and are merged at runtime with
user-created levels from IndexedDB. New content requires **no source code
change** for the games themselves.

There are two supported ways to add a level:

- **A. Editor UI (recommended)** – draw boxes visually in the browser, then
  export JSON.
- **B. Manual JSON** – write the level JSON by hand and place the image file.

---

## 2. Files to change (Option B – manual)

| File | Purpose |
| --- | --- |
| `public/wimmelbilder/<name>.jpeg` | The image. (Or skip this and use an external URL.) |
| `public/levels/<id>.json` | The level definition. |
| `public/levels/levels.json` | The manifest – register the new file here. |
| `src/app/pages/editor.ts` | **Only** to make the image appear in the editor’s thumbnail picker (add its path to the `LOCAL_IMAGES` array). |

### 2.1 The image

- Local: copy the file into `public/wimmelbilder/` (JPEG/PNG/WebP all work).
- External: use a full URL in `image.src` (see §3). Display works directly;
  no CORS is needed for `<img>`/background use.

### 2.2 The level JSON – exact schema

Create `public/levels/<id>.json`:

```json
{
  "id": "mein-bild",
  "title": "Titel des Bildes",
  "image": {
    "src": "wimmelbilder/mein-bild.jpeg",
    "credit": ""
  },
  "words": [
    { "word": "Pferd", "box": { "x": 0.38, "y": 0.52, "w": 0.18, "h": 0.30 } }
  ]
}
```

Rules:

- `id` must be **unique**, lowercase, kebab-case (`mein-bild`). If it equals a
  built-in id it will **override** that built-in level.
- `image.src` is either a path **relative to the app root** (e.g.
  `wimmelbilder/mein-bild.jpeg`) or a full external URL (e.g. a Wikimedia
  Commons `thumb.wikimedia.org/…` URL).
- `image.credit` is optional (shown nowhere currently; keep `""`).
- `words` is a list of `{ word, box }`. Umlauts in words are fine.

### 2.3 The bounding box convention

Coordinates are **normalized to the image**, range `0..1`, relative to the
image’s **original** width/height (referred to `fullWidth`, `fullHeight`):

```
x = pixelLeft   / fullWidth
y = pixelTop    / fullHeight
w = pixelWidth  / fullWidth
h = pixelHeight / fullHeight
```

- `x`, `y` = top-left corner of the object.
- `w`, `h` = width/height of the object.
- Constraints: `0 ≤ x`, `x + w ≤ 1`, `0 ≤ y`, `y + h ≤ 1`. Keep `w,h ≥ 0.02`.
- Make boxes a little **generous** (the whole object must sit inside) so small
  fingers still hit them in the search game.

They scale automatically with the displayed size, so you never hardcode pixels.

### 2.4 Register in the manifest

In `public/levels/levels.json`, add the **relative path** to the `levels` array:

```json
{
  "levels": [
    "levels/reitturnier.json",
    "levels/pferdeherde.json",
    "levels/im-internet.json",
    "levels/mein-bild.json"
  ]
}
```

### 2.5 Surface new image in the editor thumbnails (optional)

`src/app/pages/editor.ts` contains a hardcoded list:

```ts
const LOCAL_IMAGES = [
  'wimmelbilder/reitturnier.jpeg',
  ...
];
```

Append your new path (e.g. `'wimmelbilder/mein-bild.jpeg'`) so it shows up as a
thumbnail in the editor. This is a UI convenience only; the games load levels
from the manifest, not from this list.

---

## 3. Option A – the Editor UI (no manual coordinates)

1. Start the app: `npm start`, open `http://localhost:4200/editor`.
2. To edit an existing level: click it in the list. To add a new one: click
   **„➕ Neues Level anlegen“**.
3. Choose the image via URL, file upload, or a built-in thumbnail (§2.5).
4. **Tap the image** to create a box; **drag a box** to move it; **drag its
   corner handle** to resize. Boxes and words are listed in the right panel.
5. Type the word for each box (or use the „Feineinstellung“ number fields for
   exact `x/y/w/h` in `0..1`).
6. Click **„💾 Speichern“** (stores in IndexedDB) and/or **„⬇ Exportieren“**
   to download `<id>.json`.
7. A downloaded JSON can be committed as `public/levels/<id>.json` + registered
   in `levels.json` (§2.2–2.4) to become a permanent, portable level.

> Note: changes saved to IndexedDB only exist in that browser. Export to JSON
> to persist them as files.

---

## 4. Verify

1. `npm run build` (must finish without errors).
2. `npm start` → home page shows the new level card with its title and
   sample words.
3. Play both modes:
   - **Wortsuche** `/level/<id>/wortsuche` – tap the object; a hit shows `✓`
     and advances.
   - **Bildausschnitt** `/level/<id>/bildausschnitt` – a zoomed crop of the
     box is shown; the child picks word / first letter / types it.

If a tap misses or the crop looks off, the box is misaligned – nudge it in the
editor (§3.5) or adjust the numbers in the JSON (§2.3), then re-test.

---

## 5. Reference details (so you don’t have to look them up)

- **Games load levels** via `LevelService.getLevels()`, which reads
  `levels/levels.json`, fetches each file, then merges IndexedDB custom levels
  over built-ins by `id`.
- **Word display** is uppercase by default (`Settings.capitalLetters = true`).
- **Word search** orders words shortest-first and hits with a `0.015` pad in
  normalized units.
- **Crop rendering** (in `crop-game.ts`) – for object box `{x,y,w,h}` the CSS is:
  - `background-size: (100/w)% (100/h)%`
  - `background-position: (x/(1-w)·100)% (y/(1-h)·100)%`
  You normally never touch this; it is listed only for reference.
- **Routes**: home `/`, editor `/editor`, settings `/einstellungen`,
  word search `/level/:id/wortsuche`, crop game `/level/:id/bildausschnitt`.
