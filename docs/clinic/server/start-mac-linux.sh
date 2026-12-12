#!/usr/bin/env bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null; then
  echo "Node.js مش متثبت. نزّله من https://nodejs.org"; exit 1
fi
node server.js
