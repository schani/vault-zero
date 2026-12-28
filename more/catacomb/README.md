# Catacomb

A 17-second interactive NTSC Atari 2600 demo. Both editions use 128 bytes of console RAM and both TIA audio channels. Tested in Stella and 6502.ts. Physical hardware unverified.

| ROM | Cartridge | Horizontal angles | Vertical angles |
|---|---|---|---|
| Catacomb.3F | 512 KiB Tigervision 3F | 21 | 11 (±40°) |
| Catacomb.bin | 64 KiB EF | 7 | 3 (±32°) |

Use a cartridge or emulator supporting the selected format. The videos show Catacomb.3F. Both use eight color cues synchronized to the score. The compact ROM uses fewer gradients and a vertical ripple. The 3F edition adds the live twist at 4.27 seconds.

## Controls

Leave both sticks alone for the full sequence.

* Left stick turns the skull left and right, tilts it up and down, or combines both axes diagonally. Release to hold the angle. Fire starts the dive into the tunnel.
* Right stick moves the two lighting bands independently along its two axes. Hold the right Fire button to hide the strands. In the 3F edition this also turns on the twist. Hold it and reverse the left stick to make the jaw and horns turn in opposite directions.
* Reset restarts the sequence and releases manual control.

## Rebuild

Use Node.js 24, npm and FFmpeg.

```sh
npm ci --ignore-scripts
mkdir -p build
node render.cjs
node build.cjs
node build.cjs --3f
node check.cjs 160 sweep
node check.cjs 515 sweep --3f
node check.cjs 230 controls
node check.cjs 230 controls --3f
node check.cjs 416 compare --3f
cp build/v.rgba build/rigid.rgba
node check.cjs 416 compare trail --3f
cp build/v.rgba build/trail.rgba
node check.cjs 1024
node check.cjs 1024 --3f
sh capture.sh
```

Twist.gif compares the same left stick inputs with right Fire released and held. The last emulator run supplies the main video and sound. Catacomb.mp4 combines three scanlines in linear light. Scanlines.mp4 preserves all 192 picture lines. Both use the audio from the emulated TIA.

## Design

art.cjs defines the skull as a 3D distance field with a hinged jaw. render.cjs ray marches 231 combinations of yaw and pitch offline. The jaw, tunnel and eye use 24 additional poses. Each pose uses 1,152 bytes across three 40 × 64 bitplanes in TIA playfield order.

The EF edition selects 21 orientations. Its first bank runs the control code, and 15 picture banks hold three poses each. The 3F edition keeps its control and display routines in a fixed 2 KiB bank and selects one of 255 picture banks. The 6507 rewrites the playfield halfway through each line and moves the two player sprites along opposite sine curves. Two scrolling gradient tables and a pulsing shadow color light the playfield. Each logical row uses three consecutive scanlines, one for each bitplane.

During the 3F twist, $80–$BF hold 64 successive pose indices. Each frame the 6507 shifts the history down and inserts the new pose at the top. After each three-line row it selects the next bank with STX $3F. On the third line the graphics take 56 cycles, the row advance and bank switch take 16 and STA WSYNC takes 3, leaving one cycle of 76. There is no cartridge CPU or RAM. The artwork is precomputed. The composite is built live.

In the automatic sequence up to 19 distinct poses contribute lit playfield pixels in one frame. The scripted joystick comparison reaches 26.

check.cjs adds a 512 KiB 3F mapper to 6502.ts 1.1.4 for the larger ROM. It measures frame durations and compares lit playfield pixels against the packed art and selected palette. It excludes the eight leftmost color clocks on lines affected by HMOVE blanking.
