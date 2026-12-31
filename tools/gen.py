# -*- coding: utf-8 -*-
"""Build content/site.json for the Aj. NesT profile site from the plain-text sources.

Run:  python3 tools/gen.py
Then: python3 tools/build.py   (writes index.html with the data embedded)
"""
import json, re, os
from collections import Counter, OrderedDict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, "content")

# (needle, display name, organisation type) — matched case-insensitively, first hit wins,
# so put the more specific needle before the one it contains.
CLIENTS = [
 ("ISUZU Motors Asia","ISUZU Motors Asia (Thailand)","ltd","mfg"),
 ("United Information Highway","United Information Highway (UIH)","ltd","tech"),
 ("บสย","บรรษัทประกันสินเชื่ออุตสาหกรรมขนาดย่อม (บสย.)","soe","fin"),
 ("บรรษัทประกันสินเชื่อ","บรรษัทประกันสินเชื่ออุตสาหกรรมขนาดย่อม (บสย.)","soe","fin"),
 ("Nanyang Textile","Nanyang Textile","ltd","mfg"),
 ("Motul","Motul (Thailand)","ltd","mfg"),
 ("Innovex","Innovex Holdings","ltd","tech"),
 ("EPE Packaging","EPE Packaging (Thailand)","ltd","mfg"),
 ("การไฟฟ้านครหลวง","การไฟฟ้านครหลวง (MEA)","soe","util"),
 ("บุญถาวร","บุญถาวร รีเทล คอร์ปอเรชั่น (มหาชน)","plc","agri"),
 ("SCG Chemical","SCG Chemicals (มหาชน)","plc","mfg"),
 ("ธนาคารแห่งประเทศไทย","ธนาคารแห่งประเทศไทย","gov","fin"),
 ("Bank of Thailand","ธนาคารแห่งประเทศไทย","gov","fin"),
 ("องค์การเภสัชกรรม","องค์การเภสัชกรรม (GPO)","soe","health"),
 ("การประปาส่วนภูมิภาค","การประปาส่วนภูมิภาค (PWA)","soe","util"),
 ("การประปานครหลวง","การประปานครหลวง (MWA)","soe","util"),
 ("Cisco","Cisco Systems (Thailand)","ltd","tech"),
 ("AIG","AIG ประกันภัย (ประเทศไทย) (มหาชน)","plc","fin"),
 ("Tri Petch","Tri Petch Isuzu Sales","ltd","mfg"),
 ("Isuzu Motors","Isuzu Motors (Thailand)","ltd","mfg"),
 ("True Corporation","เครือเจริญโภคภัณฑ์ · True · CPF · CPALL","plc","agri"),
 ("Computer Union","Computer Union","ltd","tech"),
 ("Cargill","Cargill","ltd","agri"),
 ("HIKVision","HIKVision","ltd","tech"),
 ("เจียไต๋","เจียไต๋","ltd","agri"),
 ("Loxley","Loxley (มหาชน)","plc","tech"),
 ("MFEC","MFEC (มหาชน)","plc","tech"),
 ("TCEB","TCEB สำนักงานส่งเสริมการจัดประชุมและนิทรรศการ","gov","gov"),
 ("ตลาดหลักทรัพย์","ตลาดหลักทรัพย์แห่งประเทศไทย (SET)","gov","fin"),
 ("TK Park","TK Park · OKMD","gov","gov"),
 ("NIDA","สถาบันบัณฑิตพัฒนบริหารศาสตร์ (NIDA)","edu","edu"),
 ("จุฬาลงกรณ์","จุฬาลงกรณ์มหาวิทยาลัย","edu","edu"),
 ("CEO Chula","จุฬาลงกรณ์มหาวิทยาลัย","edu","edu"),
 ("โรงเรียนธรรมศาสตร์คลองหลวง","โรงเรียนธรรมศาสตร์คลองหลวงวิทยาคม","edu","edu"),
 ("ธรรมศาสตร์","มหาวิทยาลัยธรรมศาสตร์","edu","edu"),
 ("เกษตรศาสตร์","มหาวิทยาลัยเกษตรศาสตร์","edu","edu"),
 ("สวนสุนันทา","มหาวิทยาลัยราชภัฏสวนสุนันทา","edu","edu"),
 ("วไลยอลงกรณ์","มหาวิทยาลัยราชภัฏวไลยอลงกรณ์","edu","edu"),
 ("VRU","มหาวิทยาลัยราชภัฏวไลยอลงกรณ์","edu","edu"),
 ("พระจอมเกล้าพระนครเหนือ","มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ","edu","edu"),
 ("ราชมงคลกรุงเทพ","มหาวิทยาลัยเทคโนโลยีราชมงคลกรุงเทพ","edu","edu"),
 ("ราชมงคลอีสาน","มหาวิทยาลัยเทคโนโลยีราชมงคลอีสาน","edu","edu"),
 ("STEM CMU","อุทยานวิทยาศาสตร์ฯ มหาวิทยาลัยเชียงใหม่","edu","edu"),
 ("Bangkok University International","Bangkok University International","edu","edu"),
 ("มหาวิทยาลัยกรุงเทพ","มหาวิทยาลัยกรุงเทพ","edu","edu"),
 ("กระทรวงการคลัง","กระทรวงการคลัง","gov","gov"),
 ("กระทรวงดิจิทัล","กระทรวงดิจิทัลเพื่อเศรษฐกิจและสังคม","gov","gov"),
 ("กระทรวงการอุดมศึกษา","กระทรวงการอุดมศึกษา วิทยาศาสตร์ วิจัยและนวัตกรรม","gov","gov"),
 ("กองทัพบก","สำนักงานวิจัยและพัฒนาการทางทหารกองทัพบก","gov","gov"),
 ("โรงพยาบาลกลาง","สำนักการแพทย์ กรุงเทพมหานคร","gov","health"),
 ("สำนักการแพทย์","สำนักการแพทย์ กรุงเทพมหานคร","gov","health"),
 ("พิพิธภัณฑ์วิทยาศาสตร์","องค์การพิพิธภัณฑ์วิทยาศาสตร์แห่งชาติ (อพวช.)","gov","gov"),
 ("Baania","Baania","ltd","tech"),
 ("ซัมมิท คอมพิวเตอร์","ซัมมิท คอมพิวเตอร์","ltd","tech"),
 ("สมาคมธุรกิจท่องเที่ยว","สมาคมธุรกิจท่องเที่ยวภายในประเทศ (สทน.)","assoc","assoc"),
 ("HOWE","IMFAM by HOWE","ltd","mfg"),
 ("RISE","RISE Corporate Innovation Powerhouse","ltd","tech"),
 ("SCG","SCG (มหาชน)","plc","mfg"),
]


