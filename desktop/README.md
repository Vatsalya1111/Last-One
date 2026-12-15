# Windows version

A small Electron shell around the built frontend. It needs no internet and no server, and uses the integrated graphics chip unless started with `--dedicated-gpu`. F3 shows live figures, F11 is full screen.

To build `out/LAST-ONE.exe`: run `npm run build` in `frontend`, copy `frontend/dist` to `desktop/game`, then run `npm install` and `npm run dist` in `desktop`.
