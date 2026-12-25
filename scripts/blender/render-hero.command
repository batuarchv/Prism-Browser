#!/bin/sh
# Double-click: renders the Prism hero (glass pyramid + light) into design/renders/hero/.
# PRISM_HERO_ARGS overrides the options (default: quick preview). Falls back to CPU if Metal fails.
cd "$(dirname "$0")/../.."
B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
OUT=design/renders/hero
ARGS=$(cat scripts/blender/hero-args.txt 2>/dev/null || echo "--preview")
mkdir -p "$OUT"; rm -f "$OUT/DONE"
{ "$B" -b --python-exit-code 1 -P scripts/blender/prism-hero.py -- "$OUT" $ARGS || PRISM_CPU=1 "$B" -b --python-exit-code 1 -P scripts/blender/prism-hero.py -- "$OUT" $ARGS; } > "$OUT/render.log" 2>&1
echo "exit $?" >> "$OUT/render.log"