CATS = [
 ("ai",["AI","ChatGPT","Copilot","Gemini","Generative","Prompt","ปัญญาประดิษฐ์",
        "Artificial Intelligence","Machine Learning","Agents","เอไอ"]),
 ("excel",["Excel"]),
 ("code",["Python Programming","Python Data","Google Apps"]),
 ("data",["Tableau","Power BI","Data Visualization","Data Analytics","DataViz",
          "Data-Driven","ESG","Business Intelligence","Data Science","Visualization"]),
 ("design",["Design Thinking","UX/UI","Miro","Figma","Business Model Canvas",
            "Notion","ClickUp","Knowledge Management","STARTUP","Agile","Scrum"]),
]

def classify(text):
    low = text.lower()
    for key, kws in CATS:
        if any(k.lower() in low for k in kws):
            return key
    return "other"

def find_client(text):
    """The client of a programme, or blanks where the source does not name one.
    Courses run for undisclosed or mixed audiences keep their entry in the
    record; they simply add no organisation to the client list."""
    low = text.lower()
    for needle, disp, typ, sec in CLIENTS:
        if needle.lower() in low:
            return disp, typ, sec
    return "", "", ""

def read(name):
    with open(os.path.join(CONTENT, name), encoding="utf-8") as f:
        return [l.rstrip("\n") for l in f if l.strip()]

# ---- training: "[n]|TITLE|DESC" ----
training = []
for line in read("training.txt"):
    m = re.match(r"^\[(\d+)\]\|(.*?)\|(.*)$", line.strip())
    if not m:
        raise SystemExit("training.txt line is not [n]|TITLE|DESC:\n  " + line[:120])
    n, title, desc = int(m.group(1)), m.group(2).strip(), m.group(3).strip()
    org, typ, sec = find_client(line)
    training.append({"n":n, "t":title, "d":desc, "org":org, "type":typ,
                     "sector":sec, "cat":classify(title)})
training.sort(key=lambda x: -x["n"])

pubs = []
for line in read("publications.txt"):
    n, yr, title, venue, authors, kind, award = line.split("|")
    pubs.append({"y":int(yr), "t":title, "v":venue, "a":authors, "k":kind, "aw":int(award)})

teaching = [l.strip() for l in read("teaching.txt")]
# certificates.txt: NAME|ISSUER[|YEAR[|CREDENTIAL URL]]
certs = []
for line in read("certificates.txt"):
    f = [x.strip() for x in line.split("|")] + ["", ""]
    certs.append({"t": f[0], "o": f[1], "y": f[2], "url": f[3]})
projects = []
for line in read("student-projects.txt"):
    p = line.split("|")
    projects.append({"y":int(p[0]), "t":p[1], "e":p[2], "aw":p[3] if len(p) > 3 else ""})

# organisations, grouped by type, alphabetical inside each group — no repeat counts
seen = OrderedDict()
for t in training:
    if t["org"]:
        seen.setdefault((t["org"], t["type"], t["sector"]), True)
orgs = sorted(({"n":n, "type":ty, "sector":sec} for (n, ty, sec) in seen),
              key=lambda o: (o["sector"], o["n"]))

site = json.load(open(os.path.join(CONTENT, "site.base.json"), encoding="utf-8"))
site.update(training=training, pubs=pubs, teaching=teaching, certs=certs,
            projects=projects, orgs=orgs)

# keep the headline numbers honest: they are derived, never typed by hand
counts = {"programs":len(training), "orgs":len(orgs), "teaching":len(teaching),
          "pubs":len(pubs), "books":len(site.get("books", [])),
          "courses":len(site.get("courses", [])), "projects":len(projects),
          "certs":len(certs)}
# one per topic, so a sentence like "{cat_ai} of {programs}" stays true
for cid, n in Counter(t["cat"] for t in training).items():
    counts["cat_" + cid] = n
for s in site["stats"]:
    key = s.get("from")
    if key in counts:
        s["v"] = counts[key]

def fill(node):
    if isinstance(node, dict):
        return {k: fill(v) for k, v in node.items()}
    if isinstance(node, list):
        return [fill(v) for v in node]
    if isinstance(node, str):
        for k, v in counts.items():
            node = node.replace("{" + k + "}", str(v))
        return node
    return node
for key in ("copy", "meta", "domains"):
    site[key] = fill(site[key])

with open(os.path.join(CONTENT, "site.json"), "w", encoding="utf-8") as f:
    json.dump(site, f, ensure_ascii=False, separators=(",", ":"))

print("counts:", counts)
print("org types:", dict(Counter(o["type"] for o in orgs)))
print("sectors:  ", dict(Counter(o["sector"] for o in orgs)))
print("programs by type:", dict(Counter(t["type"] for t in training)))
print("programs by cat:", dict(Counter(t["cat"] for t in training)))
