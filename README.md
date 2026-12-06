<p align="center"><img src="app/mesis.png" alt="" width="96"></p>

<h1 align="center">Mesis</h1>

<p align="center">Design apparel on 3D garments. Export mockups, print files and a factory-ready tech pack.</p>

<p align="center"><img src="docs/images/demo.gif" alt="Mesis in use: a sprout drawing is added to a tee, the view is dragged round the tee to three-quarter, in close and to the back, the colorways are switched, the design moves to a hoodie that is turned too, and the tech pack editor opens" width="900"></p>

Drop your artwork on a tee, hoodie, cap, socks or lanyard and see it on a draped 3D garment at its real size. Try it in other colorways, then export everything a store or a factory needs: mockup pictures, a turntable video, print files at 300 DPI and an editable tech pack. It runs in your browser with Docker, or as a Windows desktop app. Your artwork never leaves your computer.

## What it does

- **Real 3D models, not AI:** your design goes on garments built in 3D from real sewing patterns. Nothing is AI-generated.
- **17 garments** at real measurements: tees, tank, polo, long sleeve, crewneck, hoodie, five jackets, cap, socks and three lanyards.
- **Artwork and text** placed on a flat panel or right on the 3D garment, with sizes in cm or inches, 25 bundled fonts, arched text, repeats and all-over prints.
- **Print finishes and fabrics:** puff, high-density, foil, glitter, flock, cracked print, flat and 3D embroidery; tie-dye, acid and stone washes; jersey, French terry, corduroy, denim, nylon, leather and more.
- **Colorways:** keep several sets of colors per design. The app warns when artwork would disappear on one of them.
- **Names and numbers:** one picture and print file per player for team orders, with checks for repeated numbers and missing sizes.
- **Exports:** mockups in six views, store sizes (Shopify, Etsy, Amazon, Instagram, Story), a 6 second turntable MP4, print files, and the design as a `.mes` file you can open again. Files saved as `.mockup`, from before the app was called Mesis, still open.
- **Tech pack:** a PDF with a technical drawing, artwork placements measured from the neck seam, a graded measurement table, construction, bill of materials and a "still to confirm" list. Every page can be edited before export, and the measurements also come as CSV.

<p align="center"><img src="docs/images/gallery.webp" alt="A sprout tee, a Curio's Pages tee front and back, an Overcast hoodie and cap" width="900"></p>

<p align="center"><img src="docs/images/colorways.webp" alt="The Overcast hoodie from the back in forest, oat and black" width="900"></p>

## Quick start

### In a browser, with Docker

```bash
docker compose up -d
```

Then open **http://localhost:8080**. Chrome or Edge work best, on a computer with a decent graphics chip, since the 3D runs in your browser. The container only serves the app and prints tech pack PDFs.

Without Compose: `docker build -t mesis .` then `docker run -p 127.0.0.1:8080:8080 mesis`. To let others on your network use it, publish the port as `8080:8080`.

### On Windows, with the installer

Download `Mesis-Setup-<version>.exe` from the Releases page and run it. It asks where to install, adds Start menu and desktop shortcuts, and opens `.mes` files when you double-click them. Uninstall it from Windows Settings, Apps. Your designs and the app's automatic copy are kept.

The installer is not code-signed yet, so Windows SmartScreen may say it is from an unknown publisher: choose **More info**, then **Run anyway**.

To build the installer yourself: `npm install`, then `npm run dist`. It is written to `dist/`. To run from source without installing, `npm start`, or double-click `Mesis.bat`.

### Without Docker

`npm install --omit=dev`, then `node server.mjs`, and open http://localhost:8080. Set `CHROME` to a Chrome, Edge or Chromium program for PDFs; without one, the tech pack downloads as HTML that you print to PDF.

<p align="center"><img src="docs/images/techpack.webp" alt="Two tech pack pages for the Overcast hoodie: the summary, and the back placement with measurements from the neck seam" width="900"></p>

## How it is built

| Folder | What is in it |
|---|---|
| `app/` | The app: plain JavaScript modules, three.js, no build step. `main.cjs` and `preload.cjs` are the Electron side |
| `server.mjs`, `Dockerfile` | The browser version: serves `app/` and prints PDFs with headless Chromium. `app/webhost.js` stands in for the desktop side |
| `rust/` | Embroidery, ink recoloring, washes and sharpening, compiled to `app/fast.wasm` by `build.sh` |
| `models/src/` | Sewing patterns, the cloth simulation that drapes them, and the Blender export |
| `models/out/` | The finished garments the app loads: a `.glb` mesh and a `.json` file of printable panels each |
| `models/blend/` | The same garments as Blender files, textures packed in, to open and change in Blender 4.1 or later |
| `build/` | The app icon. The installer settings are under `build` in `package.json` |

`npm test` runs the checks. `npx electron . --export design.mes outFolder` exports a design without opening the window; add `--video` for the turntable.

### Rebuilding a garment

Needs Python with `numpy`, `scipy` and `warp-lang` in `.venv`, an NVIDIA GPU, and Blender 4.1.

```bash
cd models/src
../../.venv/Scripts/python make.py hoodie   # sew and drape on the mannequin (cloth.py)
./b.sh hoodie export save                   # write models/out/hoodie.glb and models/blend/hoodie.blend
./preview.sh hoodie                         # both, plus a preview sheet in models/renders
```

## Contributing

Bug reports and ideas are welcome as issues. For code changes, please open an issue first so we can agree on the approach; see [CONTRIBUTING.md](CONTRIBUTING.md). Security problems: see [SECURITY.md](SECURITY.md).

## Licence

Copyright (C) 2026 the Mesis contributors.

Mesis is free software: you can redistribute it and modify it under the terms of the [GNU Affero General Public License](LICENSE), version 3 or (at your option) any later version. If you run a changed version for others over a network, you must offer them its source.

It bundles fonts and libraries under their own licences; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Designs and exports you make with it are yours.
