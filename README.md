# Decodify: Decode December Online Preliminary Starter

## Team Build Summary

This build keeps the Decodify baseline and adds eighteen playable levels across
two connected worlds, a
double-jump hero, a hopping Bouncer enemy, bonus gems, named NPC cast members,
and a night theme. It also adds a synthesized looping soundtrack and gameplay
sound effects with a persistent mute toggle. The workshop art and mechanics are
replaced with an original `Meadow-to-Night` progression that teaches springs
and moving platforms before testing double-jump timing, then continues into the
Moonlit Highlands with colorful crystal, lava, and frost biomes, key gates,
hidden passages, checkpoints, NPC lore, and vertical climbs.

### Added levels

| Level | Name | Design focus |
| :--- | :--- | :--- |
| `1-1` | First Steps | Movement, stomping, and the opening route |
| `1-2` | The Toolkit | Springs and moving platforms |
| `1-3` | The Tinker Caverns | Cave route, bonus gems, Bouncer enemies, and vertical timing |
| `1-4` | The Night Run | Night theme, final gauntlet, double-jump spacing |
| `1-5` | Crystal Clock | Crystal gems, vertical moving platforms, Bouncer gauntlet |
| `1-6` | Skyfall Summit | Final spring-and-air-jump climb with mixed hazards |
| `1-7` | Bouncer Breakout | Cave route with a Bouncer and moving-platform gauntlet |
| `1-8` | Spring Circuit | Spring chains, high routes, and moving platforms |

### World 2: Moonlit Highlands

World 2 unlocks after completing `1-8`. The world picker shows one world at a
time; use `↑`/`↓` or click the arrows to switch worlds.

| Level | Name | Design focus |
| :--- | :--- | :--- |
| `2-1` | Moonlit Gate | Key-and-gate tutorial, checkpoint, and lore |
| `2-2` | The Hidden Archive | Secret passage and bonus gems |
| `2-3` | Lantern Ascent | Vertical climb and checkpoint |
| `2-4` | Wren's Crossing | Moving bridge, springs, Bouncer, and lore |
| `2-5` | Rootbound Lock | Checkpoint before a key-locked route |
| `2-6` | Cloudstep Spire | High platform climb and moving platform |
| `2-7` | The Quiet Wall | Hidden route, gems, and Bouncer |
| `2-8` | The Warden's Road | Checkpoint, key, and locked gate |
| `2-9` | Starvault Climb | Vertical route with a secret treasure path |
| `2-10` | Dawn Engine | Final secret route, checkpoint, and key gate |

### Custom mechanics and controls

- **Double jump:** press Jump once from the ground and once more in the air.
- **Bouncer:** a 150-point hopping enemy that reverses at walls.
- **Gem:** increments the coin counter once and awards 50 score total.
- **Run statistics:** score stays visible in the HUD; successful ground and double jumps are counted there and on the result screen.
- **Speedrun timer:** the HUD shows elapsed run time; results and level cards show personal-best level times.
- **Adaptive hints:** after repeated failures, an authored fallback hint appears immediately; an optional AI hint may replace it when an endpoint is configured.
- **Named cast:** Tinker and Wren provide level-specific dialogue.
- **Keys and locked gates:** collect a key to open a matching barrier.
- **Secret paths:** touch faintly visible secret walls to reveal hidden rooms.
- **Checkpoints:** activated checkpoints become the respawn point after a fall or hit.
- **Worldbuilding:** NPCs reveal lore across the connected ten-stage Moonlit Highlands.
- **Night theme:** lower-light sky, hills, clouds, and accent colors.
- **Soundtrack and effects:** adaptive procedural Web Audio music (see below); jumps, pickups, stomps, springs, damage, and level results have sound feedback.
- **Judge shortcut:** press `U` on Level Select to unlock every registered level.
- **Mute:** press `M` during play to toggle synthesized sound. The choice is remembered locally.

### Dynamic update: adaptive music, combos and weather

- **Adaptive soundtrack (`src/core/music.ts`):** eight procedurally synthesised
  tracks — one for the menus and one per biome (meadow, cave, dusk, night,
  crystal, lava, frost), each with its own key, scale, tempo, lead instrument
  and drum groove. Tracks crossfade when you change level.
