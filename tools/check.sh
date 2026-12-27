#!/bin/sh
# Syntax check of every module.
for f in "$(dirname "$0")"/../src/*.js; do node --input-type=module --check < "$f" >/tmp/chk 2>&1 || { echo "BAD $f"; head -5 /tmp/chk; }; done
