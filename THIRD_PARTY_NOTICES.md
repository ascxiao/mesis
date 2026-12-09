# Third-party notices

Mesis is licensed under the GNU Affero General Public License, version 3 or later (see `LICENSE`). It includes or uses the following work by others, each under its own license.

## Shipped with the app

| What | License | Copyright | Where |
|---|---|---|---|
| [three.js](https://threejs.org) 0.187 | MIT | © 2010-2026 three.js authors | `node_modules/three`, installed by npm |
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) 0.10 | MIT | © 2018 Garrett Johnson | `node_modules/three-mesh-bvh`, installed by npm |
| 21 fonts from [Fontsource](https://fontsource.org) 5.1.0 | SIL Open Font License 1.1 | Their authors, listed in the file | `app/fonts/OFL.txt` |
| 4 fonts from Fontsource 5.1.0 | Apache License 2.0 | Their authors, listed in the file | `app/fonts/LICENSE-Apache-2.0.txt` |

The fonts are redistributed unmodified. Fonts with a Reserved Font Name keep it: a changed version must be renamed.

The Windows installer also contains [Electron](https://www.electronjs.org) (MIT), which includes Chromium and its components. Their licenses are installed next to the program as `LICENSE.electron.txt` and `LICENSES.chromium.html`.

## Used to run or build it, not included in this repository

| What | License | Used for |
|---|---|---|
| [Electron](https://www.electronjs.org) | MIT | The desktop app, downloaded by npm |
| [electron-builder](https://www.electron.build) and [NSIS](https://nsis.sourceforge.io) | MIT, zlib | Making the Windows installer |
| [Chromium](https://www.chromium.org) (Debian package in the Docker image) | BSD-3-Clause and others | Printing tech pack PDFs in the browser version |
| [Node.js](https://nodejs.org) (Docker base image `node:22-bookworm-slim`) | MIT and others | Running `server.mjs` |
| [Blender](https://www.blender.org) 4.1 | GPL-2.0-or-later | Exporting the garment models (`models/src/blend.py`) |
| [NVIDIA Warp](https://github.com/NVIDIA/warp), NumPy, SciPy | Apache-2.0, BSD-3-Clause | The cloth simulation that drapes the garments |

The Docker image also contains Debian packages under their own licenses. Their copyright files are in `/usr/share/doc/*/copyright` inside the image.

## Made for this project

The garment patterns, cloth simulation, 3D models in `models/out`, garment thumbnails, icons, logo, the embroidery, wash and sharpening code in `rust/`, and the MP4 writer were made for this project and are covered by `LICENSE`. Garment measurements are based on public size charts; the source is noted at the top of `app/specs.js`.

## Artwork in the screenshots

The designs shown in `docs/images` and on the website ([ascxiao/mesis-site](https://github.com/ascxiao/mesis-site)) (the sprout drawing, Overcast, Curio's Pages, Waeland Studios, Pikoyball, Transcendence and Alyansa) are by kaluroos, the author of Mesis, and appear only as examples of what the app makes. They are not covered by `LICENSE`: all rights reserved, and they may not be reused.
