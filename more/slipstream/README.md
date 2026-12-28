# Slipstream

Race three rivals over two laps of a city circuit. Target hardware is the original Game Boy with a 2 MiB MBC5 cartridge. No save RAM or cartridge processor is required.

| Button | Action |
| --- | --- |
| Start | Start, pause, resume or race again |
| Left / Right | Steer |
| A | Accelerate |
| B | Brake or initiate a drift |
| Up | Toggle race music |
| Select | Return to the title |

Hold A, turn above 72 km/h and press B. The rear slides as grip falls. Countersteer to stay off the barriers. Hold the slide for at least seven simulation steps, then release B with A held for a boost. A collision cuts your speed and cancels the boost.

## Build and test

Run `make` with RGBDS 1.0.4, Node.js and a C++17 compiler. The result is `Slipstream.gb`.

Run `make check SAMEBOY=/path/to/SameBoy` with the SameBoy v1.0.2 source tree. The DMG-B harness sends controller inputs for a controls check, a tunnel drift in both directions, an effects-only drive and a full race. It compares streamed graphics with the unpacked build data and checks headlight alignment at all 17 car angles, all five rival angles, video transfers, the three rival models, race positions, sprite limits, score banks, motor playback and tire audio during slides. `make preview` takes the same argument and uses FFmpeg with libx264 for the gameplay recording.

## Renderer

`city.cpp` projects a 3D street at 2,048 positions along the course. Each view uses 86 shared tiles and up to 103 custom tiles. The tunnel reserves ten custom tiles for the light sprites. The encoder scores shared patterns by the pixel errors they remove across similar tiles. It favors signs, weights edge tiles by camera coverage and penalizes changes to stationary pixels between adjacent views.

Run `make quality` to decode the packed cartridge and compare each background with the original 160×120 render before sprites and the dashboard. The test caps average error at 0.8634% in the center, 0.8750% on the road and 0.9864% across 32 camera offsets. It also checks the worst view and how often a stationary pixel changes shade between views.

Both bridges share the city skyline. Buildings step back from the shore, the waterline rises into view and the suspension cables run down to their anchors.

Streetlights and ceiling lights reflect off the road. In the tunnel, four sprites extend the light from the car’s front bumper. Their positions follow the car’s screen coordinates and body angle. The asphalt uses background color zero so the beams leave lane markings and reflections visible.

Bank 1 holds the title, dashboard, shared tiles and road directory. Bank 2 indexes the score in banks 3–4. Bank 4 also holds groups of four projected rival positions. Banks 5–9 contain rival and player sprites plus the last two road views. Bank 10 holds lane widths and banks 11–18 hold 64 bytes of driving and projection data per section.

Banks 19–111 hold 22 views each. Each view has 332 visible map cells and 206 references to eight-byte patterns in banks 112–127. Each reference selects four rows of an 8×8 tile. The encoder trains this dictionary on the full circuit and then picks tiles for each view. Distant architecture follows the tile grid to encourage reuse.

The Game Boy double-buffers 61 tiles and updates 42 in place after the LCD passes their last visible row. The camera reaches its final horizontal offset at scanline 72. Below that point the transfer code borrows the stack to prefetch graphics before horizontal blanking. The emulator checks visible background pixels outside sprite bounds on both refreshes.

`assets.cjs` draws the title, dashboard and nine car poses. Mirroring the eight turning poses gives 17 angles. During a drift, releasing the D-pad holds the slide direction. Reversing the body rotation takes four consecutive simulation steps. Steering still affects lateral velocity immediately.

The rally coupe, fastback and GT follow separate lines and brake at different rates. They leave eight sections between them and wait for a clear lane to pass the player. The HUD tracks positions P1 through P4.

The closest visible rival scales from 4×3 to 32×22 pixels. Close passes use quarter-section projection samples. The ROM selects one of five angles from the bend and the car’s position on screen. The two halves of the body stream separately during the dashboard and vertical blanking intervals. Distant cars stay at the visible crest of a hill. The other two rivals use smaller sprites farther up the road. When the player and a nearby rival occupy all ten sprites on a scanline, tire smoke yields to the cars.

`race.asm` runs the simulation at about 30 Hz. Speed selects the view by distance. The Game Boy shifts each scanline for the chase camera, draws the cars and smoke, and updates grip, momentum, collision response, lap times and sound. The road geometry is precomputed along a fixed route. The recording uses a simulated driver. Tested in emulation only.

## Sound

`music.cjs` compiles Redline, a 64-bar score at 149 BPM, plus title and finish cues. The engine uses short 4-bit waveforms shaped from a reference rev. Shaft speed follows load and road speed with a delay. Upshifts at 56, 100 and 144 km/h briefly cut power.

During a drift, the wave channel layers tire harmonics over the engine. Speed and slip angle change the pitch and intensity. The second pulse switches from bass to a second squeal. The noise channel adds friction, impacts, boost and drums. The first pulse carries the melody.

The composition and effects draw on short references generated with fal Stable Audio 2.5 and ElevenLabs Sound Effects. All sound comes from the Game Boy APU. Building and playing require no API access.
