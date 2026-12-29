# Aquarium Keeper

A 2D browser-based aquarium management game built with **HTML5 Canvas**, **CSS3**, and **vanilla JavaScript**. Zero external dependencies and zero paid APIs—runs 100% locally in any modern browser.

## Features

- **Separate Game Screens**: Main Menu (with Level Selection & Instructions), Playing, Paused, Game Over, Level Completed, and Victory screens.
- **Progressive Level Unlocking**:
  - **Level 1 (Easy)**: Interactive 3-step tutorial teaching feeding, cleaning, and water management (target score: `100`).
  - **Level 2 (Normal)**: Unlocks after Level 1; features 5 fish, faster cleanliness decay, and random waste particles (target score: `250`).
  - **Level 3 (Hard)**: Unlocks after Level 2; features 7 fish and rapid water-quality decay (target score: `450`).
- **Underwater Canvas Environment**: Multi-stop ocean gradients, animated sunbeams, curved sand floor, stones, branching coral, sunken treasure chest, swaying sea plants, rising bubbles, floating particles, and surface wave shimmer.
- **HUD & Animated Progress Bars**: Live **Level**, **Score**, **Timer**, **Coins**, **Fish** count, and animated progress bars for **Fish Health**, **Cleanliness**, and **Food Supply**.
- **Feeding Machine & Overfeeding Penalties**: Animated top-mounted feeder drops food pellets; excess uneaten food pollutes the tank and lowers fish health.
- **Cleaning & Water Quality System**: Fish and random events generate waste particles; use **Clean Tank** to clear waste and restore water quality.
- **Audio**: Procedural Web Audio API background music and sound effects with **Sound: On/Off** toggle.

## Controls

| Input | Action |
| --- | --- |
| Mouse | Click inside the tank to drop food or use the HUD/menu buttons |
| `F` or `Space` | Drop food |
| `C` | Clean the tank |
| `B` | Buy a fish |
| `P` or `Escape` | Pause or resume |
| `M` | Mute or unmute sound and music |

## Project Structure

```text
aquarium-keeper/
├── index.html          # HTML5 layout, HUD, screens, and canvas
├── style.css           # Underwater theme, gradients, animated bars, responsive layout
├── script.js           # Game loop, entities, Web Audio, level progression, localStorage
├── README.md           # Project documentation
├── .gitignore          # Git ignore rules
└── assets/
    ├── images/         # Optional custom image assets
    └── sounds/         # Optional custom sound assets
```

## Browser Support

Aquarium Keeper works in modern browsers that support HTML5 Canvas, Web Audio, and `localStorage`.

## How to Run Locally

Open `index.html` directly in any modern web browser, or run a local static server:

```bash
python -m http.server 8000
```

## Saved Progress

Unlocked levels and selected aquarium state are stored locally in the browser. Clearing site data resets the save.
