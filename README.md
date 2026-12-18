# Vault Zero

Escape four floors of an automated vault. At each junction, one path leads to the key, one to the lift and one to a lone sentry. The sentry is optional. Find the key, then enter the lift when its doors turn green.

Wall colors mark distance from the start. Every path goes from blue through teal, green and gold to red. Backtrack toward cooler colors to find the junction again.

| Floor | Steps to junction | Steps down each branch |
|---|---:|---:|
| 1 | 11 | 5 |
| 2 | 8 | 8 |
| 3 | 5 | 11 |
| 4 | 3 | 13 |

Open **Play.html** offline or load the matching **VaultZero-NTSC.bin** or **VaultZero-PAL.bin** on a 64 KiB EF-compatible cartridge or emulator. The browser runs the NTSC ROM in 6502.ts. **Watch run** feeds it controller inputs. Press a movement key or **Take over** to play from there.

| Action | Left joystick | Browser |
|---|---|---|
| Turn | Left / right | ← / → or A / D |
| Move | Up / down | ↑ / ↓ or W / S |
| Start, shoot, retry | Fire | Space |
| Retreat and shoot | Down + Fire | ↓ + Space |
| Pause | — | P or Esc |
| Title | Console Reset | Reset |

Line up the barrel and hold Fire. Each shot lifts the barrel while your aim stays fixed. A glowing chest and rising tone warn you that a sentry is charging. Break sight before it fires or move at least half a tile in the next 0.4 seconds. Turning in place won't dodge the shot. **Incoming.gif** shows a hit at half speed.

A red flash costs one health bar. Gold ticks count live sentries. The rightmost number is the floor. If you die, press Fire to retry the current floor.

Walk over the gold key or the medkit to collect it. A thin wall hides a rapid-fire upgrade on each floor. Both the upgrade and your health reset at the next lift.

## Red Shift

**RedShift.mp3** is one 32-second loop recorded from the NTSC cartridge. Both ROMs play the theme in A minor at 120 BPM. Four bars end on B. The answer lands on A. The bridge climbs to high C before the opening returns. The first channel carries the melody throughout play. The second plays a short, pulsing accompaniment between sound effects.

## Engine

Afterglow's 6507 raycaster casts 40 rays each frame. Each ray crosses up to five grid boundaries. The walls span 40 columns and 42 vertical steps. Each column has 18 possible heights, from 8 to 42 steps in increments of two. Each face takes its paint from the adjoining floor tile and its shade from the wall axis. **Route.png** shows the first floor’s entrance and three branches.

The build counts steps from the start along open tiles. Color changes at steps 3, 7, 11 and 15. All three branches end at step 16. The build checks each branch and verifies that rays can sample only the current color band and its neighbors.

The cartridge draws 21 groups of five scanlines. The first, second and fourth encode green, blue or gold, and teal or red. The fifth shades the wall by axis. Together these give the silhouette nearer the horizon. A gray third scanline gives the second silhouette, one step farther out. The HUD uses 15 NTSC lines or 20 PAL lines.

Eight six-byte masks store the coarse heights. The ninth mask is always full. Six more bytes select the finer edge for each column. The outer silhouette includes the previous mask plus the selected columns of the current mask. The CPU assembles the left masks during the three vertical sync lines.

**Raw.png** shows Stella's native scanlines. **Play.html** and the recordings decode each pair of silhouettes with their shared color. The decoder reads only the current video frame. The 42 steps describe wall edges. Sprite and wall color data update 21 times vertically.

Two actors can share a frame with the gun. TIA player 1 draws the closer actor in four sizes. Player 0 draws the farther sentry at one of two sizes, seven or nine rows tall. Both poses include the boots. On row 15, player 0 switches to a shorter gun with one row of recoil. Missile 0 draws the incoming projectile in five stages.

Sentries charge independently and share one projectile slot. A shot targets the position you occupied at launch. It lands 24 NTSC frames or 20 PAL frames later, even if you kill the shooter. The projectile animation follows the camera heading. Damage depends on your distance from the target point on impact.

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

**verify.cjs** checks coverage against each ray's depth, then checks all five scanlines in each unobscured group against the map lookup and hit axis. It checks all 18 wall heights and requires a fixed RGB value for each paint and axis outside the damage flash. Tests also cover the opening sentries’ foot placement, muzzle position, missile scanlines, hits, dodges, locked lifts, timing, borders and retries. **Turn.mp4** shows the turn toward the lift.

**drive.cjs** plays through the joystick. The full run clears all sentries. The shortcut run leaves the lone sentry alive on every floor. The corner, rear and stress tests inject camera and game state. Both campaigns finished in 6502.ts 1.1.4 and replayed through Stella 8.0_pre's libretro core with five health bars left.

| 6502.ts run | NTSC, 262 lines | PAL, 312 lines |
|---|---:|---:|
| Timed frames in full run | 7,042 | 6,142 |
| Gameplay frames | 6,881 | 5,995 |
| Wall rays | 275,240 | 239,800 |
| Object rays | 2,332 | 1,991 |
| Frames with two sentries | 204 | 173 |
| Frames with a sentry and another object | 94 | 83 |
| Enemy shots | 12 | 14 |
| Hits | 7 | 7 |
| Dodges | 5 | 7 |
| Wall coverage checks in full run | 11,560,080 | 10,071,600 |
| Raw background samples checked | 109,825,145 | 95,702,765 |
| Wall RGB checks in full run | 29,289,765 | 25,681,952 |
| Distinct wall shades | 10 | 10 |
| Frames showing two paint colors | 3,961 | 3,440 |
| Frames showing three paint colors | 83 | 62 |
| Timed shortcut frames | 4,837 | 4,206 |
| Timed stress frames | 23,998 | 4,398 |
| Timed death, retry and reset frames | 638 | 638 |

The first two video frames are excluded from timing checks. The stress test samples legal poses on all four floors. Other poses may have different timing.

For a second emulator, compile **stella.c** against the Stella libretro header and library. Run the executable with the ROM, `out/NTSC.joy` or `out/PAL.joy`, and a BGRA output path. It supplies only joystick input, compares wall colors and shading above and below the horizon and checks the top border throughout gameplay, saves a sample every 60 frames and checks the ending state in console RAM. The ZIP includes the two recordings.

