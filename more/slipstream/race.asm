DEF LCDC EQU $ff40
DEF STAT EQU $ff41
DEF SCY EQU $ff42
DEF SCX EQU $ff43
DEF LY EQU $ff44
DEF DMA EQU $ff46
DEF BGP EQU $ff47
DEF shadow EQU $c000
DEF dash EQU $c100
SECTION "State", HRAM[$ff80]
dmaCode: ds 10
state:
pos: ds 2
lap: ds 1
rival: ds 3
speed: ds 1
offsetX: ds 1
subX: ds 1
lateral: ds 1
steer: ds 1
bend: ds 1
slide: ds 1
boost: ds 1
angle: ds 1
tick: ds 1
count: ds 1
done: ds 1
minutes: ds 1
seconds: ds 1
part: ds 1
joy: ds 1
keys: ds 1
hit: ds 1
paused: ds 1
previous: ds 1
half: ds 1
front: ds 1
rows: ds 1
metaLo: ds 1
cam: ds 1
nextCam: ds 1
car: ds 2
playerX: ds 1
songLo: ds 1
songHi: ds 1
songBank: ds 1
lastBoost: ds 1
skidAge: ds 1
noMusic: ds 1
shaft: ds 1
lastTarget: ds 1
shiftCut: ds 1
waveId: ds 1
regrip: ds 1
zoom: ds 1
driftDir: ds 1
yawStep: ds 1
reverseTicks: ds 1
lastTurn: ds 1
middle: ds 3
leader: ds 3
samples: ds 3
rank: ds 1
rivalBank: ds 1
roadBank: ds 1
metaHi: ds 1
metaBank: ds 1
mapPtr: ds 2
lowerPtr: ds 2
edgePtr: ds 2
streamPtr: ds 2
streamPtr2: ds 2
carBank: ds 1
cameraLo: ds 1
cameraHi: ds 1
savedSP: ds 2
stateEnd:
SECTION "Entry", ROM0[$100]
    nop
    jp Boot
    ds $150-@,0
SECTION "Program", ROM0[$150]
Boot:
    di
    ld sp,$dfff
    call VBlank
    xor a
    ldh [LCDC],a
    ldh [$ff26],a
    ldh [SCX],a
    ldh [SCY],a
    ld a,1
    ld [$2000],a
    ld hl,$4000
    ld de,$8000
    ld bc,4096
    call Copy
    ld de,$9800
    ld bc,576
    call Copy
    ld a,$e4
    ldh [BGP],a
    ld a,$91
    ldh [LCDC],a
    ld hl,Bass
    call SoundInit
    ld a,8
    ldh [songBank],a
    xor a
    ldh [boost],a
.title
    call WaitNew
    call Play
    ldh a,[songHi]
    cp $70
    jr c,.input
    ld a,$40
    ldh [songHi],a
.input
    ld a,$10
    call Read
    bit 3,a
    jr z,.title
    call WaitNew
    xor a
    ldh [LCDC],a
    ld hl,Dma
    ld de,dmaCode
    ld bc,DmaEnd-Dma
    call Copy
    ld a,1
    ld [$2000],a
    ld hl,$7000
    ld de,$8aa0
    ld bc,1376
    call Copy
    ld hl,LampTip
    ld de,$83e0
    ld bc,32
    call Copy
    ld hl,Extras
    ld de,$8700
    ld bc,256
    call Copy
    ld hl,$5400
    ld de,$9400
    ld bc,1024
    call Copy
    FOR y,3
        ld hl,Panel+20*y
        ld de,$9a00+32*y
        ld bc,20
        call Copy
    ENDR
    ld hl,state
    ld b,stateEnd-state
    xor a
.clear
    ld [hli],a
    dec b
    jr nz,.clear
    ld hl,shadow
    ld b,160
.oam
    ld [hli],a
    dec b
    jr nz,.oam
    call dmaCode
    ld hl,Panel
    ld de,dash
    ld bc,60
    call Copy
    ld a,14
    ldh [shaft],a
    ld hl,Exhaust
    call SoundInit
    ld a,2
    ldh [songBank],a
    ld a,$d0
    ldh [$ff48],a
    ld a,$e4
    ldh [$ff49],a
    call SetCar
    ld a,7
    ldh [rivalBank],a
    ld a,96
    ldh [rival],a
    ldh [middle],a
    ldh [leader],a
    ld a,1
    ldh [middle+1],a
    inc a
    ldh [leader+1],a
    call Standings
    ld a,90
    ldh [count],a
    ld a,8
    ldh [previous],a
    ld a,16
    ldh [cam],a
    ldh [nextCam],a
    xor a
    ldh [BGP],a
    ld a,$97
    ldh [front],a
    ldh [LCDC],a
Loop:
    call VBlank
    xor a
    ldh [SCY],a
    ld a,16
    ldh [SCX],a
    ldh a,[front]
    ldh [LCDC],a
    ldh a,[half]
    and a
    jp nz,.road
    call dmaCode
    ldh a,[nextCam]
    ldh [cam],a
    ; Static labels stay in the map. Transfer only changing HUD cells.
    MACRO dashRun
        ld de,dash+\1
        ld hl,$9a00+(\1/20)*32+\1%20
        REPT \2
            ld a,[de]
            inc e
            ld [hli],a
        ENDR
    ENDM
    dashRun 0,14
    dashRun 19,1
    dashRun 20,3
    dashRun 28,12
    dashRun 40,6
    dashRun 48,6
    dashRun 57,1
    ; Finish the rival before the first visible line.
    ldh a,[rivalBank]
    ld [$2000],a
    ldh a,[zoom]
    srl a
    ld h,a
    set 6,h
    ld a,$40
    jr nc,.rightSide
    add $80
.rightSide
    ld l,a
    ld sp,hl
    ld hl,$87c0
    REPT 32
        pop bc
        ld a,c
        ld [hli],a
        ld a,b
        ld [hli],a
    ENDR
    ldh a,[count]
    cp 90
    jr z,.road
    ld a,$1b
    ldh [BGP],a
.road
    MACRO loadPtr
        ldh a,[\1]
        ld l,a
        ldh a,[\1+1]
        ld h,a
    ENDM
    ldh a,[roadBank]
    ld [$2000],a
    ; The chase camera reveals 20, 22, then 24 columns. Fill the top
    ; ten rows in one VBlank and split the five wide rows across the other.
    MACRO mapLine
        ld l,\1
        REPT \2/2
            pop bc
            ld a,c
            ld [hli],a
            ld a,b
            ld [hli],a
        ENDR
    ENDM
    ldh a,[front]
    and 8
    rrca
    xor $9c
    ld d,a
    ldh a,[half]
    and a
    jp nz,.top
    loadPtr lowerPtr
    ld sp,hl
    ld h,d
    inc h
    mapLine 64,24
    mapLine 96,24
    jp .vehicle
