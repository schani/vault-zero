; Undertow, DMG / MBC5
DEF P1 EQU $ff00
DEF LCDC EQU $ff40
DEF STAT EQU $ff41
DEF SCX EQU $ff43
DEF LY EQU $ff44
DEF DMA EQU $ff46
DEF BGP EQU $ff47
DEF OBP0 EQU $ff48
DEF OBP1 EQU $ff49
DEF shadow EQU $c000
SECTION "State", HRAM[$ff80]
dmaCode: ds 10
bankLo: ds 1
bankHi: ds 1
page: ds 1
half: ds 1
display: ds 1
clock: ds 1
keys: ds 1
held: ds 1
cinema: ds 1
py: ds 1
px: ds 1
echo: ds 1
drift: ds 1
goalX: ds 1
goalY: ds 1
active: ds 1
caught: ds 1
score: ds 1
burst: ds 1
rows: ds 1
scroll: ds 1
wing: ds 1
history: ds 1
trail: ds 16
manual: ds 1
SECTION "Entry", ROM0[$100]
    nop
    jp Main
    ds $150-@,0
SECTION "Player", ROM0[$150]
Main:
    di
    ld sp,$dfff
    call VBlank
    xor a
    ldh [LCDC],a
    ldh [$ff26],a
    ldh [$ff42],a
    ld hl,$ff80
    ld b,64
.init
    ld [hli],a
    dec b
    jr nz,.init
    ld hl,shadow
    ld b,160
.clear
    ld [hli],a
    dec b
    jr nz,.clear
    ld hl,Dma
    ld de,dmaCode
    ld bc,DmaEnd-Dma
    call Copy
    ld hl,Common
    ld de,$8800
    ld bc,2048
    call Copy
    ld hl,Sprites
    ld de,$8600
    ld bc,512
    call Copy
    ld a,$80
    ldh [$ff26],a
    ld a,$77
    ldh [$ff24],a
    ld a,$ff
    ldh [$ff25],a
    ld hl,Wave
    ld de,$ff30
    ld bc,16
    call Copy
    ld a,$80
    ldh [$ff1a],a
    ld a,$20
    ldh [$ff1c],a
    ld a,1
    ldh [bankLo],a
    ld a,$40
    ldh [page],a
    ld a,88
    ldh [py],a
    ldh [echo],a
    ld a,60
    ldh [px],a
    ld a,$93
    ldh [display],a
    ldh [LCDC],a
    ld a,$d0
    ldh [OBP0],a
    ld a,$2c
    ldh [OBP1],a
    xor a
    ldh [BGP],a
.loop
    call VBlank
    ldh a,[display]
    ldh [LCDC],a
    ; Alternate trail highlights at half intensity on the original LCD.
    ldh a,[half]
    and a
    jr z,.dma
    ld a,[shadow+60]
    push af
    xor a
    ld [shadow+60],a
    call dmaCode
    pop af
    ld [shadow+60],a
    jr .palette
.dma
    call dmaCode
.palette
    ldh a,[clock]
    and a
    jr z,.black
    ld a,$e4
    ldh [BGP],a
.black
    ldh a,[bankLo]
    ld [$2000],a
    ldh a,[bankHi]
    ld [$3000],a
    ldh a,[page]
    add 7
    ld h,a
    ld l,$b0
    ldh a,[half]
    and a
    jr z,.sound
    ld l,$cc
.sound
    ld a,[hli]
    and a
    jr z,.start
    ld c,a
    ld a,[hli]
    ldh [c],a
    jr .sound
.start
    ldh a,[py]
    cpl
    add 157
    ld e,a
    ldh a,[scroll]
    add HIGH(Waves)
    ld d,a
    ld a,[de]
    ldh [SCX],a
    ldh a,[page]
    ld h,a
    ld l,0
    ldh a,[half]
    and a
    jr z,.first
    ld bc,984
    add hl,bc
.first
    ld sp,hl
    ldh a,[display]
    and $10
    ld h,$90
    jr nz,.tiles
    ld h,$80
.tiles
    ld l,0
    ldh a,[half]
    and a
    jr z,.aligned
    inc h
    inc h
    inc h
.aligned
    ld a,32
    ldh [rows],a
.wait2
    ldh a,[STAT]
    and 3
    cp 2
    jr nz,.wait2
    ; SP streams the next picture straight from ROM. No interrupts or calls.
MACRO line
.busy\@
    ldh a,[STAT]
    rra
    jr nc,.busy\@
