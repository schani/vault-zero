RGBASM ?= rgbasm
RGBLINK ?= rgblink
RGBFIX ?= rgbfix
CXXFLAGS = -O3 -std=c++17

Undertow.gb: main.asm pack.cjs build/film.bin Makefile
	node pack.cjs assets
	$(RGBASM) -o build/main.o main.asm
	$(RGBLINK) -o build/code.gb -n build/undertow.sym build/main.o
	node pack.cjs
	$(RGBFIX) -v -p 0xff -m 0x19 -t UNDERTOW Undertow.gb

build/film.bin: art.cpp
	mkdir -p build
	$(CXX) $(CXXFLAGS) art.cpp -o build/art
	./build/art

SAMEBOY ?= ../SameBoy
.PHONY: check preview
build/check: capture.c
	mkdir -p build
	$(CC) -O2 -std=gnu11 -DGB_INTERNAL -DGB_VERSION='"1.0.2"' -DGB_COPYRIGHT_YEAR='"2026"' -I"$(SAMEBOY)" "$(SAMEBOY)"/Core/*.c capture.c -lm -o $@

check: Undertow.gb build/check
	./build/check 5400 3
	./build/check 5400 2
	./build/check 5400 1

preview: check
	sh preview.sh

