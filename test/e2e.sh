#!/usr/bin/env bash
# 无头浏览器端到端测试:起临时静态服务器,在真实 Chromium 里用指针事件玩一遍,
# 输出逐条断言。需要本机有 chromium / chromium-browser / chrome 之一。
set -euo pipefail
cd "$(dirname "$0")/.."

PORT="${PORT:-18081}"
# 端口被别的进程占着就顺延:否则临时服务器起不来,chromium 会连到别的服务上,
# 失败信息是一堆看不懂的空输出。
while (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; do
  PORT=$((PORT + 1))
done
CHROME="${CHROME:-$(command -v chromium-browser || command -v chromium || command -v google-chrome || command -v google-chrome-stable || true)}"

if [ -z "$CHROME" ]; then
  echo "找不到 Chromium/Chrome,可用 CHROME=/path/to/chrome 指定" >&2
  exit 1
fi

python3 -m http.server "$PORT" >/dev/null 2>&1 &
SERVER_PID=$!
OUT="$(mktemp)"
trap 'kill "$SERVER_PID" 2>/dev/null || true; rm -f "$OUT"' EXIT
sleep 0.5

"$CHROME" --headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage \
  --window-size=390,844 --dump-dom "http://127.0.0.1:$PORT/test/e2e.html" 2>/dev/null \
  | sed -n '/<pre id="result">/,/<\/pre>/p' | sed 's/&gt;/>/g; s/&lt;/</g; s/&amp;/\&/g' > "$OUT"

cat "$OUT"

grep -q 'ALL PASS' "$OUT"
