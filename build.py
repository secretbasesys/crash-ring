#!/usr/bin/env python3
"""CRASH RING single-file build."""
import base64, json, os, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else "/workspace/downloads/crash-ring.html"


def b64(path):
    with open(os.path.join(ROOT, path), "rb") as f:
        return base64.b64encode(f.read()).decode()


def data_uri(path):
    ext = path.rsplit(".", 1)[-1]
    mime = {"webp": "image/webp", "woff2": "font/woff2", "png": "image/png"}[ext]
    return "data:" + mime + ";base64," + b64(path)


html = open(os.path.join(ROOT, "src/page.html"), encoding="utf-8").read()
css = open(os.path.join(ROOT, "src/style.css"), encoding="utf-8").read()

font_path = os.path.join(ROOT, "src/CrashSans.woff2")
if os.path.exists(font_path):
    css = css.replace('url("CrashSans.woff2")', 'url("%s")' % data_uri("src/CrashSans.woff2"))

assets = {}
adir = os.path.join(ROOT, "assets")
for f in sorted(os.listdir(adir)):
    if f.endswith((".png", ".webp")):
        assets[f.rsplit(".", 1)[0]] = data_uri("assets/" + f)

# css background refs
for k in ("title",):
    css = css.replace('url("%s.webp")' % k, "url('%s')" % assets.get(k, ""))

html = html.replace('<link rel="stylesheet" href="src/style.css">', "<style>\n" + css + "\n</style>")

js = []
for s in ["src/data.js", "src/art.js", "src/audio.js", "src/game.js", "src/render.js", "src/ui.js", "src/main.js"]:
    js.append("/* ==== " + s + " ==== */\n" + open(os.path.join(ROOT, s), encoding="utf-8").read())
    html = html.replace('<script src="%s"></script>' % s, "")

bundle = ("\n<script>window.CR_ASSETS = " + json.dumps(assets, ensure_ascii=False) +
          ";</script>\n<script>\n" + "\n".join(js) + "\n</script>")
html = html.replace("</body>", bundle + "\n</body>")

os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
open(OUT, "w", encoding="utf-8").write(html)
print("built", OUT, round(os.path.getsize(OUT) / 1024 / 1024, 2), "MB | assets", len(assets))
