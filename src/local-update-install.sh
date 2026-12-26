#!/bin/sh
# Arguments are supplied by the verified main process, never evaluated as shell code.
set -eu
pid=$1
bundle=$2
stage=$3
failure=$4
version=$5
count=0
while kill -0 "$pid" 2>/dev/null; do
  count=$((count+1))
  if [ "$count" -ge 150 ]; then exit 1; fi
  sleep 0.2
done
# The Contents folders trade places, not the bundles: Prism.app keeps its identity on disk, so a Dock icon (which
# follows the folder, not the path) stays on the new Prism instead of the old copy (0.1 Beta).
/bin/mkdir -p "$stage/Previous.app"
if ! /bin/mv "$bundle/Contents" "$stage/Previous.app/Contents"; then exit 1; fi
if ! /bin/mv "$stage/Prism.app/Contents" "$bundle/Contents"; then
  /bin/mv "$stage/Previous.app/Contents" "$bundle/Contents"
  printf '%s\n' "$version" > "$failure"
  /usr/bin/open "$bundle"
  exit 1
fi
/usr/bin/touch "$bundle"
if ! /usr/bin/open -n "$bundle"; then
  /bin/mkdir -p "$stage/Failed.app"
  /bin/mv "$bundle/Contents" "$stage/Failed.app/Contents"
  /bin/mv "$stage/Previous.app/Contents" "$bundle/Contents"
  printf '%s\n' "$version" > "$failure"
  /usr/bin/open "$bundle"
  exit 1
fi
