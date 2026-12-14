# Flurry

Turn VS Code into a quiet winter night: snow that changes like real weather, and a small cabin that reacts to your coding.

<!-- Demo GIF: record a short GIF of the editor snow and Winter Cabin, save it to media/demo.gif, and add a markdown image link here once your repository URL is set in package.json. -->

## Features

- **Random Weather:** Clear night, light flurry (20 flakes), steady snow (45 flakes), and brief winter gusts (80 flakes, ≤20 s), shifting naturally every 3–8 minutes.
- **Calm While Typing:** Editor snow clears while you type and gently returns after 5 seconds of rest.
- **Winter Cabin View:** A cozy sidebar scene with a warm cabin, chimney smoke, moon, piling snow, snowman, playful snow dog, and a looping 2+ minute winter hero sky-flight story.
- **Living Tree:** Each file save lights one bulb on the cabin tree (10 s cooldown); lighting all 24 bulbs illuminates the star.
- **Coding Moments:**
  - Errors drop to zero → **Aurora** across the night sky (5 min cooldown).
  - New error in your code → **Snow dog barks** (`Woof!` / `Arf!`).
  - Task passes (exit 0) → **Sleigh flyby**.
  - Task fails (non-zero) → **Snowman loses his hat** and hops it back on.
- **Christmas Countdown:** Local-time days until December 25 in the status bar (`Merry Christmas` on the day), with a click menu for all controls.
- **Frostlight Night Theme:** Optional dark winter theme (`Preferences: Color Theme` → **Frostlight Night**).

## Lightweight & Private by Design

- Zero runtime dependencies, no network calls, no telemetry, no sound.
- No VS Code core file modifications.
- Cabin canvas capped at 30 fps and pauses completely (0 fps) when hidden.
- Honors `workbench.reduceMotion`, `prefers-reduced-motion`, and disables editor snow in high-contrast themes.
- Active December 1 – January 6 by default (`flurry.yearRound` overrides).

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `flurry.enabled` | `true` | Enable or disable all Flurry effects |
| `flurry.editorSnow` | `true` | Show falling snow over code editors |
| `flurry.intensity` | `"auto"` | `auto`, `light`, `medium`, or `heavy` |
| `flurry.calmWhileTyping` | `true` | Hide editor snow while typing (5 s restore) |
| `flurry.moments` | `true` | Enable reactive cabin moments |
| `flurry.yearRound` | `false` | Stay active outside Dec 1 – Jan 6 |

## Commands

- `Flurry: Toggle Snow` — Turn all Flurry effects on or off
- `Flurry: Open Menu` — Open status bar QuickPick controls
- `Flurry: Change Weather` — Manually pick Clear Night, Light Flurry, Steady Snow, or Winter Gust
