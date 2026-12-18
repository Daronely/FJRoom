#!/bin/sh
# Produce static release assets locally. The PHP host runs no build tools.
set -eu
cd "$(dirname "$0")/../public/assets"
esbuild v9/markdown.js --supported:template-literal=false --bundle --format=esm --target=es2022 --minify --outfile=v9/markdown.min.js
esbuild v9/collab.js --bundle --format=esm --target=es2022 --minify --outfile=v9/collab.min.js
esbuild v9/app.js --bundle --format=esm --target=es2022 --charset=utf8 --minify \
   --external:'./markdown.min.js*' --external:'./collab.min.js*' --external:'./qrcode.js*' --outfile=v9/start952.min.js
cat style.css glass.css social.css veil.css studio.css v9/refine.css v9/work.css v9/arc.css v9/orbit.css v9/mixer.css v9/liquid.css | sed 's/14px Manrope/14px Jakarta/g' | \
   esbuild --loader=css --target=chrome108,safari16,firefox115 --charset=utf8 --minify > room951.min.css
cp ../../node_modules/@micropython/micropython-webassembly-pyscript/micropython.wasm v9/
cp ../../node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm v9/quickjs.wasm
esbuild v9/js-worker.js --bundle --format=esm --target=es2022 --minify --outfile=v9/js.min.js
esbuild v9/worker.js --bundle --format=esm --target=es2022 --define:process=undefined --external:node:* --external:path --external:fs --external:url --minify --outfile=v9/python.min.js
esbuild v9/php-worker.js --bundle --format=esm --target=es2022 --minify --outfile=v9/php.min.js
gzip -cn9 ../../node_modules/php-wasm/6733ae879e026f8b36961884052b87de4def4e15.wasm | split -b 1400k -d - v9/php.part
