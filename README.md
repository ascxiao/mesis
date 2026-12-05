# Mockup Generator

Designs apparel on 3D garments, in a web browser or as a desktop app. It exports mockup pictures, turntable videos, print files and an editable tech pack (PDF and CSV).

## Run in a browser, with Docker

```bash
docker compose up -d
```

Then open http://localhost:8080. Or without Compose: `docker build -t mockup-generator .` and `docker run -p 127.0.0.1:8080:8080 mockup-generator`.

The 3D work runs in your browser, so use a computer with a decent graphics chip; Chrome or Edge work best. Your artwork stays in the browser: the container only serves the app and prints tech pack PDFs with Chromium. Designs save as `.mockup` files, and exports download as one ZIP. To let others on your network use it, change the port in `docker-compose.yml` to `"8080:8080"`.

Without Docker: `npm install --omit=dev`, then `node server.mjs`. Set `CHROME` to a Chrome, Edge or Chromium program for PDFs; without one, the tech pack comes as HTML that you print to PDF from the browser.

## Run as a desktop app (Windows)

Double-click `Mockup Generator.bat`. The first start installs Electron, so it needs Node.js and an internet connection. After that it works offline.

`npm test` runs the checks. `npx electron . --export design.mockup outFolder` exports a design without the window; add `--video` for the turntable.

## Layout

| Folder | What is in it |
|---|---|
| `app/` | The app: plain JavaScript, three.js, Electron. `fast.wasm` is built from `rust/` |
| `server.mjs`, `Dockerfile` | The browser version: serves `app/` and prints PDFs. `app/webhost.js` stands in for the desktop side |
| `rust/` | Embroidery and ink recolouring. `build.sh` tests it and rebuilds `app/fast.wasm` |
| `models/out/` | The finished garments the app loads (`.glb` mesh and `.json` panels) |
| `models/src/` | Sewing patterns, cloth simulation and export that make them |

## Rebuild a garment

Needs Python with `numpy`, `scipy` and `warp-lang` in `.venv`, an NVIDIA GPU, and Blender 4.1.

```bash
cd models/src
../../.venv/Scripts/python make.py hoodie   # sew and drape on the mannequin (cloth.py)
./b.sh hoodie export                        # write models/out/hoodie.glb
./preview.sh hoodie                         # both, plus a preview sheet in models/renders
```
