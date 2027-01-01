#!/bin/bash
# 리눅스에서 윈도우용 묶음을 만든다: pack.sh <결과 폴더>
set -e; H=$(cd "$(dirname "$0")/.." && pwd); O=$1; V=$(node -p "require('$H/app/package.json').version"); S=$(mktemp -d); mkdir -p "$O"
mkdir -p $S/app $S/engine/core; cp $H/app/{main.js,preload.js,trans.js,packs.js,board.js,update.js,icon.ico} $S/app/; mkdir -p $S/app/core; cp $H/app/core/{num,board,book}.js $S/app/core/; cp -r $H/app/ui $S/app/ui
node -e "const p=require('$H/app/package.json');delete p.devDependencies;const d=p.dependencies;delete p.dependencies;const fs=require('fs');fs.writeFileSync('$S/app/package.json',JSON.stringify(p));fs.writeFileSync('$S/engine/package.json',JSON.stringify({name:'gocaption-engine',version:p.version,private:true,dependencies:d}))"
cp $H/app/{engine,llm}.js $S/engine/; cp -r $H/app/lao $S/engine/lao; cp $H/app/core/*.js $S/engine/core/; cd $S/engine; npm i --os=win32 --cpu=x64 --omit=dev --ignore-scripts --no-audit --no-fund >/dev/null; rm -rf node_modules/.package-lock.json node_modules/koffi/{doc,CHANGELOG.md} node_modules/node-llama-cpp/{llama/gitRelease.bundle,templates,bins} node_modules/onnxruntime-node/bin/napi-v6/{darwin,linux,win32/arm64} node_modules/onnxruntime-node/bin/napi-v6/win32/x64/{DirectML,dxcompiler,dxil}.dll
for d in node_modules/@node-llama-cpp/* node_modules/@koromix/* node_modules/@transcribe-cpp/*; do case $d in *win-x64|*win32-x64|*win32-x64-cpu-vulkan) ;; *) rm -rf $d;; esac; done
find node_modules \( -name "*.d.ts" -o -name "*.map" -o -name "*.md" ! -iname "licen*" \) -type f -delete; rm -f node_modules/@node-llama-cpp/win-x64/bins/win-x64/ggml-cpu-sapphirerapids.dll; test -f node_modules/@node-llama-cpp/win-x64/bins/win-x64/llama-addon.node
N=node_modules/@transcribe-cpp/win32-x64-cpu-vulkan; test -f $N/transcribe.dll; cp $H/tool/win/crt/{msvcp140,vcruntime140,vcruntime140_1}.dll $N/; cp $H/tool/win/crt/*.dll node_modules/onnxruntime-node/bin/napi-v6/win32/x64/
cd $H/tool; node pack.mjs $S "$O" $V