.free\@
    ldh a,[STAT]
    rra
    jr c,.free\@
    REPT 4
        pop bc
        ld a,c
        ld [hli],a
        ld a,b
        ld [hli],a
    ENDR
    inc e
    ld a,[de]
    ldh [SCX],a
ENDM
.tileRow
    REPT 3
        line
    ENDR
    ldh a,[rows]
    dec a
    ldh [rows],a
    jp nz,.tileRow
    ldh a,[display]
    and 8
    ld h,$9c
    jr z,.map
    ld h,$98
.map
    ld l,0
    ldh a,[half]
    and a
    jr z,.mapReady
    inc h
    ld l,32
.mapReady
    ld a,9
    ldh [rows],a
.mapRow
    REPT 3
        line
    ENDR
    ld bc,8
    add hl,bc
    ldh a,[rows]
    dec a
    ldh [rows],a
    jp nz,.mapRow
    ld sp,$dfff
    ldh a,[half]
    xor 1
    ldh [half],a
    jp nz,.loop
    call Game
    ldh a,[display]
    xor $18
    ldh [display],a
    ldh a,[held]
    bit 2,a
    jr z,.forward
    ; A reverse step may cross either the ninth bank bit or the loop boundary.
    ldh a,[page]
    sub 8
    cp $38
    jr nz,.page
    ldh a,[bankLo]
    sub 1
    ldh [bankLo],a
    jr nc,.limit
    xor a
    ldh [bankHi],a
    jr .prev
.limit
    ld b,a
    ldh a,[bankHi]
    or b
    jr nz,.prev
    ld a,1
    ldh [bankHi],a
    ld a,80
    ldh [bankLo],a
.prev
    ld a,$78
    jr .page
.forward
    ldh a,[page]
    add 8
    cp $80
    jr nz,.page
    ldh a,[bankLo]
    inc a
    ldh [bankLo],a
    jr nz,.check
    ld a,1
    ldh [bankHi],a
.check
    ldh a,[bankHi]
    and a
    jr z,.reset
    ldh a,[bankLo]
    cp 81
    jr nz,.reset
    xor a
    ldh [bankHi],a
    ldh [score],a
    inc a
    ldh [bankLo],a
.reset
    ld a,$40
.page
    ldh [page],a
    jp .loop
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

Game:
    ldh a,[clock]
    add 3
    ldh [clock],a
    ld a,$20
    call ReadKeys
    ldh [keys],a
    ld a,$10
    call ReadKeys
    ld b,a
    ldh a,[held]
    cpl
    and b
    bit 3,a
    jr z,.state
    ldh a,[cinema]
    xor 1
    ldh [cinema],a
.state
    ld a,b
    ldh [held],a
    ld a,$30
    ldh [P1],a
    ldh a,[page]
    add 7
    ld h,a
    ld l,$e8
    ld a,[hli]
    ldh [goalX],a
    ld a,[hli]
    ldh [goalY],a
    ld a,[hli]
    ldh [drift],a
    ld a,[hli]
    ldh [wing],a
    ld a,[hli]
    ldh [active],a
    cp 1
    jr nz,.same
    xor a
    ldh [caught],a
.same
    ld a,[hli]
    ldh [scroll],a
    ldh a,[keys]
    ld b,a
    ldh a,[held]
    and 3
    or b
    jr z,.auto
    ldh [manual],a
.auto
    ldh a,[manual]
    and a
    jr nz,.steer
    ld a,[hli]
    ldh [px],a
    ld a,[hli]
    ldh [py],a
.steer
    ldh a,[keys]
    ld b,a
    ldh a,[held]
    ld c,2
    bit 0,a
    jr z,.move
    ld c,4
    ldh a,[clock]
    rrca
    and 7
    add 6
    ldh [scroll],a
.move
    ldh a,[px]
    bit 0,b
    jr z,.up
    add c
.up
    bit 1,b
    jr z,.bound
    sub c
.bound
    cp 19
    jr nc,.bottom
    ld a,19
.bottom
    cp 80
    jr c,.save
    ld a,79
.save
    ldh [px],a
    ldh a,[py]
    bit 2,b
    jr z,.left
    sub c
.left
    bit 3,b
    jr z,.clamp
    add c
.clamp
    cp 26
    jr nc,.right
    ld a,26
.right
    cp 150
    jr c,.copy
    ld a,149
