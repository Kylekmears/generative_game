# Block Breaker

A mobile-first block breaker (Breakout-style) game built with React, TypeScript, jQuery, HTML5 canvas, and CSS.

- **Score** is shown in the top-left corner (jQuery drives the pop animation on scoring).
- A **bouncing ball** breaks a grid of **bricks** at the top of the screen.
- A **paddle** near the bottom is controlled by **touch drag** (jQuery-bound `touchstart`/`touchmove` handlers), with mouse-drag support for desktop testing.
- 3 lives; the game ends when all bricks are cleared (win) or all lives are lost (game over).

## Play it live

This repo deploys to GitHub Pages via GitHub Actions on every push to `main`.

1. In the repo settings, go to **Settings → Pages** and set **Source** to **GitHub Actions** (one-time setup).
2. Push/merge to `main` — the `Deploy to GitHub Pages` workflow (`.github/workflows/deploy.yml`) builds the app and publishes it.
3. Visit `https://<your-github-username>.github.io/generative_game/`.

## Local development

```bash
npm install
npm run dev
```

Open the printed local URL on your phone (or with your browser's device toolbar) to test touch controls.

## Build

```bash
npm run build
npm run preview
```
