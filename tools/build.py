# -*- coding: utf-8 -*-
"""Embed content/site.json into src/page.html and write index.html.

src/page.html is the page without a document skeleton: that is the form the
Claude artifact wants, because the artifact viewer supplies the skeleton.
index.html is the same page wrapped in one, for GitHub Pages or any static host.

Run:  python3 tools/gen.py && python3 tools/build.py
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = os.path.join(ROOT, "src", "page.html")
MARK = '<script id="site-data" type="application/json">'
HEAD = ('<!doctype html><html lang="th"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">')

page = open(PAGE, encoding="utf-8").read()
site = json.load(open(os.path.join(ROOT, "content", "site.json"), encoding="utf-8"))
data = json.dumps(site, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")

a = page.index(MARK) + len(MARK)
b = page.index("</script>", a)
page = page[:a] + data + page[b:]
open(PAGE, "w", encoding="utf-8").write(page)

split = page.index("\n<canvas")
html = HEAD + page[:split] + "</head><body>" + page[split:] + "</body></html>"
open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8").write(html)

print("page:  %6.1f KB" % (len(page.encode()) / 1024))
print("index: %6.1f KB" % (len(html.encode()) / 1024))
