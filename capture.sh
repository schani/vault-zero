#!/bin/sh
set -eu
ffmpeg -v error -y -f rawvideo -pix_fmt rgba -s 160x120 -framerate 60 -i out/NTSC.rgba \
  -f f32le -ar 31440 -ac 1 -i out/NTSC.pcm \
  -vf "scale=960:560:flags=neighbor,setsar=1,format=yuv420p" \
  -af "atrim=start_sample=358,asetpts=PTS-STARTPTS,highpass=f=32,aresample=48000" \
  -c:a aac -b:a 128k -c:v libx264 -preset veryfast -crf 13 -movflags +faststart -shortest VaultZero.mp4
ffmpeg -v error -y -f rawvideo -pix_fmt rgba -s 160x120 -framerate 60 -i out/NTSC.rgba -filter_complex \
  "select='between(n,75,169)+between(n,236,305)+between(n,371,457)+between(n,622,704)+between(n,768,836)+between(n,1090,1160)+between(n,1410,1501)+between(n,2188,2272)+between(n,3870,3967)',setpts=N/60/TB,fps=20,scale=480:280:flags=neighbor,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none" \
  -loop 0 VaultZero.gif
ffmpeg -v error -y -f f32le -ar 31440 -ac 1 -i out/score.pcm \
  -af "atrim=end_sample=1006080,highpass=f=32,aresample=44100" -b:a 160k -metadata title="Red Shift" -metadata album="Vault Zero" RedShift.mp3
ffmpeg -v error -y -f rawvideo -s 160x120 -pix_fmt rgba -i out/NTSC.rgba \
  -vf "select='eq(n,76)+eq(n,382)+eq(n,598)+eq(n,1130)',scale=480:280:flags=neighbor,tile=2x2:padding=5:color=0x29282e" -frames:v 1 Route.png
ffmpeg -v error -y -f rawvideo -s 160x120 -pix_fmt rgba -framerate 60 -i out/NTSC-turn.rgba \
  -f f32le -ar 31440 -ac 1 -i out/NTSC-turn.pcm \
  -vf "scale=960:560:flags=neighbor,setsar=1,format=yuv420p" \
  -af "atrim=start_sample=358,asetpts=PTS-STARTPTS,highpass=f=32,aresample=48000" \
  -c:a aac -b:a 128k -c:v libx264 -preset veryfast -crf 13 -movflags +faststart -shortest Turn.mp4