.copy
    ldh [py],a
    ld c,a
    ldh a,[held]
    bit 1,a
    ld a,c
    jr nz,.link
    ldh a,[drift]
    add c
.link
    ldh [echo],a
    ldh a,[burst]
    and a
    jr z,.hit
    dec a
    ldh [burst],a
    srl a
    inc a
    ldh [scroll],a
.hit
    ldh a,[cinema]
    and a
    jp nz,Hide
    ldh a,[active]
    and a
    jp z,Hide
    ldh a,[held]
    bit 2,a
    jr nz,.draw
    ldh a,[caught]
    and a
    jr nz,.draw
    ldh a,[goalX]
    ld b,a
    cp 88
    jr nc,.below
    ldh a,[py]
    ld c,a
    ldh a,[px]
    jr .test
.below
    ldh a,[echo]
    ld c,a
    ldh a,[px]
    cpl
    add 176
.test
    sub b
    add 13
    cp 27
    jr nc,.draw
    ldh a,[goalY]
    sub c
    add 13
    cp 27
    jr nc,.draw
    ld a,1
    ldh [caught],a
    ld a,12
    ldh [burst],a
    ldh a,[score]
    cp $99
    jr z,.draw
    add 1
    daa
    ldh [score],a
    ld a,$70
    ldh [$ff16],a
    ld a,$a2
    ldh [$ff17],a
    ld a,$c0
    ldh [$ff18],a
    ld a,$87
    ldh [$ff19],a
.draw
    ld hl,shadow
    ldh a,[py]
    ld b,a
    ldh a,[px]
    ld c,a
    ldh a,[wing]
    ld d,a
    ld e,0
    call Quad
    ldh a,[echo]
    ld b,a
    ldh a,[px]
    cpl
    add 176
    ld c,a
    ldh a,[wing]
    ld d,a
    ld e,$30
    call Quad
    ldh a,[goalY]
    ld b,a
    ldh a,[goalX]
    ld c,a
    ld d,108
    ld e,0
    ldh a,[caught]
    and a
    jr z,.ring
    ld d,112
    ldh a,[burst]
    and a
    jr nz,.ring
    ld b,8
.ring
    call Quad
    ldh a,[score]
    swap a
    call Digit
    ldh a,[score]
    ld b,27
    call Units
    ; Four points of the glider's path feed the two glints.
    ldh a,[history]
    add 2
    and 15
    ldh [history],a
    add LOW(trail)
    ld c,a
    ldh a,[py]
    ldh [c],a
    inc c
    ldh a,[px]
    ldh [c],a
    dec c
    ld a,c
    sub LOW(trail)
    add 10
    and 15
    add LOW(trail)
    ld c,a
    ld b,126
    call Glint
    ld a,c
    sub LOW(trail)+7
    and 15
    add LOW(trail)
    ld c,a
    inc b
Glint:
    ldh a,[c]
    and a
    jr z,.empty
    sub 4
.empty
    ld [hli],a
    inc c
    ldh a,[c]
    add 6
    ld [hli],a
    ld a,b
    ld [hli],a
    xor a
    ld [hli],a
    ret
Hide:
    ld hl,shadow
    xor a
    ld b,64
.hide
    ld [hli],a
    dec b
    jr nz,.hide
    ret
Digit:
    ld b,35
Units:
    and $f
    add 116
    ld c,a
    ld a,b
    ld [hli],a
    ld a,154
    ld [hli],a
    ld a,c
    ld [hli],a
    xor a
    ld [hli],a
    ret
ReadKeys:
    ldh [P1],a
    REPT 4
        ldh a,[P1]
    ENDR
    cpl
    and 15
    ret
Quad:
    FOR i, 4
        ld a,b
        IF i < 2
            sub 8
        ENDC
        ld [hli],a
        ld a,c
        bit 5,e
        IF i % 2 == 0
            jr nz,.place{d:i}
        ELSE
            jr z,.place{d:i}
        ENDC
        sub 8
.place{d:i}
        ld [hli],a
        ld a,d
        ld [hli],a
        inc d
        ld a,e
        ld [hli],a
    ENDR
    ret
Wave:
    db $89,$bd,$ef,$ee,$cb,$a9,$88,$77,$77,$75,$31,$00,$11,$23,$56,$78
Common: INCBIN "build/common.bin"
Sprites: INCBIN "build/sprites.bin"
SECTION "Refraction", ROM0, ALIGN[8]
Waves: INCBIN "build/waves.bin"

