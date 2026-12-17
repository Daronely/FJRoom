#!/bin/sh
set -eu
cd "$(dirname "$0")"
cargo test --locked
cargo build --locked --release --target x86_64-pc-windows-gnu
mkdir -p target/portable
cp target/x86_64-pc-windows-gnu/release/fjroom.exe target/portable/FJRoom.exe
loader=$(cargo metadata --locked --format-version 1 | python3 -c 'import json,pathlib,sys; print(next(pathlib.Path(p["manifest_path"]).parent/"x64/WebView2Loader.dll" for p in json.load(sys.stdin)["packages"] if p["name"]=="webview2-com-sys"))')
cp "$loader" target/portable/WebView2Loader.dll
cp Notices.txt Readme.txt target/portable/
makensis -V2 setup.nsi
cd target
rm -f FJRoom-Portable-x64.zip
zip -q -j -9 FJRoom-Portable-x64.zip portable/FJRoom.exe portable/WebView2Loader.dll portable/Notices.txt portable/Readme.txt
sha256sum FJRoom-Setup-x64.exe FJRoom-Portable-x64.zip >SHA256SUMS
cat SHA256SUMS
