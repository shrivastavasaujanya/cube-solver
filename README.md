# Cube solver

Learn to solve a 3x3 cube yourself. A short warm-up teaches the letters, then seven stages take you from scrambled to solved, on your own cube or on screen. Watch each stage, do it with hints, then do it on your own; the app explains why each pattern works and remembers your progress. "Moves to know" lets you practise the most common patterns until you can do them from memory.

It can also just solve your cube: photograph the six sides and follow about 20 animated turns. Everything runs in the browser, and photos are never uploaded.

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