.top
    loadPtr mapPtr
    ld sp,hl
    ld h,d
    FOR row,6
        mapLine 32*row+2,20
    ENDR
    mapLine 193,22
    mapLine 225,22
    inc h
    mapLine 0,24
    mapLine 32,24
.vehicle
    ldh a,[carBank]
    ld [$2000],a
    loadPtr car
    ld sp,hl
    ldh a,[front]
    and 8
    ld hl,$8400
    jr nz,.back
    ld hl,$8580
.back
    ldh a,[half]
    and a
    jr z,.ready
    ld bc,192
    add hl,bc
.ready
    ld a,13
    ldh [rows],a
.sync
    ldh a,[STAT]
    and 3
    cp 2
    jr nz,.sync
    MACRO literal
.busy\@
        ldh a,[STAT]
        rra
        jr nc,.busy\@
        pop bc
        pop de
.free\@
        ldh a,[STAT]
        rra
        jr c,.free\@
        ld a,c
        ld [hli],a
        ld a,b
        ld [hli],a
        ld a,e
        ld [hli],a
        ld a,d
        ld [hli],a
        REPT (\1-4)/2
            pop bc
            ld a,c
            ld [hli],a
            ld a,b
            ld [hli],a
        ENDR
    ENDM
.carRow
    literal 14
    ldh a,[rows]
    dec a
    ldh [rows],a
    jr nz,.carRow
    literal 10
    ldh a,[roadBank]
    ld [$2000],a
    ldh a,[half]
    and a
    jp nz,.upper
    loadPtr edgePtr
    ld sp,hl
    ldh a,[front]
    and 8
    rrca
    xor $9d
    ld h,a
    ld l,128
    REPT 3
        literal 12
        literal 12
        ld bc,8
        add hl,bc
    ENDR
    loadPtr streamPtr
    ld sp,hl
    ldh a,[front]
    and $10
    xor $80
    ld h,a
    ld l,0
    ldh a,[cameraLo]
    add 20
    ld e,a
    jp .first
.upper
    loadPtr streamPtr2
    ld sp,hl
    ldh a,[front]
    and $10
    xor $83
    ld h,a
    ld l,32
    ldh a,[cameraLo]
    add 14
    ld e,a
    ; A reference holds a bank index in the high and alignment bits.
    ; Restore DE for the camera lookup.
    MACRO loadTile
        IF \2
            ldh a,[roadBank]
            ld [$2000],a
        ENDC
        pop bc
        ld a,b
        xor c
        and $c0
        xor c
        and $c7
        rlca
        rlca
        add 112
        ld [$2000],a
        ldh a,[cameraHi]
        ld d,a
        res 7,b
        set 6,b
        ld a,c
        and $f8
        ld c,a
        inc e
        ld a,[de]
        ld d,a
.waitTile\@
        ldh a,[STAT]
        rra
        jr c,.waitTile\@
        REPT \1-1
            ld a,[bc]
            ld [hli],a
            inc c
        ENDR
        ld a,[bc]
        ld [hli],a
        ld a,d
        ldh [SCX],a
    ENDM
    ; The second refresh finishes tiles 50..60 before reusing $8800.
    loadTile 8,0
    ld a,10
    ldh [rows],a
.finishFront
    loadTile 8,1
    loadTile 8,1
    ldh a,[rows]
    dec a
    ldh [rows],a
    jp nz,.finishFront
    loadTile 8,1
    ld hl,$8800
    ld a,18
    jp .start
.first
    ld a,26
.start
    ldh [rows],a
.tileRow
    loadTile 8,1
    loadTile 8,1
    ldh a,[rows]
    dec a
    ldh [rows],a
    jp nz,.tileRow
    ; Scroll reaches its final value at line 72. The car, smoke and
    ; rivals can occupy all ten sprite slots on the remaining lines.
    ; Prefetch four bytes from the pattern using the stack before HBlank.
    MACRO nearTile
        ldh a,[roadBank]
        ld [$2000],a
        pop hl
        ld [savedSP],sp
        ld a,h
        xor l
        and $c0
        xor l
        and $c7
        rlca
        rlca
        add 112
        ld [$2000],a
        res 7,h
        set 6,h
        ld a,l
        and $f8
        ld l,a
        ld sp,hl
        ld h,d
        ld l,e
        pop bc
        pop de
.waitNear\@
        ldh a,[STAT]
        rra
        jr c,.waitNear\@
        ld a,c
        ld [hli],a
        ld a,b
        ld [hli],a
        ld a,e
        ld [hli],a
        ld a,d
        ld [hli],a
        REPT 2
            pop bc
            ld a,c
            ld [hli],a
            ld a,b
            ld [hli],a
        ENDR
        ld d,h
        ld e,l
        loadPtr savedSP
        ld sp,hl
    ENDM
    ld d,h
    ld e,l
    ld a,3
    ldh [rows],a
.near
    REPT 15
        nearTile
    ENDR
    ldh a,[rows]
    dec a
    ldh [rows],a
    jp nz,.near
    nearTile
    nearTile
    ld h,d
    ld l,e
    ; Resolve the final pattern while line 119 is being drawn.
    ldh a,[roadBank]
    ld [$2000],a
    pop bc
    ld a,b
    xor c
    and $c0
    xor c
    and $c7
    rlca
    rlca
    add 112
    ld [$2000],a
    res 7,b
    set 6,b
    ld a,c
    and $f8
    ld c,a
.waitFree
    ldh a,[STAT]
    rra
    jr c,.waitFree
    ld a,$81
    ldh [LCDC],a
    xor a
    ldh [SCX],a
    ld a,8
    ldh [SCY],a
.hudBusy
    ldh a,[STAT]
    rra
    jr nc,.hudBusy
.hudFree
    ldh a,[STAT]
    rra
    jr c,.hudFree
    REPT 8
        ld a,[bc]
        ld [hli],a
        inc c
    ENDR
    ld sp,$dfff
    ldh a,[half]
    xor 1
    ldh [half],a
    jr z,.advance
    call Draw
    ldh a,[car]
    add 192
    ldh [car],a
    ldh a,[car+1]
    adc 0
    ldh [car+1],a
    call Sound
    jp Loop
.advance
    ; The HUD disables objects. Stream the first half of the rival here.
    ldh a,[rivalBank]
    ld [$2000],a
    ldh a,[zoom]
    srl a
    ld h,a
    ld a,0
    rra
    ld l,a
    set 6,h
    ld sp,hl
    ld hl,$8780
    ld a,5
    ldh [rows],a
