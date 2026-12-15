#!/bin/sh
# Produce static release assets locally. The PHP host runs no build tools.
set -eu
cd "$(dirname "$0")/../public/assets"
esbuild v7/collab.js --bundle --format=esm --target=es2022 --minify --outfile=v7/collab.min.js
esbuild v7/app.js --bundle --format=esm --target=es2022 --charset=utf8 --minify \
   --external:'./collab.min.js*' --external:'./qrcode.js*' --outfile=v7/start.min.js
cat style.css glass.css social.css veil.css studio.css v7/refine.css | sed 's/14px Manrope/14px Jakarta/g' | \
   esbuild --loader=css --target=chrome108,safari16,firefox115 --charset=utf8 --minify > room7.min.css
cp ../../node_modules/@micropython/micropython-webassembly-pyscript/micropython.wasm v7/
esbuild v7/worker.js --bundle --format=esm --target=es2022 --define:process=undefined --external:node:* --external:path --external:fs --external:url --minify --outfile=v7/python.min.js
