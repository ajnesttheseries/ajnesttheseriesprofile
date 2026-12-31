# -*- coding: utf-8 -*-
"""Embed content/site.json into src/page.html and write index.html.

src/page.html is the page without a document skeleton: that is the form the
Claude artifact wants, because the artifact viewer supplies the skeleton.
index.html is the same page wrapped in one, for GitHub Pages or any static host.

Run:  python3 tools/gen.py && python3 tools/build.py
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = os.path.join(ROOT, "src", "page.html")
MARK = '<script id="site-data" type="application/json">'
SITE_URL = "https://ajnesttheseries.github.io/ajnesttheseriesprofile/"
TITLE = "Aj. NesT the Series — ทศพล บ้านคลองสี่"
DESC = ("ห้องเรียนออนไลน์และคลังผลงานของ ทศพล บ้านคลองสี่ (Aj. NesT the Series) — "
        "คอร์สเรียนฟรี หนังสือ หลักสูตรอบรมองค์กร และงานวิจัยที่ตีพิมพ์")

# a tiny monogram so the tab and bookmarks are not a blank page icon
FAVICON = ("data:image/svg+xml,"
  "%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E"
  "%3Crect width='64' height='64' fill='%23070A12'/%3E"
  "%3Cpath d='M8 0h56v48l-16 16H0V8z' fill='none' stroke='%23FFB020' stroke-width='3'/%3E"
  "%3Ctext x='32' y='44' font-family='monospace' font-size='34' font-weight='700'"
  " fill='%23FFB020' text-anchor='middle'%3EN%3C/text%3E%3C/svg%3E")

HEAD = (
  '<!doctype html><html lang="th"><head><meta charset="utf-8">'
  '<meta name="viewport" content="width=device-width,initial-scale=1">'
  f'<meta name="description" content="{DESC}">'
  '<meta name="author" content="Todsapon Banklongsi">'
  '<meta name="theme-color" content="#070A12">'
  f'<link rel="canonical" href="{SITE_URL}">'
  f'<link rel="icon" href="{FAVICON}">'
  f'<link rel="apple-touch-icon" href="{SITE_URL}assets/portrait-square.jpg">'
  '<meta property="og:type" content="profile">'
  f'<meta property="og:title" content="{TITLE}">'
  f'<meta property="og:description" content="{DESC}">'
  f'<meta property="og:url" content="{SITE_URL}">'
  f'<meta property="og:image" content="{SITE_URL}assets/portrait-square.jpg">'
  '<meta property="og:image:width" content="720">'
  '<meta property="og:image:height" content="720">'
  '<meta property="og:locale" content="th_TH">'
  '<meta name="twitter:card" content="summary_large_image">'
  f'<meta name="twitter:title" content="{TITLE}">'
  f'<meta name="twitter:description" content="{DESC}">'
  f'<meta name="twitter:image" content="{SITE_URL}assets/portrait-square.jpg">'
)

page = open(PAGE, encoding="utf-8").read()
site = json.load(open(os.path.join(ROOT, "content", "site.json"), encoding="utf-8"))
data = json.dumps(site, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")

a = page.index(MARK) + len(MARK)
b = page.index("</script>", a)
page = page[:a] + data + page[b:]
open(PAGE, "w", encoding="utf-8").write(page)

# the page carries its own <title> for the artifact viewer; the wrapper supplies
# the document title here, so drop the duplicate rather than ship two
body = re.sub(r"^<title>.*?</title>\s*", "", page, count=1)
split = body.index("\n<canvas")
SEARCH = 'A personal site for Todsapon Banklongsi, known online as Aj. NesT the Series, a Thai engineering lecturer and corporate trainer. Visitors browse eight free online courses, seven published books, 135 corporate training programmes filtered by organisation type and topic, 25 publications, 53 certificates and supervised student projects, and can print the whole thing as a CV. Light layout with a moving constellation background, a dark mode and a Thai, English, Chinese and Japanese toggle; a portfolio or academic CV site.'
html = HEAD + f"<title>{TITLE}</title>" + f'<meta name="claude:search" content="{SEARCH}">' + body[:split] + "</head><body>" + body[split:] + "</body></html>"
open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8").write(html)

# the editing console ships beside the page, as its own two files
import shutil
for f in ("admin.html", "admin.js"):
    shutil.copyfile(os.path.join(ROOT, "src", f), os.path.join(ROOT, f))

print("page:  %6.1f KB" % (len(page.encode()) / 1024))
print("index: %6.1f KB" % (len(html.encode()) / 1024))