.flank
    ldh a,[STAT]
    rra
    jr nc,.flank
.blank
    ldh a,[STAT]
    rra
    jr c,.blank
    REPT 6
        pop bc
        ld a,c
        ld [hli],a
        ld a,b
        ld [hli],a
    ENDR
    ldh a,[rows]
    dec a
    ldh [rows],a
    jr nz,.flank
    literal 4
    ld sp,$dfff
    ldh a,[front]
    xor $18
    ldh [front],a
    call Physics
    call SetCar
    call Sound
    jp Loop

SetCar:
    call SelectRoad
    ldh a,[angle]
    bit 7,a
    jr z,.index
    cpl
    inc a
.index
    add a
    ld e,a
    ld d,0
    ld a,8
    ldh [carBank],a
    call InTunnel
    jr nc,.day
    ld a,9
    ldh [carBank],a
.day
    ld hl,Poses
    add hl,de
    ld a,[hli]
    ldh [car],a
    ld a,[hl]
    ldh [car+1],a
    ret
Poses:
    FOR i,9
        dw $7000+i*384
    ENDR

WaitNew:
    ldh a,[LY]
    cp 144
    jr nc,WaitNew
VBlank:
    ldh a,[LY]
    cp 144
    jr c,VBlank
    ret
Dma:
    ld a,HIGH(shadow)
    ldh [DMA],a
    ld a,40
.wait
    dec a
    jr nz,.wait
    ret
DmaEnd:
Copy:
    ld a,[hli]
    ld [de],a
    inc de
    dec bc
    ld a,b
    or c
    jr nz,Copy
    ret
Read:
    ldh [$ff00],a
    REPT 4
        ldh a,[$ff00]
    ENDR
    cpl
    and 15
    ret

Physics:
    ldh a,[joy]
    ld b,a
    ld a,$20
    call Read
    ldh [joy],a
    bit 2,a
    jr z,.buttons
    bit 2,b
    jr nz,.buttons
    ldh a,[noMusic]
    xor 1
    ldh [noMusic],a
    and a
    jr z,.buttons
    ldh a,[slide]
    and a
    jr nz,.buttons
    ldh [$ff17],a
.buttons
    ld a,$10
    call Read
    ldh [keys],a
    ld b,a
    ldh a,[previous]
    xor b
    and b
    ld c,a
    ld a,b
    ldh [previous],a
    ld a,$30
    ldh [$ff00],a
    bit 2,c
    jp nz,Boot
    bit 3,c
    jr z,.check
    ldh a,[done]
    and a
    jp nz,Boot
    ldh a,[count]
    and a
    jr nz,.check
    ldh a,[paused]
    xor 1
    ldh [paused],a
.check
    ldh a,[paused]
    and a
    jp nz,Silence
    ldh a,[done]
    and a
    ret nz
    ld a,$ff
    ldh [$ff25],a
    ldh a,[tick]
    inc a
    ldh [tick],a
    ldh a,[count]
    and a
    jr z,.race
    dec a
    ldh [count],a
    ld b,$05
    jr z,.go
    cp 89
    jr z,.beep
    cp 60
    jr z,.beep
    cp 30
    ret nz
.beep
    ld b,$04
.go
    ld a,$80
    ldh [$ff11],a
    ld a,$62
    ldh [$ff12],a
    ld a,$fc
    ldh [$ff13],a
    ld a,b
    or $82
    ldh [$ff14],a
    ret
.race
    call Clock
    call Metadata
    ld a,[hl]
    ldh [bend],a
    ld b,0
    ldh a,[joy]
    bit 0,a
    jr z,.left
    inc b
.left
    bit 1,a
    jr z,.steered
    dec b
.steered
    ld a,b
    ldh [steer],a
    ldh a,[hit]
    and a
    jr z,.handbrake
    dec a
    ldh [hit],a
    jr .gas
.handbrake
    ldh a,[keys]
    bit 1,a
    jr z,.release
    ldh a,[speed]
    cp 72
    jr c,.slow
    ldh a,[slide]
    or b
    jr z,.slow
    ldh a,[slide]
    cp 48
    jr nc,.slip
    inc a
    ldh [slide],a
.slip
    xor a
    ldh [boost],a
    ldh a,[speed]
    cp 119
    jr nc,.slow
    jr .gas
.slow
    ldh a,[speed]
    sub 4
    jr nc,.save
    xor a
    jr .save
.release
    ldh a,[slide]
    cp 7
    jr c,.grip
    srl a
    add 8
    ldh [boost],a
.grip
    xor a
    ldh [slide],a
.gas
    ldh a,[keys]
    bit 0,a
    jr nz,.power
    ldh a,[speed]
    sub 2
    jr nc,.save
    xor a
    jr .save
.power
    ldh a,[boost]
    and a
    jr z,.normal
    dec a
    ldh [boost],a
    ldh a,[speed]
    add 8
    cp 224
    jr c,.save
    ld a,224
    jr .save
.normal
    ldh a,[speed]
    cp 184
    jr z,.save
    jr c,.accel
    dec a
    jr .save
.accel
    cp 100
    jr nc,.fast
    add 2
.fast
    inc a
    inc a
.save
    ldh [speed],a
    call Handling
    jp Progress

Clock:
    ldh a,[part]
    inc a
    cp 30
    jr c,.part
    xor a
    ldh [part],a
    ldh a,[seconds]
    add 1
    daa
    cp $60
    jr nz,.seconds
    ldh a,[minutes]
    inc a
    cp 10
    jr c,.min
    ld a,9
.min
    ldh [minutes],a
    xor a
.seconds
    ldh [seconds],a
    ret
.part
    ldh [part],a
    ret

Handling:
    ; Lateral velocity is signed 4.4. Friction falls during a slide.
    ldh a,[speed]
    cp 10
    jr nc,.motion
    xor a
    ldh [lateral],a
    ldh [slide],a
    jp .target
.motion
    ldh a,[lateral]
    ld b,a
    bit 7,a
    jr z,.friction
    cpl
    inc a
.friction
    add 3
    srl a
    srl a
    ld c,a
    ldh a,[slide]
    and a
    jr z,.apply
    srl c
.apply
    bit 7,b
    jr z,.damp
    xor a
    sub c
    ld c,a
.damp
    ld a,b
    sub c
    ld b,a
    ldh a,[steer]
    add a
    add a
    add a
    add b
    ld b,a
    ; Speed-dependent outward acceleration on bends.
    ldh a,[speed]
    cp 48
    jr c,.straight
    ld c,a
    ldh a,[bend]
    ld d,a
    ld a,b
    sub d
    ld b,a
    ld a,c
    cp 154
    jr c,.straight
    ld a,b
    sub d
    ld b,a
