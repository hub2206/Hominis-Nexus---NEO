#!/usr/bin/env bash
# Run this inside the owner's Codespace. Never change visibility on unrelated ports.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ${CODESPACES:-} != true || -z ${CODESPACE_NAME:-} ]]; then
  echo "Chạy lệnh này trong GitHub Codespaces. Trên máy riêng, dùng npm start."
  exit 1
fi
if ! node -e 'process.exit(Number(process.versions.node.split(".")[0])>=24?0:1)'; then
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [[ ! -s "$NVM_DIR/nvm.sh" ]]; then echo 'Cần Node.js 24. Hãy cài Node.js 24 rồi chạy lại.'; exit 1; fi
  source "$NVM_DIR/nvm.sh"
  nvm install 24
fi
if [[ -z ${EDITOR_CODE:-} ]] && ! grep -q '^EDITOR_CODE=.' .env 2>/dev/null; then
  read -rsp 'Đặt mã H của tác giả (ẩn khi gõ): ' code; echo
  [[ "$code" =~ ^[a-zA-Z0-9_-]+$ ]] || { echo 'Mã cần dùng chữ không dấu, số, _ hoặc -.'; exit 1; }
  umask 077
  printf '\nEDITOR_CODE=%s\n' "$code" >> .env
  unset code
fi
export PORT=3000 HN_SPLIT=1
node --env-file-if-exists=.env server.js &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
sleep 2
kill -0 "$pid"
domain="${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"
if gh codespace ports visibility 3001:private -c "$CODESPACE_NAME" &&
   gh codespace ports visibility 3000:public -c "$CODESPACE_NAME"; then
  echo "Trang đọc: https://$CODESPACE_NAME-3000.$domain/"
else
  echo 'Trong thẻ Ports, xác nhận 3001 là Private và chỉ đổi 3000 sang Public.'
fi
echo "Biên tập riêng: https://$CODESPACE_NAME-3001.$domain/#bien-tap"
wait "$pid"
