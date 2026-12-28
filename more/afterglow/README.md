# Afterglow

A steerable 16 × 16 maze on an Atari 2600. Each ROM uses the console's 128 bytes of RAM, both sound channels and a plain 32 KiB F4 cartridge. No additional processor or RAM. Tested in 6502.ts and Stella 8.0_pre. Physical hardware unverified.

| ROM | Timing | Active picture | Wall shading |
|---|---|---|---|
| Afterglow.bin | PAL, 312 lines, 50 Hz | 40 × 28 on 168 lines | Face, edge, panel |
| Afterglow-NTSC.bin | NTSC, 262 lines, 60 Hz | 40 × 25 on 125 lines | Face, edge |

## Fly

Let the 1,024-frame tour run or move the left joystick to take over. Left and right turn. Up and down move forward and back. Hold Fire while moving for a small speed increase. In manual mode, the right joystick moves the horizon up or down. Reset restarts the tour. The horizon shift simulates looking up and down. Walls stay vertical.

## Inspect

Open Frame-inspector.html in a modern browser. Pick a column and step through the frames. The inspector uses the emulator's map reads and pixels. It runs offline. The default view and the videos blend each logical row in linear light. The scanline toggle and Scanlines.mp4 show the individual PAL lines.

## What runs on the 6507

The tour stores one controller command per frame. The 6507 integrates velocity, tests for collisions and walks the map anew for all 40 columns. A ray can cross up to seven grid lines. On a miss it draws the fog band. No view images are stored.

For a ray with direction (u, v), set p to the nearest even integer to 256 |u| / (|u| + |v|). Let x and y be the fractional camera coordinates measured along the two travel directions. Initialize an eight-bit accumulator with x(256 − p) + (1 − y)p, rounding each term to an even integer. Two lookup tables in each quadrant bank supply the terms.

Each ADC adds p. Carry chooses the next X boundary, otherwise the ray crosses a Y boundary. The code has a separate branch for each reachable grid offset. That lets CMP read the next map cell directly with the camera cell in X. A wall holds $00. An empty cell holds $FF. Even accumulator values guarantee the empty comparison always clears carry for the next ADC. A single comparison both tests occupancy and sets up the next addition.

The ray's last crossing, angle and phase determine its projected height and shading. The 6507 adds quantized logarithms for perspective. Each ray sets a bit in one of fourteen six-byte height buckets. The display routine XORs buckets into the playfield mask on the way down to the horizon and reverses the operation below it. The TIA players form the craft. The map and projection are fixed-point and the panel stripes approximate texture coordinates.

## Reproduce

Use Node 24 and FFmpeg. The build generates DASM source for each bank under out. The last build leaves NTSC assembly there.

```sh
npm ci --ignore-scripts
mkdir -p out
node build.cjs
node build.cjs --ntsc
node verify.cjs 1024
node verify.cjs 1024 --ntsc
node verify.cjs 1024 controls
node verify.cjs 1024 controls --ntsc
node verify.cjs 1024 stress
node verify.cjs 1024 stress --ntsc
node inspector.cjs
sh capture.sh
```

All six runs passed. Each checks 40,960 ray paths against a separate implementation of the integer traversal. The verifier checks depth, face, edge, PAL panel bits and sampled playfield colors outside the craft region. Each stress run substitutes a ring of walls and recenters the camera, forcing every ray to hit on crossing seven.

The tour hit the same cell or the same fog result as a floating-point trace with the same camera and seven-crossing cap for 40,365 of 40,960 rays (98.5%). 4,788 tour rays ended in fog. Quantization can change which side of a corner a ray passes.

## Benchmark

[Kezax's public interactive demo](https://github.com/Javanaise/vcs-demo-raycaster/tree/952618041ec1038fc86f830d7f29b910e989714b/demo-raycaster) is the reference. His [technical account](https://github.com/Javanaise/vcs-demo-raycaster/blob/952618041ec1038fc86f830d7f29b910e989714b/README.md) describes 32 rays and the compressed playfield. This measures the published interactive program. The competition release used additional optimizations.

After two emulated seconds of warmup, hold right for 20 emulated seconds in 6502.ts 1.1.4. The harness counts increments of numCol for the reference and returns from the ray routine for Afterglow. Camera counts use completed two-unit heading changes. Both PAL programs use F4. The patched comparison ROM uses the same occupancy grid and the nearest representable starting position to the reference. Their angular sampling, precision and draw limits differ.

| Run | Camera updates | Completed columns | Columns/s |
|---|---:|---:|---:|
| Kezax PAL | 322 | 10,297 | 514.85 |
| Afterglow PAL, reference grid | 1,000 | 40,000 | 2,000 |
| Afterglow PAL, release grid | 1,000 | 40,000 | 2,000 |
| Afterglow NTSC, release grid | 1,200 | 48,000 | 2,400 |

On the reference grid, the 6507 read 148,719 cells, hit 35,389 walls and filled 4,611 columns with fog. The throughput ratio is 3.88×. Counting only wall hits against all reference columns yields 3.44×. This is a comparison of two implementations under the stated settings. It establishes no platform record.

```sh
git clone https://github.com/Javanaise/vcs-demo-raycaster.git reference
git -C reference checkout 952618041ec1038fc86f830d7f29b910e989714b
node reference.cjs reference
node benchmark.cjs out/reference.bin --reference
node benchmark.cjs out/matched.bin
node benchmark.cjs Afterglow.bin
node benchmark.cjs Afterglow-NTSC.bin --ntsc
```

reference.cjs assembles the reference, checks its SHA-256 and creates the test variant of Afterglow. Neither comparison ROM is included.