.straight
    ld a,b
    add 64
    cp 129
    jr c,.inRange
    bit 7,b
    ld b,64
    jr z,.inRange
    ld b,-64
.inRange
    ld a,b
    ldh [lateral],a
    ldh a,[subX]
    add b
    ld c,a
    and 15
    ldh [subX],a
    ld a,c
    REPT 4
        sra a
    ENDR
    ld b,a
    ldh a,[offsetX]
    add b
    ld b,a
    add 62
    cp 125
    jr c,.ok
    bit 7,b
    ld b,61
    ld c,-32
    jr z,.wall
    ld b,-61
    ld c,32
.wall
    ld a,c
    ldh [lateral],a
    call Crash
.ok
    ld a,b
    ldh [offsetX],a
    ; Releasing the D-pad holds the slide, even as lateral speed crosses zero.
    ldh a,[steer]
    ld b,a
    ldh a,[slide]
    and a
    jr z,.road
    cp 1
    jr nz,.sliding
    ld a,b
    ldh [driftDir],a
.sliding
    ld a,b
    and a
    jr nz,.full
    ldh a,[driftDir]
.full
    add a
    add a
    jr .target
.road
    ld a,b
.target
    add a
    ld c,a
    ldh a,[angle]
    ld b,a
    ld a,c
    sub b
    jr nz,.sweep
    ; Once centered, either direction can start immediately.
    or b
    jr nz,.steady
    ldh a,[lastTurn]
    ld c,a
    ldh a,[tick]
    sub c
    cp 3
    jr c,.steady
    xor a
    ldh [yawStep],a
    jr .steady
.sweep
    rlca
    sbc a
    or 1
    ld c,a
    ; Take one pose per tick. Require sustained input to reverse the sweep.
    ldh a,[yawStep]
    and a
    jr z,.turn
    cp c
    jr z,.turn
    ldh a,[reverseTicks]
    inc a
    ldh [reverseTicks],a
    cp 4
    ret c
.turn
    ldh a,[tick]
    ldh [lastTurn],a
    ld a,c
    ldh [yawStep],a
    add b
    ldh [angle],a
    ldh a,[slide]
    and a
    jr z,.steady
    ld a,c
    ldh [driftDir],a
.steady
    xor a
    ldh [reverseTicks],a
    ret

Crash:
    ldh a,[hit]
    and a
    ret nz
    ld a,13
    ldh [hit],a
    xor a
    ldh [boost],a
    ldh [slide],a
    ldh a,[speed]
    srl a
    ldh [speed],a
    ret
    ; Signed race distance in A:HL includes laps across the finish line.
    MACRO callGap
    ldh a,[pos]
    ld b,a
    ldh a,[\1]
    sub b
    ld l,a
    ldh a,[pos+1]
    ld b,a
    ldh a,[\1+1]
    sbc b
    ld h,a
    ldh a,[lap]
    ld b,a
    ldh a,[\1+2]
    sbc b
    ENDM
Progress:
    ldh a,[speed]
    srl a
    srl a
    ld b,a
    ldh a,[pos]
    add b
    ldh [pos],a
    jr nc,.rival
    ldh a,[pos+1]
    inc a
    ldh [pos+1],a
    jr nz,.rival
    ldh a,[lap]
    inc a
    ldh [lap],a
    cp 2
    jr c,.rival
    ld a,1
    ldh [done],a
    ; Only cars that already crossed the finish line beat the player.
    ldh a,[rival+2]
    srl a
    ld b,a
    ldh a,[middle+2]
    srl a
    add b
    ld b,a
    ldh a,[leader+2]
    srl a
    add b
    add 66
    ldh [rank],a
    ret
.rival
    MACRO inLane
    call Metadata
    inc hl
    inc hl
    ld a,[hli]
    IF \1 == 0
        sub [hl]
    ELIF \1 == 1
        add [hl]
    ENDC
    ld b,a
    ldh a,[offsetX]
    sub b
    add 32
    cp 65
    ENDM
    ; Each driver has separate straight, sweeper and hairpin speeds.
    ; Run the leader first so following cars can leave braking room.
    MACRO drive
    ldh a,[\1+2]
    cp 2
    jp nc,.skip\@
    ldh a,[\1+1]
    ld l,a
    ld h,HIGH(Pace)+\2
    ld c,[hl]
    ld a,l
    cp 9
    jr nc,.pace\@
    ldh a,[\1+2]
    and a
    jr nz,.pace\@
    ld c,27+\2
.pace\@
    callGap \1
    bit 7,a
    jr nz,.chase\@
    and a
    jr nz,.wait\@
    ld a,h
    cp 5
    jr c,.step\@
.wait\@
    ld c,36
    jr .step\@
.chase\@
    ld a,h
    inc a
    jr nz,.recover\@
    bit 7,l
    jr nz,.follow\@
.recover\@
    inc c
    inc c
.follow\@
    ; A car coming from behind waits for a clear line before pulling alongside.
    ld a,h
    inc a
    jr nz,.step\@
    ld a,l
    cp 148
    jr c,.step\@
    ldh a,[rank]
    cp 67+\2
    jr nc,.step\@
    ld e,l
    inLane \2
    jr nc,.step\@
    ld a,204
    sub e
    jr nc,.limit\@
    xor a
.limit\@
    cp c
    jr nc,.step\@
    ld c,a
.step\@
    ldh a,[\1]
    add c
    ldh [\1],a
    jr nc,.space\@
    ldh a,[\1+1]
    inc a
    ldh [\1+1],a
    jr nz,.space\@
    ldh a,[\1+2]
    inc a
    ldh [\1+2],a
.space\@
    IF _NARG == 3
        ldh a,[\3+2]
        cp 2
        jr nc,.skip\@
        ldh a,[\1]
        ld b,a
        ldh a,[\3]
        sub b
        ldh a,[\1+1]
        ld b,a
        ldh a,[\3+1]
        sbc b
        jr nz,.skip\@
        ; Eight sections leave only one opponent in the player's sprite rows.
        ldh a,[\3]
        ldh [\1],a
        ldh a,[\3+1]
        sub 1
        ldh [\1+1],a
        ldh a,[\3+2]
        sbc 0
        ldh [\1+2],a
    ENDC
.skip\@
    ENDM
    drive leader,2
    drive middle,1,leader
    drive rival,0,middle
