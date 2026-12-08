#!/usr/bin/env python3
"""Minimal local HTTP server for the hush-hush web app."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser


class HushRequestHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript",
        ".mjs": "application/javascript",
        ".wasm": "application/wasm",
        ".task": "application/octet-stream",
        ".ttf": "font/ttf",
        ".wav": "audio/wav",
    }

    def copyfile(self, source, outputfile) -> None:
        try:
            super().copyfile(source, outputfile)
        except BrokenPipeError:
            pass


def main() -> None:
    root = Path(__file__).resolve().parent
    handler = partial(HushRequestHandler, directory=str(root))
    host = "127.0.0.1"
    port = 8000

    with ThreadingHTTPServer((host, port), handler) as server:
        url = f"http://{host}:{port}/"
        print(f"Serving hush-hush at {url} (Ctrl+C to stop)")
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nStopped.")


if __name__ == "__main__":
    main()
