#!/bin/sh
# Produce static release assets locally. The PHP host runs no build tools.
set -eu
cd "$(dirname "$0")/../public/assets"
esbuild v6/collab.js --bundle --format=esm --target=es2022 --minify --outfile=v6/collab.min.js
esbuild v6/app.js --bundle --format=esm --target=es2022 --charset=utf8 --minify \
   --external:'./collab.min.js*' --external:'./qrcode.js*' --outfile=v6/start.min.js
cat style.css glass.css social.css veil.css studio.css | sed 's/14px Manrope/14px Jakarta/g' | \
   esbuild --loader=css --target=chrome108,safari16,firefox115 --charset=utf8 --minify > room6.min.css