Standings:
    ld a,66
    ldh [rank],a
    MACRO locate
    callGap \1
    bit 7,a
    jr nz,.behind\@
    ld b,a
    ldh a,[rank]
    inc a
    ldh [rank],a
    ld a,b
    and a
    jr nz,.hide\@
    ldh a,[\1+2]
    cp 2
    jr nc,.hide\@
    ld a,h
    cp 8
    jr nc,.hide\@
    and a
    jr nz,.far\@
    ld a,l
    cp 55
    jr nc,.near\@
    ldh a,[speed]
    cp 150
    jr c,.near\@
    push hl
    inLane \2
    call c,Crash
    pop hl
.near\@
    ld a,l
    rrca
    rrca
    rrca
    and 31
    jr .save\@
.far\@
    add hl,hl
    add hl,hl
    ld a,h
    add 28
    jr .save\@
.behind\@
    ld a,h
    inc a
    jr nz,.hide\@
    ld a,l
    cp 204
    jr c,.hide\@
    cpl
    srl a
    add 116
    jr .save\@
.hide\@
    ld a,$ff
.save\@
    ldh [samples+\2],a
    ENDM
    locate rival,0
    locate middle,1
    locate leader,2
    ret

SoundInit:
    xor a
    ldh [$ff26],a
    ldh [songLo],a
    ldh [noMusic],a
    ldh [skidAge],a
    ld a,$40
    ldh [songHi],a
    ld a,$80
    ldh [$ff26],a
    ld a,$77
    ldh [$ff24],a
    ld a,$ff
    ldh [$ff25],a
    ld de,$ff30
    ld bc,16
    call Copy
    ld a,$80
    ldh [$ff1a],a
    ldh [$ff1e],a
    ret

Sound:
    ldh a,[paused]
    and a
    ret nz
    ldh a,[done]
    and a
    jr z,.race
    ldh a,[songBank]
    cp 8
    jr z,.finish
    ld a,8
    ldh [songBank],a
    ld a,$70
    ldh [songHi],a
    xor a
    ldh [songLo],a
    ldh [$ff1c],a
.finish
    ldh a,[songHi]
    cp $7c
    jp nc,Silence
    jp Play
.race
    call MotorSound
    ldh a,[count]
    and a
    ret nz
Play:
    ; Keep the song clock in sixteen-byte units. Bank 2 maps it to
    ; shared register events in banks 3 and 4.
    ldh a,[songBank]
    sub 2
    swap a
    srl a
    ld b,a
    ldh a,[songHi]
    and $3f
    ld h,a
    ldh a,[songLo]
    ld l,a
    REPT 3
        srl h
        rr l
    ENDR
    ld a,h
    or b
    or $40
    ld h,a
    ld a,2
    ld [$2000],a
    ld a,[hli]
    ld h,[hl]
    ld l,a
    ld a,3
    bit 7,h
    jr z,.event
    inc a
    res 7,h
    set 6,h
.event
    ld [$2000],a
    ldh a,[songLo]
    add 16
    ldh [songLo],a
    jr nc,.note
    ldh a,[songHi]
    inc a
    cp $80
    jr c,.save
    ldh a,[songBank]
    inc a
    cp 8
    jr c,.next
    ld a,2
.next
    ldh [songBank],a
    ld a,$40
.save
    ldh [songHi],a
.note
    ldh a,[noMusic]
    and a
    jr z,.lead
    xor a
    ldh [$ff12],a
    ld a,l
    add 4
    ld l,a
    jr .second
.lead
    ld a,[hli]
    ld b,a
    ld a,[hli]
    and a
    jr z,.tie
    ldh [$ff12],a
    ld a,b
    ldh [$ff11],a
.tie
    ld a,[hli]
    ld b,a
    ld a,[hli]
    and a
    jr z,.second
    ld c,a
    ld a,b
    ldh [$ff13],a
    ld a,c
    ldh [$ff14],a
.second
    ldh a,[songBank]
    cp 8
    jr z,.chord
    ldh a,[slide]
    and a
    jr nz,.tire
    ldh a,[skidAge]
    and a
    jr z,.checkBass
    xor a
    ldh [skidAge],a
    ld a,$22
    ldh [$ff17],a
    ld a,$98
    ldh [$ff18],a
    ld a,$87
    ldh [$ff19],a
    jr .skipBass
.checkBass
    ldh a,[noMusic]
    and a
    jr z,.chord
    jr .skipBass
.tire
    ldh a,[skidAge]
    ld b,a
    add a
    inc a
    ld e,a
    ld d,0
    ld a,b
    inc a
    and 127
    jr nz,.age
    ld a,64
.age
    ldh [skidAge],a
    push hl
    ld hl,TirePitch
    add hl,de
    ld a,[hl]
    pop hl
    ldh [$ff18],a
    ld a,b
    and 7
    jr nz,.skipBass
    ld a,$80
    ldh [$ff16],a
    ldh a,[waveId]
    cp waveLock
    ld a,$23
    jr c,.scrub
    ld a,$33
.scrub
    ldh [$ff17],a
    ld a,$87
    ldh [$ff19],a
.skipBass
    ld a,l
    add 4
    ld l,a
    jr .bass
.chord
    ld a,[hli]
    ld b,a
    ld a,[hli]
    and a
    jr z,.hold
    ldh [$ff17],a
    ld a,b
    ldh [$ff16],a
.hold
    ld a,[hli]
    ld b,a
    ld a,[hli]
    and a
    jr z,.bass
    ld c,a
    ld a,b
    ldh [$ff18],a
    ld a,c
    ldh [$ff19],a
.bass
    ldh a,[songBank]
    cp 8
    jr nz,.raceNoise
    ld a,[hli]
    ldh [$ff1c],a
    ld a,[hli]
    ldh [$ff1d],a
    ld a,[hli]
    ldh [$ff1e],a
    jr .kit
.raceNoise
    inc l
    inc l
    inc l
    ldh a,[hit]
    and a
    jr z,.drift
    cp 13
    jr nz,.debris
    ldh a,[half]
    and a
    ret nz
    ld bc,$9255
    jr Noise
.debris
    cp 8
    jr c,.kit
    ld a,$64
    ldh [$ff22],a
    ret
.drift
    ldh a,[skidAge]
    and a
    jr z,.boost
    dec a
    and 7
    ret nz
    ld bc,$3324
    ldh a,[skidAge]
    and 8
    jr z,Noise
    ld c,$34
    jr Noise
.boost
    ldh a,[boost]
    and a
    jr z,.kit
    ldh a,[lastBoost]
    and a
    jr nz,.kit
    inc a
    ldh [lastBoost],a
    ld bc,$4233
    jr Noise
.kit
    ldh a,[boost]
    and a
    jr nz,.drum
    ldh [lastBoost],a