- **Music reacts to play:** pad, bass, lead, hats, drums and harmony layers fade
  in and out with an `intensity` value. It rises when enemies are near, while a
  combo is running, on your last life and as you approach the goal; the tempo
  nudges up with it.
- **Pause muffling:** the music drops behind a low-pass filter while paused.
- **Music volume:** `-` / `=` during play or the − / + controls on the pause
  menu. Saved locally, separate from the `M` mute toggle.
- **Combo multiplier:** chain coins (1 point) and stomps (2 points) within 2.2 s.
  Every 4 points raises the multiplier, up to ×5, applied as bonus score. A HUD
  meter shows the chain and drains as the window runs out; getting hurt resets it.
- **Floating score popups** on every pickup and stomp.
- **Living backgrounds:** per-biome weather (pollen, cave dust, dusk embers,
  fireflies, crystal sparkles, rising lava embers, snowfall), twinkling stars,
  drifting clouds and a pulsing sun/moon. Disabled under reduced-motion.

### Asset and AI notes

- Sprites, tiles, particles, and background art are generated locally by
  `src/core/textures.ts` and `src/core/background.ts`; no third-party art was used.
- No API keys or AI endpoint are required. Adaptive hints fall back to the
  authored level hint, so offline gameplay remains complete.

Decodify is a 2D Phaser 3 + TypeScript platformer starter kit for the **Decode December: Online Preliminary Hackathon** (5 hours, top 50 teams qualify for the Onsite Final).

The starter baseline includes three lives, coins, stompable enemies, springs,
moving platforms, NPCs with dialogue, a level validator, and a live physics
tuning panel. This build extends that foundation with eighteen levels. Every
feature is either JSON data or a small module you can extend.

## Prerequisites and quickstart

Install **Node 22.12+ LTS** before the hackathon starts (`node -v` to verify).

```bash
npm install
npm run dev
```

On Windows PowerShell, if `npm` fails with a script execution policy error, run `npm.cmd` (or use Command Prompt or Git Bash). Open the printed URL, press Enter twice, and play.

## Keep the name

The game must remain named **Decodify** across the title screen, browser tab (`index.html`), this README heading, and `package.json`. Change the levels, hero, story, mechanics, art, and audio, but keep the name so judging compares every team against the same baseline.

## Controls

| Action | Keys |
| :--- | :--- |
| Move | `A` / `D` or Left / Right |
| Jump | `Space`, `W`, `Z`, or Up |
| Level Select | `←` / `→` choose a level; `↑` / `↓` switch worlds |
| Pause | `Esc` or `P` |
| Restart level | `R` |
| Unlock all levels (Level Select) | `U` |
| Tuning panel | `~` (backtick) |
| Mute sound | `M` |
| Erase saved progress | `R` twice on the title screen |

