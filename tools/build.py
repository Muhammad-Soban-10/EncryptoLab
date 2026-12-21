"""Build the offline edition with a hash-restricted content security policy."""
from pathlib import Path
import base64
import hashlib

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app"


def read(name):
    return (APP / name).read_text(encoding="utf-8").rstrip()


def policy(value):
    digest = hashlib.sha256(value.encode("utf-8")).digest()
    return "'sha256-" + base64.b64encode(digest).decode("ascii") + "'"


def build():
    html = read("index.html").replace('<img src="vault.svg" alt="">', read("vault.svg"))
    css = read("style.css")
    js = read("core.js") + "\n" + read("ui.js")
    if "</script" in js.lower() or "</style" in css.lower():
        raise ValueError("Unexpected end tag in application asset")
    html = html.replace('<link rel="stylesheet" href="style.css">', f"<style>{css}</style>")
    for name in ("core", "ui"):
        html = html.replace(f'<script defer src="{name}.js"></script>', "")
    html = html.replace("</body>", f"<script>{js}</script></body>")
    html = html.replace("img-src 'self' data:", "img-src data:")
    html = html.replace("script-src 'self'", "script-src " + policy(js))
    html = html.replace("style-src 'self'", "style-src " + policy(css))
    (ROOT / "EncryptoLab.html").write_bytes((html + "\n").encode("utf-8"))


if __name__ == "__main__":
    build()
