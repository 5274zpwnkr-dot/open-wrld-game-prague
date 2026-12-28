#!/bin/sh
# Check every module without writing any files. Stop on the first failure.
set -eu
for f in "$(dirname "$0")"/../src/*.js "$(dirname "$0")"/*.js "$(dirname "$0")"/*.mjs; do
  node --input-type=module --check < "$f" || { echo "BAD $f"; exit 1; }
done
