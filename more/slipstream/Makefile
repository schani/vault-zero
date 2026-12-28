CXXFLAGS = -std=c++17 -O3
Slipstream.gb: race.asm music.cjs assets.cjs Makefile build/city.bin
	node assets.cjs
	node music.cjs
	rgbasm -o build/race.o race.asm
	rgblink -n build/race.sym -o build/cart.gb build/race.o
	cat build/cart.gb build/title.bin build/music.bin build/rivals.bin build/track.bin > $@
	test "$$(wc -c < $@)" -eq 2097152
	rgbfix -v -p 0xff -m 0x19 -t SLIPSTREAM $@

build/city.bin: city.cpp
	mkdir -p build
	$(CXX) $(CXXFLAGS) city.cpp -o build/city
	./build/city

SAMEBOY ?= ../SameBoy
.PHONY: check preview quality
quality: Slipstream.gb
	./build/city --quality
build/check: capture.c
	mkdir -p build
	$(CC) -O2 -std=gnu11 -DGB_INTERNAL -DGB_VERSION='"1.0.2"' -DGB_COPYRIGHT_YEAR='"2026"' -I"$(SAMEBOY)" "$(SAMEBOY)"/Core/*.c capture.c -lm -o $@

check: quality build/check
	./build/check 1220 2
	./build/check 2020 4
	./build/check 1450 3
	mv build/sound.raw build/engine.raw
	./build/check 6900 1

preview: check
	sh preview.sh
