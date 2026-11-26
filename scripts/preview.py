"""预览构建后的网站。刷新页面时重新读取 Markdown。"""

import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
BUILD_LOCK = Lock()


class Preview(SimpleHTTPRequestHandler):
    def send_head(self):
        with BUILD_LOCK:
            if urlsplit(self.path).path in {"/", "/index.html"}:
                result = subprocess.run(["node", "scripts/build.mjs"], cwd=ROOT)
                if result.returncode:
                    self.send_error(500, "Build failed. See the terminal for the filename and error.")
                    return None
            return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    handler = partial(Preview, directory=str(ROOT / "dist"))
    with ThreadingHTTPServer(("127.0.0.1", 4173), handler) as server:
        print("本地预览 http://127.0.0.1:4173/ ，按 Ctrl+C 结束。", flush=True)
        server.serve_forever()
