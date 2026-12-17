# Vault Zero

Escape four floors of an automated vault. Each lift turns green when all four sentries are down and you have the gold key. Walk into it to advance. If you die, press Fire to retry the current floor.

Follow the cyan arrow. ↑ means forward. ← and → mean turn. ↓ means the route is within 45° of directly behind you. Turn either way until the arrow points up. Each floor has a single main route. Blue wall panels mark the entrance and red panels mark the lift. The arrow leads back to missed targets.

Open **Play.html** offline or load the matching **VaultZero-NTSC.bin** or **VaultZero-PAL.bin** on a 64 KiB EF-compatible cartridge or emulator. The browser runs the NTSC ROM in 6502.ts. **Watch run** feeds it controller inputs. Press a movement key or **Take over** to play from there.

| Action | Left joystick | Browser |
|---|---|---|
| Turn | Left / right | ← / → or A / D |
| Move | Up / down | ↑ / ↓ or W / S |
| Start, shoot, retry | Fire | Space |
| Retreat and shoot | Down + Fire | ↓ + Space |
| Pause | — | P or Esc |
| Title | Console Reset | Reset |

Hold Fire for automatic shots. Line up the barrel with a sentry. Each shot lifts the barrel while your aim stays fixed. A glowing chest and rising tone warn of incoming fire. Break sight or fire first. Red bars show health. Gold ticks count live guards. The rightmost number is the floor.

Walk over the gold key or the medkit to collect it. A thin wall hides a rapid-fire upgrade on each floor. Both the upgrade and your health reset at the next lift.

## Red Shift

**RedShift.mp3** is one 32-second loop recorded from the NTSC cartridge. Both ROMs play the theme in A minor at 120 BPM. Four bars end on B. The answer lands on A. The bridge climbs to high C before the opening returns. The first channel carries the melody throughout play. The second plays a short, pulsing accompaniment between sound effects.

## Engine

Afterglow's 6507 raycaster casts 40 rays each frame. Each ray crosses up to five grid boundaries. Eight six-byte masks give the projected wall heights. Each face takes its paint from the adjoining floor tile and its shade from the wall axis. Blue, teal, green, amber and red mark progress along the route. The shorter second floor skips green. **Route.png** shows the first floor.

The build checks that at most two adjacent paints can share a view. The console draws 18 rows of six scanlines. Each row carries the floor and silhouette, both paints, fixed shading, then both paints again. The projection clips every pass independently for each column. The HUD occupies 15 NTSC lines or 20 PAL lines.

**Raw.png** shows the interleaved colors in Stella. **Play.html** and the recordings combine the six lines in each row, using a fixed contrast and saturation setting. **display.cjs** reads only the emulator's video output. Each frame stands alone. **Walls.mp4** compares the two builds at half speed, pausing on consecutive frames 458 and 459. **Walls.png** shows those frames below an earlier view.

The HUD uses a shortest-path table for each required objective. The console aims toward the next tile from the player's position within the current tile. A separate test player reads the rendered arrow for movement and uses sentry bearings in combat.

Two actors can share a frame with the gun. TIA player 1 draws the closer actor in four sizes. Player 0 draws the second at a fixed size, then returns to the gun on row 14. Missile 0 draws the raised muzzle and flash during the split. With one actor, player 0 draws the full weapon animation.

The console checks up to two candidates from a per-cell list. A sight ray to each center gates drawing, attacks and hits. Both guards can charge independently. A shot hits the nearer guard if both are in the line of fire. Sprites can overlap walls at their edges because visibility uses the center.

The 64 KiB EF ROM uses no cartridge RAM or coprocessor. It uses 128 bytes of console RAM. The game is designed for a stock Atari 2600. Physical hardware remains untested.

## Reproduce

Use Node 24. FFmpeg is needed for media capture.

```sh
npm ci --ignore-scripts
npm test
node pack.cjs
npm run capture
```

**npm run build** generates both ROMs and per-bank DASM listings in `out/`. The last build leaves NTSC listings there. **npm run player** builds both cartridges and records the NTSC inputs needed for the offline page.

**verify.cjs** checks coverage against each ray's depth, then checks the six scanlines at each unobscured pixel against the map lookup and hit axis. It requires one RGB value per paint and axis throughout each run. Tests also cover muzzle position, timing, borders, HUD colors, occlusion, paired attacks, shot selection, retries and progression. **Corner.png** and **Turn.png** compare fixed camera poses. **Turn.mp4** shows the turn toward the lift.

**drive.cjs** plays through the joystick. The corner, rear and stress tests inject camera and game state. Both campaigns finished in 6502.ts 1.1.4 and replayed through Stella 8.0_pre's libretro core with four health bars left.

| 6502.ts run | NTSC, 262 lines | PAL, 312 lines |
|---|---:|---:|
| Timed frames in full run | 4,168 | 3,608 |
| Gameplay frames | 4,007 | 3,461 |
| Wall rays | 160,280 | 138,440 |
| Object rays | 2,298 | 1,980 |
| Frames with two sentries | 74 | 67 |
| Frames with a sentry and another object | 242 | 213 |
| Wall coverage checks in full run | 2,885,040 | 2,491,920 |
| Raw background samples checked | 64,924,524 | 56,091,654 |
| Wall RGB checks in full run | 7,233,461 | 6,288,667 |
| Distinct wall shades | 10 | 10 |
| Frames showing the down arrow | 35 | 30 |
| Frames showing two paint colors | 1,502 | 1,275 |
| Timed frames following the HUD arrow | 4,308 | 3,800 |
| Timed stress frames | 23,998 | 4,398 |
| Timed death, retry and reset frames | 638 | 638 |

The first two video frames are excluded from timing checks. The stress test samples legal poses on all four floors. Other poses may have different timing.

For a second emulator, compile **stella.c** against the Stella libretro header and library. Run the executable with the ROM, `out/NTSC.joy` or `out/PAL.joy`, and a BGRA output path. It supplies only joystick input, compares the paired paint passes and the top border throughout gameplay, saves a sample every 60 frames and checks the ending state in console RAM. The ZIP includes the two recordings.

