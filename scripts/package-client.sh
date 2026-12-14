#!/bin/sh
# Produce static release assets locally. The PHP host runs no build tools.
set -eu
cd "$(dirname "$0")/../public/assets"
esbuild v5/app.js --bundle --format=esm --target=es2022 --charset=utf8 --minify \
   --external:'./qrcode.js*' --outfile=v5/start.min.js
cat style.css glass.css social.css veil.css | sed 's/14px Manrope/14px Jakarta/g' | \
   esbuild --loader=css --target=chrome108,safari16,firefox115 --charset=utf8 --minify > room5.min.css
