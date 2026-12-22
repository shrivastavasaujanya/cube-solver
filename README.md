# Cube solver

Photograph the six sides of a scrambled 3x3 cube, check the detected colours, and follow an animated solution of about 20 turns. Or switch to Learn and be taught the seven-stage beginner method on your own cube, with hints and single-stage practice. Everything runs in the browser: photos are never uploaded.

## Run it

Serve this folder with any static web server, for example `python3 -m http.server`, and open the address it prints. The live camera needs `https` or `localhost`.

## Files

- `solver.js`: cube model, validation, scan repair and two-phase solver
- `vision.js`: finds the cube face in a photo and reads its colours
- `geometry.js`, `cube3d.js`: sticker positions and the 3D view
- `learn.js`: the beginner-method teacher; gives the next step from any position
- `app.js`, `index.html`: the interface

## Cube colours

The app assumes the standard layout: white opposite yellow, green opposite blue, red opposite orange.
