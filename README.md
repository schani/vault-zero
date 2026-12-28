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

Click the TV or press Space to start. Press **Z** to zoom. The **?** button opens the guide and joystick settings. Touch controls appear automatically on phones.

Line up the barrel and hold Fire. Each shot lifts the barrel while your aim stays fixed. A glowing chest and rising tone warn you that a sentry is charging. Break sight before it fires or move at least half a tile in the next 0.4 seconds. Turning in place won't dodge the shot. **Incoming.gif** shows a hit at half speed.

A red flash costs one health bar. Gold ticks count live sentries. The rightmost number is the floor. If you die, press Fire to retry the current floor.

Walk over the gold key or the medkit to collect it. A thin wall hides a rapid-fire upgrade on each floor. Both the upgrade and your health reset at the next lift.

## Red Shift

**RedShift.mp3** is one 32-second loop recorded from the NTSC cartridge. Both ROMs play the theme in A minor at 120 BPM. Four bars end on B. The answer lands on A. The bridge climbs to high C before the opening returns. The first channel carries the melody throughout play. The second plays a short, pulsing accompaniment between sound effects.

## Engine

The 6507 casts rays until they hit a wall. Each hit locates the pattern along the tile. Both edges of a recess use the wall's depth and viewing angle. At minimum height the wall still has a solid rim and two scanlines of shadow above and below its center.

The TIA draws 40 columns in 40 bands over 90 scanlines. Walls have 11 heights. After five empty grid crossings, a ray continues to the wall at the end of the corridor. At this range an even column shares the minimum-height sample with its neighbor. Edges can move in two-column steps there. The HUD takes 10 NTSC or 15 PAL scanlines.

Twelve six-byte masks store the silhouette and recess edges. The CPU combines them with XOR from the outside in. Banks 14 and 15 draw every band every frame. The recesses use the ceiling and floor colors.

Paint comes from the adjacent floor tile. The hue changes at steps 3, 7, 11 and 15 from the entrance. Perpendicular faces have different brightness levels. Four COLUPF writes per scanline take colors from rays 3, 14, 25 and 35. Each sample colors several columns, so paint can extend onto the next face at a corner. **Route.png** shows the entrance and three branches.

**Raw.png** shows the opening view. **Texture.png** and the silent **Texture.mp4** show the approach to the far wall. All three use Stella's NTSC output cropped and enlarged with nearest-neighbor scaling.

**Play.html** embeds both room images. **crt.js** projects a fixed 160 × 130 crop of the 6502.ts framebuffer onto the glass. WebGL adds curvature, glow and scanlines. Browsers without WebGL use a flat canvas. These effects run only in the player.

Two actors can share a frame with the gun. TIA player 1 draws the closer actor in ten sizes. Pickups range from 4 to 13 rows in single steps. Sentries and lifts grow by at most two rows per step. The bitmap uses five to eight columns at 1×, 2× or 4× hardware width, limiting each step to four color clocks. Player 0 draws the farther actor using the three smallest sizes. On row 15, player 0 switches to a shorter gun with one row of recoil. Missile 0 draws the incoming projectile in five stages.

Sentries charge independently and share one projectile slot. A shot targets the position you occupied at launch. It lands 24 NTSC frames or 20 PAL frames later, even if you kill the shooter. The projectile animation follows the camera heading. Damage depends on your distance from the target point on impact.

The console checks up to two candidates from a per-cell list. An open rectangle between cells guarantees line of sight. Otherwise the console casts a ray to the actor’s center. Visibility gates drawing, attacks and hits. Both guards can charge independently. A shot hits the nearer guard if both are in the line of fire. Sprites can overlap walls at their edges because visibility uses the center.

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

**verify.cjs** checks the wall and cutout masks against a separate ray calculation, the four paint samples against the map and exposed pixels against the TIA palette. The stationary corner test compares consecutive frames byte for byte. Other tests check every sprite size for monotonic growth and verify hardware widths and pickup masks during play. Tests also cover the opening sentries’ foot placement, muzzle position, missile scanlines, hits, dodges, locked lifts, timing, borders and retries. **Turn.mp4** shows the turn toward the lift.

**drive.cjs** plays through the joystick. The full run clears all sentries. The shortcut run leaves the lone sentry alive on every floor. The corner, rear and stress tests inject camera and game state. Both campaigns finished in 6502.ts 1.1.4 and replayed through Stella 8.0_pre's libretro core with five health bars left.

| 6502.ts run | NTSC, 262 lines | PAL, 312 lines |
|---|---:|---:|
| Timed frames in full run | 7,042 | 6,142 |
| Gameplay frames | 6,881 | 5,995 |
| Wall rays | 265,519 | 231,566 |
| Rays covering two columns | 9,721 | 8,234 |
| Rays with visible recesses | 117,310 | 102,648 |
| Object rays | 2 | 0 |
| Frames with two sentries | 204 | 173 |
| Frames with a sentry and another object | 94 | 83 |
| Enemy shots | 12 | 14 |
| Hits | 7 | 7 |
| Dodges | 5 | 7 |
| Wall coverage checks in full run | 11,009,600 | 9,592,000 |
| Matching viewport pixels | 95,364,764 | 83,089,824 |
| Matching wall pixels | 57,815,193 | 50,669,112 |
| Distinct wall shades | 10 | 10 |
| Frames showing two paint colors | 3,343 | 2,878 |
| Frames showing three paint colors | 272 | 233 |
| Timed shortcut frames | 4,837 | 4,206 |
| Timed stress frames | 23,998 | 4,398 |
| Timed death, retry and reset frames | 638 | 638 |

The first two video frames are excluded from timing checks. The stress test samples legal poses on all four floors. For the wider corner tests run `node verify.cjs 16000 stress --ntsc --edge-seed=90317`. The other two seeds are 1079 and 29077. Other poses may have different timing.

For a second emulator, compile **stella.c** against the Stella libretro header and library. Run the executable with the ROM, `out/NTSC.joy` or `out/PAL.joy`, and a BGRA output path. It supplies only joystick input, checks matching scanline pairs and the top border throughout gameplay, saves a sample every 60 frames and checks the ending state in console RAM. The ZIP includes both joystick recordings. To capture every frame, append the argument `all`. For NTSC, use `out/full-NTSC.bgra` as the output path and run `sh capture.sh stella` to export the screenshots and 60 fps clip.