.drum
    ldh a,[shiftCut]
    cp 5
    ld bc,$5274
    jr z,Noise
    ldh a,[noMusic]
    and a
    jr z,.score
    ldh a,[speed]
    cp 12
    ret c
    ldh a,[half]
    and a
    ret nz
    ldh a,[tick]
    and 3
    ret nz
    ld bc,$2565
    ldh a,[speed]
    cp 160
    jr c,Noise
    ld c,$54
    jr Noise
.score
    ld a,[hli]
    and a
    ret z
    ld b,a
    ld c,[hl]
Noise:
    ld a,b
    ldh [$ff21],a
    ld a,c
    ldh [$ff22],a
    ld a,$80
    ldh [$ff23],a
    ret
; Byte offsets into the eight 32-sample waves in music.cjs.
DEF waveIdle EQU 0*16
DEF wavePull EQU 1*16
DEF waveCoast EQU 2*16
DEF waveCruise EQU 3*16
DEF waveScrub EQU 4*16
DEF waveSlide EQU 5*16
DEF waveLock EQU 6*16
DEF wavePower EQU 7*16
; Track shaft speed separately from road speed. Cut power on an upshift,
; then let the revs catch up as the clutch takes the load again.
MotorSound:
    ldh a,[slide]
    and a
    jp nz,.spin
    ldh a,[regrip]
    and a
    jr z,.normal
    dec a
    ldh [regrip],a
    ld b,waveScrub
    cp 3
    jr c,.soft
    ld b,waveSlide
.soft
    ldh a,[shaft]
    sub 3
    ldh [shaft],a
    jp .drive
.normal
    ldh a,[count]
    and a
    jr z,.driving
    ld b,waveIdle
    ld c,14
    ldh a,[keys]
    and 1
    jr z,.smooth
    ld b,wavePull
    ldh a,[count]
    cp 60
    jr nc,.smooth
.revUp
    sub 30
    jr nc,.revUp
    add 30
    cp 10
    jr c,.fall
    cpl
    add 31
    jr .rev
.fall
    add a
.rev
    add a
    add a
    add 14
    ld c,a
    jr .smooth
.driving
    ldh a,[speed]
    ld e,a
    ld d,0
    ld hl,Gears
    add hl,de
    ld c,[hl]
    ldh a,[lastTarget]
    sub c
    jr c,.save
    cp 42
    jr c,.save
    ldh a,[hit]
    and a
    jr nz,.save
    ld a,6
    ldh [shiftCut],a
.save
    ld a,c
    ldh [lastTarget],a
    ld b,waveCoast
    ldh a,[shiftCut]
    and a
    jr z,.throttle
    dec a
    ldh [shiftCut],a
    jr .smooth
.throttle
    ldh a,[keys]
    and 1
    jr z,.smooth
    ld b,wavePull
    ld a,e
    cp 184
    jr nz,.smooth
    ldh a,[boost]
    and a
    jr nz,.smooth
    ld b,waveCruise
    ldh a,[bend]
    bit 7,a
    jr z,.inside
    cpl
    inc a
.inside
    add a
    add a
    add a
    ld d,a
    ld a,c
    sub d
    ld c,a
.smooth
    ldh a,[shaft]
    ld e,a
    ld a,c
    sub e
    jr nc,.rise
    cpl
    inc a
    add 3
    srl a
    srl a
    ld c,a
    ld a,e
    sub c
    jr .rpm
.rise
    add 3
    srl a
    srl a
    add e
.rpm
    ldh [shaft],a
    ld c,a
    ld a,b
    cp wavePull
    jr nz,.fluctuation
    ld a,c
    cp 146
    jr c,.fluctuation
    ld b,wavePower
.fluctuation
    ldh a,[tick]
    add a
    ld e,a
    ldh a,[half]
    or e
    and 63
    ld e,a
    ld d,0
    ld hl,Rumble
    add hl,de
    ld a,[hl]
    add a
    add c
    jr .drive
.spin
    xor a
    ldh [lastTarget],a
    ldh [shiftCut],a
    ; Keep some scrub as the rear tires hook up.
    ld a,5
    ldh [regrip],a
    ldh a,[skidAge]
    add a
    ld e,a
    ld d,0
    ld hl,TirePitch
    add hl,de
    ld b,waveScrub
    ld a,e
    cp 6
    jr c,.grip
    ld b,waveSlide
    cp 14
    jr c,.grip
    ldh a,[angle]
    add 5
    cp 11
    jr c,.grip
    ld b,waveLock
.grip
    ldh a,[speed]
    srl a
    srl a
    srl a
    sub 19
    add [hl]
    ldh [shaft],a
.drive
    ld e,a
    ld d,0
    ld hl,Motor
    add hl,de
    add hl,de
    ld a,[hli]
    ldh [$ff1d],a
    ld c,[hl]
    ldh a,[waveId]
    cp b
    jr z,.pitch
    ld a,b
    ldh [waveId],a
    ld e,a
    ld hl,Exhaust
    add hl,de
    ; Disable the DMG wave DAC before replacing the cycle.
    xor a
    ldh [$ff1a],a
    FOR i,16
        ld a,[hli]
        ldh [$ff30+i],a
    ENDR
    ld a,$80
    ldh [$ff1a],a
    set 7,c
.pitch
    ld a,$20
    ldh [$ff1c],a
    ld a,c
    ldh [$ff1e],a
    ret
Rumble:
    db 0,2,1,4,2,4,3,5,2,3,2,1,2,0,-1,0
    db -2,-5,-3,-6,-3,-4,-2,1,-2,0,1,-1,2,3,1,2
    db 0,2,0,3,1,4,2,0,-1,1,-2,-1,-3,-6,-4,-3
    db -2,-3,-1,-4,-2,0,-2,-3,-1,0,2,1,4,3,1,2
Exhaust: INCBIN "build/waves.bin"
Gears: INCBIN "build/gears.bin"
TirePitch: INCBIN "build/tire.bin"
Silence:
    xor a
    ldh [$ff25],a
    ret
Bass:
    db $89,$ce,$ff,$ed,$ba,$98,$77,$77,$76,$66,$66,$54,$31,$00,$13,$46
Motor: INCBIN "build/motor.bin"

Draw:
    ldh a,[offsetX]
    sra a
    sra a
    ld b,a
    ; Let the camera lean into the slide as the rear of the car swings out.
    ldh a,[angle]
    add b
    add 16
    bit 7,a
    jr z,.positive
    xor a
.positive
    cp 32
    jr c,.inside
    ld a,31
.inside
    ldh [nextCam],a
    ld b,a
    ldh a,[offsetX]
    sub b
    add 80
    ldh [playerX],a
    ld c,a
    ldh a,[front]
    and 8
    ld d,88
    jr z,.pose
    ld d,64
