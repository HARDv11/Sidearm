#!/bin/bash
# 1.0: mixes the sound of the secret (ui/sounds/strike-*.wav) from CC0 recordings. The moments are those of sidearmStrikeTimes in
# ui/strike.js; tests/strike.test.js checks that the blast is where the picture has it. Needs ffmpeg.
#   tools/strike-sound.sh <folder with the recordings, named by their Freesound number>
# All CC0 1.0, freesound.org/s/<number>/: 187767 and 189446 qubodup (a cannon, a plane; from US government footage), 587886 and
# 489427 SamsterBirdies, 640204 7of9Designs, 263620 zaneclampett, 550342 Nox_Sound, 179341 lolamadeus, 462162 Briarheart02
set -e
IN=$1; OUT="$(cd "$(dirname "$0")/.." && pwd)/ui/sounds"
F="aresample=48000,aformat=channel_layouts=mono"
# Every mix ends a little muted (treble, lowpass): soft rather than sharp.
# at <ms> <gain>: puts a piece in its place
at() { echo "volume=$2,adelay=$1"; }
mix() { # name, seconds, inputs…; reads the graph from stdin
  local name=$1 len=$2; shift 2; local args=(); for i in "$@"; do args+=(-i "$IN/$i.mp3"); done
  ffmpeg -nostdin -y -loglevel error "${args[@]}" -filter_complex "anullsrc=r=48000:cl=mono:d=$len[z];$(cat <&3);[m]treble=g=-7:f=2600,lowpass=7000,apad,atrim=0:$len,afade=t=out:st=$(python3 -c "print($len-.35)"):d=0.35,alimiter=level=0:limit=0.89:attack=2:release=60,aresample=32000[o]" -map "[o]" -map_metadata -1 -fflags +bitexact -flags:a +bitexact -c:a pcm_s16le "$OUT/$name.wav"
}
# full: the beacon lands 0.55, the plane is over the page about 2.1, the bomb sticks 2.62, the blast 3.4, the page gathers 5.7-7.1
mix strike-full 7.3 489427 189446 640204 263620 187767 587886 550342 179341 462162 3<<G
[0]$F,atrim=0.0:0.7,asetpts=N/SR/TB,highpass=250,asetrate=62000,aresample=48000,$(at 520 0.12)[beacon];
[1]$F,atrim=2.2:6.4,asetpts=N/SR/TB,afade=t=in:d=1.0:curve=qsin,afade=t=out:st=1.15:d=0.95:curve=qsin,highpass=90,$(at 1100 0.2)[plane];
[2]$F,atrim=0.165:0.75,asetpts=N/SR/TB,$(at 2610 0.3)[thud];
[3]$F,atrim=1.58:2.7,asetpts=N/SR/TB,highpass=180,afade=t=out:st=0.4:d=0.6,$(at 2615 0.34)[steel];
[4]$F,atrim=6.35:11.4,asetpts=N/SR/TB,asetrate=44200,aresample=48000,bass=g=4:f=70,$(at 3385 0.95)[blast];
[5]$F,atrim=0:3.8,asetpts=N/SR/TB,lowpass=2600,afade=t=out:st=0.7:d=2.8:curve=exp,$(at 3400 0.5)[body];
[6]$F,atrim=25.0:27.2,asetpts=N/SR/TB,highpass=120,afade=t=in:d=0.3,$(at 3950 0.55)[stones];
[7]$F,atrim=4.6:8.0,asetpts=N/SR/TB,highpass=300,afade=t=in:d=0.4,afade=t=out:st=1.8:d=1,$(at 4200 0.62)[gravel];
[8]$F,atrim=0.85:2.75,asetpts=N/SR/TB,areverse,atempo=1.3,highpass=350,lowpass=6500,afade=t=in:d=0.8,$(at 5700 0.16)[gather];
[z][beacon][plane][thud][steel][blast][body][stones][gravel][gather]amix=inputs=10:normalize=0[m]
G
# calm: lands 0.3, sinks in by 2.1, a far, dull blast 2.5
mix strike-calm 4.6 489427 640204 187767 587886 179341 3<<G
[0]$F,atrim=0.0:0.7,asetpts=N/SR/TB,highpass=250,asetrate=62000,aresample=48000,$(at 270 0.1)[beacon];
[1]$F,atrim=0.165:0.75,asetpts=N/SR/TB,lowpass=900,$(at 2095 0.2)[thud];
[2]$F,atrim=6.35:8.6,asetpts=N/SR/TB,lowpass=420,afade=t=in:d=0.05,$(at 2485 0.8)[blast];
[3]$F,atrim=0:3,asetpts=N/SR/TB,lowpass=300,afade=t=in:d=0.08,$(at 2500 0.45)[body];
[4]$F,atrim=4.6:7.0,asetpts=N/SR/TB,highpass=300,afade=t=in:d=0.4,afade=t=out:st=1.2:d=0.8,$(at 2700 0.35)[gravel];
[z][beacon][thud][blast][body][gravel]amix=inputs=6:normalize=0,volume=0.62[m]
G
# off: one far blast with the still picture
mix strike-off 1.9 187767 587886 3<<G
[0]$F,atrim=6.35:8.6,asetpts=N/SR/TB,lowpass=420,$(at 10 0.8)[a];
[1]$F,atrim=0:2,asetpts=N/SR/TB,lowpass=300,$(at 20 0.45)[b];
[z][a][b]amix=inputs=3:normalize=0,volume=0.6[m]
G
