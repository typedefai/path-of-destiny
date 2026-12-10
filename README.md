# 八字仙途 · 原型

A working prototype for **Bazi: Path of Destiny** (八字仙途). It verifies the
art direction, 2.5D isometric presentation, DOM UI, SVG compass, and camera
interaction on desktop and mobile — and it already ships the deterministic
八字 charting core (四柱, 十神, 五行旺衰, 喜用神). Still missing: combat,
堪舆 simulation, backend, save system, and the real quest content.

## Run

```bash
npm install
npm run dev
```

Then open the printed local URL (default `http://127.0.0.1:5173`).

```bash
npm run typecheck   # TypeScript strict check
npm run test        # Vitest golden tests for the 八字 core
npm run test:watch  # watch mode
npm run build       # typecheck + production build
npm run preview     # serve dist/
```

If a clean `npm install` stalls on `fsevents` / `node-gyp`, run:

```bash
npm install --ignore-scripts
```

Vite's file watcher still works; the optional native watcher is not required.

## What to try

- **Drag** the scene to pan. Use the mouse wheel or `＋ / －` to zoom.
- On touch devices, drag with one finger and pinch with two.
- Click the character or the dialogue panel to advance the script.
- **堪舆** opens the 24-mountain compass; **转盘** spins the needle and updates
  the reading.
- **推演** opens the 命盘 panel: enter a solar birth date/time and birthplace
  longitude, then 推演命盘 computes 四柱, 十神, 五行旺衰, 身强/身弱 and
  喜用神/忌神. 示例 fills a verified reference chart.
- **行囊** shows a placeholder toast.
- In development, `window.__game` exposes the Phaser game and
  `window.__demoTimings` reports startup timings.

## 八字 core

`src/core/bazi/` is a pure, engine-free TypeScript module (designed to be
portable to Rust/WASM later). Conventions:

- Input: Gregorian date + Beijing time (UTC+8) + birthplace longitude.
- 真太阳时 = 平太阳时 + 均时差 + (东经 − 120°) × 4 分钟.
- 年柱 switches at 立春; 月柱 switches at the twelve 节 (solar terms).
- Solar terms are computed with a built-in low-precision solar-longitude
  algorithm (no data tables), accurate to roughly ±20 minutes, for 1900-2100.
- Day pillar derives from the Julian day count (anchor: 2000-01-01 = 戊午);
  23:00 true solar time rolls the day over (晚子时属次日).
- 身强/身弱 and 喜用神/忌神 are documented heuristics in
  `src/core/bazi/strength.ts` — deterministic, not authoritative.

Golden tests (`npm run test`) pin 四柱 against reference charts and the 2024
solar-term ephemeris.

## Mobile note

The prototype uses `Phaser.Scale.RESIZE` so the isometric scene fills portrait
screens and the DOM overlay stays aligned. The original brief mentioned FIT;
switching to FIT means also handling canvas letterboxing in the DOM layer.

## Stack

- Phaser 4.2.1 + WebGL (pinned)
- Vite 8 + TypeScript 7, strict
- Vitest for the 八字 core golden tests
- DOM/CSS UI; SVG for the compass
- All artwork is generated procedurally in `src/game/art/textures.ts`; there
  are no external image assets yet.

## Structure

```
src/
  main.ts                 game bootstrap + dev-only window.__game
  style.css               paper/ink HUD, responsive layout, compass + 命盘 panels
  core/
    bazi/                 pure 八字 engine: calendar, chart, strength, ten gods
  game/
    scenes/BootScene.ts   generates textures, starts Explore
    scenes/ExploreScene.ts camera, input, scenery, ambient motion
    art/iso.ts            isometric constants and coordinate helpers
    art/textures.ts       procedural paper, ground, mountains, characters
    art/random.ts         deterministic PRNG
  ui/
    ui.ts                 dialogue, buttons, toasts, loader
    compass.ts            SVG 二十四山 compass
    createrole.ts         命盘 form + result rendering (uses core/bazi)
```

Phaser stays at the presentation edge: the 八字 rules already live in the
pure `src/core/bazi/` module, and 堪舆/战斗 rules should follow the same
pattern (pure TypeScript or Rust/WASM, never inside scenes).
