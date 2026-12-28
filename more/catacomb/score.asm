Reset
    sei
    cld
    ldx #0
    txa
Clear
    dex
    txs
    pha
    bne Clear
    ldx #$ff
    txs
    sta $281
    sta $283
    lda #4
    sta $4a
    lda #2
    sta $41
    jmp Over
Over
    sta $42
    lda #2
    sta $41
    nop
    nop
    nop
    nop
    lda #34
    sta $296
    lda #0
    sta $4d
    sta $4e
    sta $4f
    sta $5b
    sta $5c
    sta $6b
    inc $eb
    bne Tick
    inc $ec
    lda $ec
    and #3
    sta $ec
Tick
    lda $282
    and #1
    bne Input
    sta $eb
    sta $ec
    sta $ed
    sta $f3
    sta $f4
    sta $f5
Input
    lda $280
    and #$f0
    cmp #$f0
    bne Direction
    lda #0
    sta $f7
    beq Fire
Direction
    ldx $ed
    bne Turn
    ldx #MID_X
    stx $ee
    ldx #MID_Y
    stx $f6
    ldx #0
    stx $f7
Turn
    cmp $ed
    bne Step
    ldx $f7
    beq Step
    dec $f7
    jmp Fire
Step
    sta $ed
    ldx #DELAY
    stx $f7
    asl
    bcs Left
    ldx $ee
    cpx #MAX_X
    bcs Left
    inc $ee
Left
    asl
    bcs Down
    ldx $ee
    beq Down
    dec $ee
Down
    asl
    bcs Up
    ldx $f6
    cpx #MAX_Y
    bcs Up
    inc $f6
Up
    asl
    bcs Fire
    ldx $f6
    beq Fire
    dec $f6
Fire
    bit $4c
    bmi Released
    lda $f8
    bne Music
    lda #1
    sta $f8
    sta $ec
    lda #0
    sta $ed
    lda #159
    sta $eb
    bne Music
Released
    lda #0
    sta $f8
Music
    jsr Play
    ldx $ed
    bne Manual
    ldy $eb
    IF WIDE
    lda $ec
    clc
    adc #251
    sta $3f
    lda $f700,y
    ELSE
    ldx $ec
    lda #0
    sta $f0
    lda Positions,x
    sta $f1
    lda ($f0),y
    ENDIF
    jmp Selected
Manual
    ldx $f6
    lda PitchRows,x
    clc
    adc $ee
Selected
    IF WIDE
    sta $f2
    lda #0
    ldx #$f0
    ELSE
    tay
    lda Bank,y
    sta $f2
    lda Lo,y
    ldx Hi,y
    ENDIF
    ldy #0
    clc
Pointers
    sta $c0,y
    pha
    txa
    sta $c1,y
    pla
    clc
    adc #64
    bcc Same
    inx
Same
    iny
    iny
    cpy #36
    bne Pointers
    lda $eb
    and #63
    tay
    ora #$80
    sta $e4
    lda #MOTION
    sta $e5
    lda $280
    and #15
    cmp #15
    beq Auto
    sta $f3
    and #8
    bne West
    inc $f4
West
    lda $f3
    and #4
    bne South
    dec $f4
South
    lda $f3
    and #2
    bne North
    inc $f5
North
    lda $f3
    and #1
    bne Lights
    dec $f5
    jmp Lights
Auto
    lda $f3
    bne Lights
    lda $eb
    lsr
    sta $f4
    eor #63
    sta $f5
Lights
    lda $f4
    and #63
    sta $e6
    lda $f5
    and #63
    sta $e8
    lda $ec
    asl
    asl
    asl
    asl
    sta $ef
    lda $eb
    lsr
    lsr
    lsr
    lsr
    ora $ef
    tax
    lda Shade,x
    sta $ea
    lda Key,x
    jsr Ramp
    ora $e6
    sta $e6
    sty $e7
    lda Fill,x
    jsr Ramp
    ora $e8
    sta $e8
    sty $e9
    lda Glow,x
    sta $46
    lda Glow2,x
    sta $47
WaitOver
    lda $284
    bne WaitOver
    sta $42
Sync
    lda #2
    sta $42
    sta $40
    sta $42
    sta $42
    sta $42
    lda #0
    sta $40
    lda #44
    sta $296
    lda $eb
    and #63
    tay
    ldx #0
    lda Center,y
    jsr Position
    inx
    lda #152
    sec
    sbc Center,y
    jsr Position
    sta $42
    sta $6a
    IF WIDE
    lda $f2
    cmp #231
    bcs Uniform
    bit $4d
    bpl Trail
    lda $ed
    bne Uniform
    lda $ec
    cmp #1
    bne Uniform
    lda $eb
    cmp #160
    bcs Uniform
Trail
    lda $80
    cmp #231
    bcs Uniform
    ldx #62
Shift
    lda $80,x
    sta $81,x
    dex
    bpl Shift
    lda $f2
    sta $80
    jmp Mapped
Uniform
    ldx #63
FillRows
    lda $f2
    sta $80,x
    dex
    bpl FillRows
Mapped
    ELSE
    lda $eb
    asl
    and #63
    tay
    lda $ed
    bne Flat
    lda $eb
    and #127
    cmp #120
    bcs Bend
Flat
    ldy #128
Bend
    ldx #63
Warp
    lda Wave,y
    stx $ef
    sec
    sbc $ef
    and #63
    sta $80,x
    iny
    dex
    bpl Warp
    ENDIF
    lda $eb
    lsr
    lsr
    lsr
    lsr
    ldx $ec
    cpx #2
    beq Off
    cpx #3
    bne Halo
    cmp #8
    bcc Off
Halo
    tax
    lda Pattern,x
    bit $4d
    bmi Strands
Off
    lda #0
Strands
    sta $5b
    sta $5c
    ldx $f2
    IF WIDE
    ldy #0
    ELSE
    ldy $bf
    ENDIF
Wait
    lda $284
    bne Wait
    sta $41
    jmp $ffd4
Ramp
    pha
    ora #$80
    tay
    pla
    and #$80
    rts
Position
    sec
    sta $42
Divide
    sbc #15
    bcs Divide
    eor #7
    asl
    asl
    asl
    asl
    sta $60,x
    sta $50,x
    rts
Play
    lda $ec
    asl
    asl
    asl
    asl
    asl
    and #$60
    sta $ef
    lda $eb
    lsr
    lsr
    lsr
    ora $ef
    tay
    lda Lead,y
    sta $58
    lda #12
    sta $56
    lda $eb
    and #7
    tax
    lda Env,x
    sta $5a
    lda Drums,y
    beq Bass
    cpx #4
    bcs Bass
    cmp #1
    bne Hat
    lda #6
    sta $55
    lda Kick,x
    sta $57
    lda #14
    sta $59
    rts
Hat
    sta $57
    lda #8
    sta $55
    lda Noise,x
    sta $59
    rts
Bass
    lda #6
    sta $55
    lda Roots,y
    sta $57
    lda BassEnv,x
    sta $59
    rts
Env
    .byte 6,6,5,4,3,3,2,1
Kick
    .byte 1,3,5,8
Noise
    .byte 11,8,5,2
BassEnv
    .byte 9,9,9,8,8,8,7,6
Pattern
    .byte $80,$81,$81,$80,0,0,0,0,0,$80,$40,$60,$81,$81,$81,$80

