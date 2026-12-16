#!/usr/bin/env bash
# Met en ligne le bêta de La Donne (beta.ladonne.ai), depuis la branche beta.
# L'enveloppe bêta commune est servie par enveloppe.letabli.ai : rien à copier (enveloppe-serveur.js est dans le dépôt).
set -euo pipefail
cd "$(dirname "$0")/.."
npx wrangler deploy -c wrangler.beta.jsonc
