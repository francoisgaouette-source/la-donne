#!/usr/bin/env bash
# Met en ligne le bêta de La Donne (beta.ladonne.ai), depuis la branche beta.
# L'enveloppe bêta commune n'est pas copiée dans ce dépôt : on prend celle du dépôt le-fanion (source unique), juste pour l'envoi.
set -euo pipefail
cd "$(dirname "$0")/.."
SOURCE="${ENVELOPPE:-../le-fanion/enveloppe-beta}"
[ -d "$SOURCE" ] || SOURCE="$HOME/code/le-fanion/enveloppe-beta"
[ -f "$SOURCE/serveur.js" ] || { echo "Enveloppe bêta introuvable ($SOURCE)"; exit 1; }
rm -rf enveloppe-beta && mkdir enveloppe-beta
cp "$SOURCE"/*.js "$SOURCE"/*.css enveloppe-beta/
npx wrangler deploy -c wrangler.beta.jsonc