.pose
    ld hl,shadow
    ld b,104
    ld e,0
    ldh a,[angle]
    bit 7,a
    jr z,.body
    ld e,$20
.body
    call Six
    ldh a,[playerX]
    ld c,a
    ld b,120
    call Six
    call Opponents
    call Smoke
    call Lights
    jp Dashboard
Six:
    bit 5,e
    jr z,.forward
    ld a,c
    add 40
    ld c,a
    ; Unroll both directions to finish drawing before the map transfer.
    MACRO spriteRow
        REPT 6
            ld a,b
            ld [hli],a
            ld a,c
            ld [hli],a
            add \1
            ld c,a
            ld a,d
            ld [hli],a
            inc d
            inc d
            ld a,e
            ld [hli],a
        ENDR
        ret
    ENDM
    spriteRow -8
.forward
    spriteRow 8

Opponents:
    xor a
    FOR i,12
        ld [shadow+48+4*i],a
    ENDR
    ldh a,[samples]
    ld d,0
    cp $ff
    call nz,.draw
    ldh a,[samples+1]
    ld d,32
    cp $ff
    call nz,.draw
    ldh a,[samples+2]
    ld d,64
    cp $ff
    call nz,.draw
    ret
.draw
    ; D selects the car and lane. E indexes the perspective samples.
    push af
    ld e,a
    cp 116
    jr c,.sample
    ld e,0
.sample
    call Metadata
    ld a,e
    and $fc
    add 4
    add l
    ld l,a
    ld a,[hli]
    ld c,a
    ld a,[hli]
    ld b,a
    ld a,[hli]
    ld h,[hl]
    ld l,a
    ld a,4
    ld [$2000],a
    ld a,e
    cp 4
    jr nc,.delta
    ld bc,0
.delta
    and 3
    add a
    or l
    ld l,a
    ld a,[hli]
    add c
    ld c,a
    ld a,[hl]
    add b
    ld b,a
    bit 6,d
    jr nz,.center
    call Metadata
    ld a,l
    add 4
    ld l,a
    ld a,[hli]
    add e
    ld h,[hl]
    ld l,a
    jr nc,.lane
    inc h
.lane
    ld a,10
    ld [$2000],a
    ld a,c
    bit 5,d
    jr z,.leftLane
    add [hl]
    jr .line
.leftLane
    sub [hl]
.line
    ld c,a
.center
    ; Follow the rear bumper down behind the dash after a pass.
    pop af
    cp 116
    jr c,.camera
    ld b,a
.camera
    ld a,b
    cp 120
    jr c,.visible
    ld a,119
.visible
    ld l,a
    ldh a,[nextCam]
    srl a
    jr nc,.left
    set 7,l
.left
    add HIGH(Camera)
    ld h,a
    ld a,c
    add 16
    sub [hl]
    ld c,a
    ; Give the nearest visible driver the streamed model, even on the horizon.
    ld a,[shadow+48]
    and a
    jr z,.close
    ; Farther cars share two resident silhouettes.
    ld h,HIGH(shadow)
    ld a,d
    rrca
    rrca
    add 72
    ld l,a
    ld d,112
    ld a,e
    cp 35
    jp nc,.pair
    ld d,114
    jp .pair
.close
    ld hl,Widths
    ld a,l
    add e
    ld l,a
    jr nc,.width
    inc h
.width
    ld a,[hl]
    or d
    ld d,a
    ; The lamps light under braking on the approach to a hairpin.
    call Metadata
    inc hl
    ld a,[hl]
    add 2
    cp 5
    jr c,.lights
    set 4,d
.lights
    ld a,d
    ldh [zoom],a
    and 15
    push af
    ; Project the side facing the chase camera, with extra yaw through bends.
    ldh a,[bend]
    add 4
    srl a
    ld e,a
    ld a,c
    cp 62
    jr nc,.checkRight
    inc e
    jr .pose
.checkRight
    cp 99
    jr c,.pose
    dec e
.pose
    ld a,e
    bit 7,a
    jr z,.positive
    xor a
.positive
    cp 5
    jr c,.index
    ld a,4
.index
    add 5
    ldh [rivalBank],a
    ld hl,shadow+48
    pop af
    ld d,122
    cp 8
    jr nc,.wide
    call .normal
    inc d
    inc d
    jr .normal
.wide
    push af
    ld a,c
    sub 8
    ld c,a
    ld d,120
    REPT 3
        call .normal
        inc d
        inc d
    ENDR
    call .normal
    pop af
    cp 13
    ret c
    ld d,116
    ld a,b
    sub 16
    ld b,a
    ldh a,[rivalBank]
    sub 7
    add c
    sub 24
    ld c,a
.pair
    call .normal
    jr .mirror
.normal
    ld a,b
    ld [hli],a
    ld a,c
    ld [hli],a
    add 8
    ld c,a
    ld a,d
    ld [hli],a
    xor a
    ld [hli],a
    ret
.mirror
    ld a,b
    ld [hli],a
    ld a,c
    ld [hli],a
    add 8
    ld c,a
    ld a,d
    ld [hli],a
    ld a,$20
    ld [hli],a
    ret
Widths:
    db 15,15,14,13,13,12,12,11,11,10,10,10,9,9,9,9,8,8,8,8,7,7,7,7,7
    db 6,6,6,6,6,6,6
    db 6,5,4,4,4,3,3,3,2,2,2,2,2,2,2,2,2,1,1,1,1,1,1,1,1,1,1,1
Smoke:
    ld hl,shadow+96
    xor a
    ld [hl],a
    ld [shadow+100],a
    ld [shadow+104],a
    ld [shadow+108],a
    ; Six player objects and four rival objects fill a scanline.
    ld a,[shadow+48]
    cp 106
    ret nc
    ldh a,[slide]
    ld b,a
    ldh a,[hit]
    or b
    ret z
    ldh a,[tick]
    and 7
    ld b,a
    ld c,0
    call .puff
    ld c,31
    call .puff
    ld a,b
    xor 4
    ld b,a
    ld c,2
    call .puff
    ld c,29
.puff
    ld a,128
    sub b
    ld [hli],a
    ldh a,[angle]
    bit 7,a
    ld a,b
    jr nz,.right
    cpl
    inc a
.right
    add a
    add c
    ld d,a
    ldh a,[playerX]
    add d
    ld [hli],a
    ld a,b
    and 4
    rrca
    swap a
    ld e,a
    ld a,118
    ld [hli],a
    ld a,e
    ld [hli],a
    ret

; Glyph IDs shared with assets.cjs.
NEWCHARMAP hud
CHARMAP " ",64
FOR i,10
    CHARMAP STRSLICE("0123456789",i,i+1),65+i
