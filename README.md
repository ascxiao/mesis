# Mockup Generator

Desktop app for designing apparel on 3D garments. It exports mockup pictures, turntable videos, print files and an editable tech pack (PDF and CSV).

## Run

Double-click `Mockup Generator.bat`. The first start installs Electron, so it needs Node.js and an internet connection. After that it works offline.

`npm test` runs the checks. `npx electron . --export design.mockup outFolder` exports a design without the window; add `--video` for the turntable.

## Layout

| Folder | What is in it |
|---|---|
| `app/` | The app: plain JavaScript, three.js, Electron. `fast.wasm` is built from `rust/` |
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
