#!/bin/sh
# Produce static release assets locally. The PHP host runs no build tools.
set -eu
cd "$(dirname "$0")/../public/assets"
esbuild v8/collab.js --bundle --format=esm --target=es2022 --minify --outfile=v8/collab.min.js
esbuild v8/app.js --bundle --format=esm --target=es2022 --charset=utf8 --minify \
   --external:'./collab.min.js*' --external:'./qrcode.js*' --outfile=v8/start.min.js
cat style.css glass.css social.css veil.css studio.css v8/refine.css v8/work.css | sed 's/14px Manrope/14px Jakarta/g' | \
   esbuild --loader=css --target=chrome108,safari16,firefox115 --charset=utf8 --minify > room8.min.css
cp ../../node_modules/@micropython/micropython-webassembly-pyscript/micropython.wasm v8/
esbuild v8/worker.js --bundle --format=esm --target=es2022 --define:process=undefined --external:node:* --external:path --external:fs --external:url --minify --outfile=v8/python.min.js
esbuild v8/php-worker.js --bundle --format=esm --target=es2022 --minify --outfile=v8/php.min.js
gzip -cn9 ../../node_modules/php-wasm/6733ae879e026f8b36961884052b87de4def4e15.wasm | split -b 1400k -d - v8/php.part