Touch devices get on-screen controls automatically. The original starter ships silent on purpose; this build implements [Challenge 11](docs/CHALLENGES.md#challenge-11--give-it-a-voice) with synthesized music and sound effects, so no external audio files are required.

## Hackathon rules and judging

- **Time and cutoff:** 5 hours. The top 50 teams qualify for the Onsite Final.
- **AI coding assistants:** Cursor, Copilot, Claude, Codex, and similar tools are allowed. Test and understand every change you submit.
- **Originality rule:** Copying tutorial examples from [docs/CHALLENGES.md](docs/CHALLENGES.md) (`Bouncer`, `Gem`, `npc.keeper`) unchanged only meets the minimum `R3`/`R4` baseline. High Creativity scores require original mechanics, enemies, level design, or visual identity.
- **Deliverables:** Your GitHub repository (or project folder), a **2 to 5 minute demo or explanatory video** showing your changes and gameplay, and a short change summary in your README (plus offline AI proof if you implement the AI track; a live URL is optional).

### Scoring rubric (100% Base + Up to 15% Bonus)

| Criterion | Weight | What judges look for |
| :--- | :---: | :--- |
| Gameplay and Fun | 30% | Playable, readable, fair progression, enjoyable for a first-time player |
| Technical Execution | 25% | Clean data-driven code, zero console errors, passes `npm run check` |
| Creativity and Identity | 25% | Original mechanics, enemies, level ideas, art, or theme |
| Craft and Polish | 20% | Controls, visual readability, juice, feedback, audio |
| AI Integration (Optional Bonus) | Up to +15% | Runtime AI feature (dialogue, levels, cast) with graceful offline fallback |

A strong non-AI game competes at full 100% weight. If you add AI, the game must still boot and finish with the AI gateway switched off.

## What is in the box

- **Eighteen playable levels** across Meadow World and Moonlit Highlands, plus `_template.json` for new levels.
- **Procedural canvas art** in `src/core/textures.ts`, plus ready-to-load PNG examples in `public/assets/`.
- **Live tuning panel** (`~`) to adjust gravity, jump height, and acceleration during play.
- **Level validator** (`npm run validate`) checking ragged maps, unknown legend characters, spawns inside walls, and missing goals.
- **Unit and E2E tests** via Vitest and Playwright (`tests/`).
- **Optional AI seam** in `src/ai/client.ts` (`ask`, `askJson`, `askLines`, `25 s` timeout) wired through Vite's `/llm` dev proxy for FreeLLMAPI or any OpenAI-compatible `/v1` endpoint. Read [docs/AI.md](docs/AI.md) before using it.

## Project map

```text
src/
  main.ts                 Phaser config + scene list
  types.ts                shared, Phaser-free data types
  ai/client.ts            optional OpenAI-compatible client (unused by default)
  config/                 game size, depth, physics tuning, themes
  core/                   event bus, entity registry, procedural art, animations
  content/                hero spec + custom entity registrations
  data/legend.ts          map character -> tile kind rules
  entities/               Player, Enemy, Walker, Coin, Key, Gate, Checkpoint, Npc, Goal, MovingPlatform
  levels/                 worlds.ts + world1/*.json + world2/*.json
  scenes/                 Boot, Title, LevelSelect, Game, HUD, Pause, Result
  systems/                input, save, run state, level builder
  ui/                     Button, TuningPanel, TouchControls
  utils/                  math, level validation
public/
  assets/                 custom character PNGs
  audio/                  optional sound files (Challenge 11)
scripts/
  validate-levels.ts      level JSON validator
  verify-submission.ts    one-command pre-submission check (npm run check)
docs/                     CHALLENGES.md, CHARACTERS.md, AI.md, EXTENDING.md, LEVEL_FORMAT.md, TUNING.md, ASSETS.md, Decodify_Problem_Statement.pdf
```

## Common tasks

| I want to... | Do this |
| :--- | :--- |
| Draw a character | Put art in `public/assets/`, load in `PreloadScene`, point a texture key at it |
| Change the hero's look | Draw a 256x32 sheet and point `PLAYER_SPEC.texture` at it |
| Change how the hero moves | Subclass `Player` and return it from `createPlayer` |
| Add an NPC | Add `"type": "npc.keeper"` in level JSON, or register a type in `src/content/index.ts` |
| Add an enemy | Copy `Walker`, change `tick()`, register in `src/content/index.ts` |
| Add a level | Copy `_template.json`, import and add it in `src/levels/worlds.ts` |
| Change physics feel | Press `~` and tune live, then copy values into `src/config/physics.ts` |
| Add sound | Follow [CHALLENGES.md](docs/CHALLENGES.md#challenge-11--give-it-a-voice) |
| Add runtime AI (Bonus) | Follow [docs/AI.md](docs/AI.md) |

## Scripts and submission check

Run `npm run check` before submitting. It verifies that the `Decodify` name is intact, checks `src/` for hardcoded API keys, and runs `validate`, `typecheck`, `test`, and `build`.

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Start Vite dev server with hot reload |
| `npm run check` | Run Decodify identity check, secret scan, `validate`, `typecheck`, `test`, and `build` |
| `npm run build` | Type-check and build static files into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm test` | Run Vitest unit tests |
| `npm run test:e2e` | Run Playwright smoke test (`npx playwright install chromium` once) |
| `npm run validate` | Validate every level JSON |
| `npm run format` | Run Prettier across the project |

## Deploying (optional)

`vite.config.ts` sets `base: './'`, so `dist/` works on Vercel, Netlify, or GitHub Pages. Never commit `.env.local` or put real provider keys in `VITE_` variables.

## Note for organizers and judges

Read [docs/Decodify_Problem_Statement.pdf](docs/Decodify_Problem_Statement.pdf) and [docs/CHALLENGES.md](docs/CHALLENGES.md) before kickoff. On Level Select, press **`U`** to unlock every level in a team's build immediately so you can reach custom levels in seconds.
