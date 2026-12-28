# Undertow

A 90-second flight for the original Game Boy. Turn the console clockwise. Use an 8 MiB MBC5-compatible flash cartridge or a DMG emulator. No save RAM or cartridge processor is required.

Let the gliders fly on their own or take over with the D-pad. Catch the 90 diamonds with either glider. The dark reflection drifts away from you.

| Control | Action |
| --- | --- |
| D-pad | Steer the white glider |
| A | Double speed and bend the scenery |
| B | Align the reflection with the white glider |
| Start | Toggle scenery only |
| Select | Hold to rewind |

The loop restarts automatically. Rewind leaves the current score in place until the next forward loop. The controls follow the rotated screen.

## Build

Run `make` with RGBDS 1.0.4, a C++17 compiler and Node.js. The result is `Undertow.gb`.

Run `make check SAMEBOY=/path/to/SameBoy` with the SameBoy v1.0.2 source tree. The harness drives the DMG-B core for three 5,400-refresh runs. It checks graphics transfers, frame cadence, reverse stepping, scenery mode and a 90-point flight. `make preview` takes the same argument and uses FFmpeg with libx264 to capture the simulated player.

## Renderer

`art.cpp` renders the six scenes offline. It learns 128 shared tiles and keeps the 96 highest-error tiles per picture at full detail. `pack.cjs` stores each picture, four-channel score events and flight cues in 2 KiB. Eight pictures fit each ROM bank.

`main.asm` streams eight bytes per line for 123 scanlines per refresh. It flips background maps and tile addressing every second refresh, about 29.86 pictures per second. Steering, collisions, reflection drift, sprite trails, rewind, column distortion and audio playback run on the Game Boy. The camera path and chrome motion are precomputed.

The recording rotates the display, enlarges pixels and colors the four shades. LCD trail blending depends on the display. Tested in emulation only.

