#!/usr/bin/env bash
# Gera tudo do convite em realidade aumentada, nesta ordem:
#   1. assets/qr-ar.png     QR code que leva ao /ar do site (python3 + biblioteca qrcode)
#   2. assets/cartao-ar.png cartão impresso 10 × 15 cm (ferramentas/cartao-ar.html)
#   3. assets/alvo.mind     cartão compilado para o MindAR reconhecer pela câmera
# Rode de novo sempre que mudar nomes, data ou o endereço do site no config.js.
set -euo pipefail
cd "$(dirname "$0")/.."

SITE="${SITE:-https://charevelacaoantonellaoubenjamin.netlify.app/ar}"

python3 - "$SITE" <<'EOF'
import sys
import qrcode
from qrcode.constants import ERROR_CORRECT_Q
q = qrcode.QRCode(error_correction=ERROR_CORRECT_Q, box_size=14, border=1)
q.add_data(sys.argv[1])
q.make(fit=True)
q.make_image(fill_color='#5a4a3c', back_color='white').convert('RGB').save('assets/qr-ar.png')
print('✓ assets/qr-ar.png →', sys.argv[1])
EOF

node ferramentas/gerar-cartao-ar.mjs "$@"