ENDR
FOR i,26
    CHARMAP STRSLICE("ABCDEFGHIJKLMNOPQRSTUVWXYZ",i,i+1),75+i
ENDR
CHARMAP ".",101
CHARMAP "/",102
CHARMAP ":",103
Dashboard:
    ; Reset just the tachometer. Other changing cells are overwritten below.
    ld hl,dash
    ld a,105
    REPT 14
        ld [hli],a
    ENDR
    ; Speed digits in a two-row font.
    ldh a,[speed]
    ld b,108
.hundreds
    cp 100
    jr c,.tens
    sub 100
    inc b
    jr .hundreds
.tens
    ld c,108
.digits
    cp 10
    jr c,.print
    sub 10
    inc c
    jr .digits
.print
    ld hl,dash+21
    add 108
    ld [hld],a
    ld a,b
    ld [hli],a
    ld a,[hl]
    ld [dash+22],a
    ld a,c
    ld [hl],a
    add 10
    ld [dash+41],a
    ld a,b
    add 10
    ld [dash+40],a
    ld a,[dash+22]
    add 10
    ld [dash+42],a
    ldh a,[speed]
    ld b,66
    cp 56
    jr c,.gear
    inc b
    cp 100
    jr c,.gear
    inc b
    cp 144
    jr c,.gear
    inc b
.gear
    ld a,b
    ld [dash+45],a
    ldh a,[speed]
    swap a
    and $f
    ld b,a
    ld hl,dash
    jr z,.time
.bar
    ld a,104
    ld [hli],a
    dec b
    jr nz,.bar
.time
    ldh a,[minutes]
    add 65
    ld [dash+48],a
    ldh a,[seconds]
    ld b,a
    swap a
    and $f
    add 65
    ld [dash+50],a
    ld a,b
    and $f
    add 65
    ld [dash+51],a
    ldh a,[part]
    ld b,65
.tenth
    sub 3
    jr c,.unit
    inc b
    jr .tenth
.unit
    ld a,b
    ld [dash+53],a
    ldh a,[lap]
    cp 2
    jr c,.lap
    dec a
.lap
    add 66
    ld [dash+57],a
    ldh a,[rank]
    ld [dash+19],a
    ld hl,Drive
    ldh a,[count]
    and a
    jr z,.status
    ld hl,Three
    cp 61
    jr nc,.put
    ld hl,Two
    cp 31
    jr nc,.put
    ld hl,One
    jr .put
.status
    ldh a,[done]
    and a
    jr z,.play
    ld hl,Won
    ld a,[dash+19]
    cp 66
    jr z,.put
    ld hl,Lost
    jr .put
.play
    ld hl,Pause
    ldh a,[paused]
    and a
    jr nz,.put
    ld hl,Impact
    ldh a,[hit]
    and a
    jr nz,.put
    ld hl,Turbo
    ldh a,[boost]
    and a
    jr nz,.put
    ld hl,Drift
    ldh a,[slide]
    and a
    jr nz,.put
    ld hl,Drive
    ldh a,[bend]
    and a
    jr z,.put
    ld hl,Left
    bit 7,a
    jr nz,.put
    ld hl,Right
.put
    ld de,dash+28
    REPT 12
        ld a,[hli]
        ld [de],a
        inc e
    ENDR
    ret
Panel:
    REPT 14
        db 105
    ENDR
    db "   P 4"
    db "    KMH             "
    db "    G1  0:00.0   1/2"
Drive:  db "STRAIGHT    "
Three:  db "READY   3   "
Two:    db "READY   2   "
One:    db "READY   1   "
Pause:  db "PAUSED      "
Left:   db "LEFT        "
Right:  db "RIGHT       "
Turbo:  db "BOOST       "
Drift:  db "DRIFT       "
Impact: db "IMPACT      "
Won:    db "WON   START "
Lost:   db "LOST  START "
SETCHARMAP main
Extras: INCBIN "build/extras.bin"
LampTip: INCBIN "build/lampTip.bin"
Aim: INCBIN "build/aim.bin"

; The projected pools reach the portal before the car does.
InTunnel:
    ldh a,[pos+1]
    sub $7c
    cp $25
    ret

Lights:
    call InTunnel
    jr c,.on
    xor a
    FOR i,4
        ld [shadow+112+4*i],a
    ENDR
    ret
.on
    ; Use the exact pose and screen position used by the two car rows.
    ldh a,[angle]
    add 8
    ld b,a
    add a
    add b
    add a
    add a
    ld l,a
    ld h,0
    ld de,Aim
    add hl,de
    ldh a,[playerX]
    ld b,a
    ld de,shadow+112
    REPT 4
        ld a,88
        ld [de],a
        inc e
        ld a,[hli]
        add b
        ld [de],a
        inc e
        ld a,[hli]
        ld [de],a
        inc e
        ld a,[hli]
        ld [de],a
        inc e
    ENDR
    ret

SECTION "Perspective", ROM0, ALIGN[8]
Camera: INCBIN "build/camera.bin"
Pace: INCBIN "build/pace.bin"

Metadata:
    ldh a,[metaBank]
    ld [$2000],a
    ldh a,[metaLo]
    ld l,a
    ldh a,[metaHi]
    ld h,a
    ret

; Bank 1 has a three-byte directory per section (bank, address).
SelectRoad:
    ld a,1
    ld [$2000],a
    ldh a,[pos]
    and $e0
    ld l,a
    ldh a,[pos+1]
    ld h,a
    REPT 5
        srl h
        rr l
    ENDR
    ld a,h
    add 11
    ldh [metaBank],a
    ld a,l
    rrca
    rrca
    ld b,a
    and $c0
    ldh [metaLo],a
    ld a,b
    and $3f
    or $40
    ldh [metaHi],a
    ld d,h
    ld e,l
    add hl,hl
    add hl,de
    ld de,$5800
    add hl,de
    ld a,[hli]
    ldh [roadBank],a
    ld a,[hli]
    ldh [mapPtr],a
    ld h,[hl]
    ld l,a
    ld a,h
    ldh [mapPtr+1],a
    MACRO advancePtr
        ld de,\2
        add hl,de
        ld a,l
        ldh [\1],a
        ld a,h
        ldh [\1+1],a
    ENDM
    advancePtr lowerPtr,212
    advancePtr edgePtr,48
    advancePtr streamPtr,72
    advancePtr streamPtr2,200
    ldh a,[nextCam]
    srl a
    ld b,a
    ld a,0
    rra
    ldh [cameraLo],a
    ld a,b
    add HIGH(Camera)
    ldh [cameraHi],a
    ret
