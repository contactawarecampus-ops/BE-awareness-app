#!/usr/bin/env sh
set -eu
npm run lint:check
npm run build
npm test -- --runInBand
