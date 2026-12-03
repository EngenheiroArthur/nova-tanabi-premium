#!/bin/sh
# Gera o .zip da extensão para instalar ou enviar às lojas.
cd "$(dirname "$0")"
V=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' manifest.json)
rm -f nova-tanabi-extensao-*.zip
zip -q -r "nova-tanabi-extensao-$V.zip" manifest.json jogos.js ponte.js caixa.js popup.html popup.js icone-*.png
echo "nova-tanabi-extensao-$V.zip"
