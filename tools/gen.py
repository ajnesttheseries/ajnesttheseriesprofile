# -*- coding: utf-8 -*-
"""Build site.json for the Aj. NesT profile site from the plain-text sources."""
import json, re, os
from collections import Counter, OrderedDict
SRC = os.path.dirname(os.path.abspath(__file__))

# (needle in the raw line, display name, organisation type)
CLIENTS = [
 ("Motul","Motul (Thailand)","ltd"),
 ("Innovex","Innovex Holdings","ltd"),
 ("EPE Packaging","EPE Packaging (Thailand)","ltd"),
 ("การไฟฟ้านครหลวง","การไฟฟ้านครหลวง (MEA)","soe"),
 ("บุญถาวร","บุญถาวร รีเทล คอร์ปอเรชั่น (มหาชน)","plc"),
 ("SCG Chemical","SCG Chemicals (มหาชน)","plc"),
 ("ธนาคารแห่งประเทศไทย","ธนาคารแห่งประเทศไทย","gov"),
 ("Bank of Thailand","ธนาคารแห่งประเทศไทย","gov"),
 ("องค์การเภสัชกรรม","องค์การเภสัชกรรม (GPO)","soe"),
 ("การประปาส่วนภูมิภาค","การประปาส่วนภูมิภาค (PWA)","soe"),
 ("การประปานครหลวง","การประปานครหลวง (MWA)","soe"),
 ("Cisco","Cisco Systems (Thailand)","ltd"),
 ("AIG","AIG ประกันภัย (ประเทศไทย) (มหาชน)","plc"),
 ("Isuzu Motors","Isuzu Motors (Thailand)","ltd"),
 ("Tri Petch Isuzu","Tri Petch Isuzu Sales","ltd"),
 ("True Corporation","True Corporation · CPF · CPALL (มหาชน)","plc"),
 ("Computer Union","Computer Union","ltd"),
 ("Cargill","Cargill","ltd"),
 ("HIKVision","HIKVision","ltd"),
 ("เจียไต๋","เจียไต๋","ltd"),
 ("Loxley","Loxley (มหาชน)","plc"),
 ("MFEC","MFEC (มหาชน)","plc"),
 ("TCEB","TCEB สำนักงานส่งเสริมการจัดประชุมและนิทรรศการ","gov"),
 ("ตลาดหลักทรัพย์","ตลาดหลักทรัพย์แห่งประเทศไทย (SET)","gov"),
 ("TK Park","TK Park · OKMD","gov"),
 ("NIDA","สถาบันบัณฑิตพัฒนบริหารศาสตร์ (NIDA)","edu"),
 ("จุฬาลงกรณ์","จุฬาลงกรณ์มหาวิทยาลัย","edu"),
 ("CEO Chula","จุฬาลงกรณ์มหาวิทยาลัย","edu"),
 ("โรงเรียนธรรมศาสตร์คลองหลวง","โรงเรียนธรรมศาสตร์คลองหลวงวิทยาคม","edu"),
 ("ธรรมศาสตร์","มหาวิทยาลัยธรรมศาสตร์","edu"),
 ("เกษตรศาสตร์","มหาวิทยาลัยเกษตรศาสตร์","edu"),
 ("สวนสุนันทา","มหาวิทยาลัยราชภัฏสวนสุนันทา","edu"),
 ("วไลยอลงกรณ์","มหาวิทยาลัยราชภัฏวไลยอลงกรณ์","edu"),
 ("VRU","มหาวิทยาลัยราชภัฏวไลยอลงกรณ์","edu"),
 ("พระจอมเกล้าพระนครเหนือ","มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ","edu"),
 ("ราชมงคลกรุงเทพ","มหาวิทยาลัยเทคโนโลยีราชมงคลกรุงเทพ","edu"),
 ("ราชมงคลอีสาน","มหาวิทยาลัยเทคโนโลยีราชมงคลอีสาน","edu"),
 ("STEM CMU","อุทยานวิทยาศาสตร์ฯ มหาวิทยาลัยเชียงใหม่","edu"),
 ("Bangkok University International","Bangkok University International","edu"),
 ("มหาวิทยาลัยกรุงเทพ","มหาวิทยาลัยกรุงเทพ","edu"),
 ("กระทรวงการคลัง","กระทรวงการคลัง","gov"),
 ("กระทรวงดิจิทัล","กระทรวงดิจิทัลเพื่อเศรษฐกิจและสังคม","gov"),
 ("กระทรวงการอุดมศึกษา","กระทรวงการอุดมศึกษา วิทยาศาสตร์ วิจัยและนวัตกรรม","gov"),
 ("กองทัพบก","สำนักงานวิจัยและพัฒนาการทางทหารกองทัพบก","gov"),
 ("โรงพยาบาลกลาง","สำนักการแพทย์ กรุงเทพมหานคร","gov"),
 ("สำนักการแพทย์","สำนักการแพทย์ กรุงเทพมหานคร","gov"),
 ("พิพิธภัณฑ์วิทยาศาสตร์","องค์การพิพิธภัณฑ์วิทยาศาสตร์แห่งชาติ (อพวช.)","gov"),
 ("Baania","Baania","ltd"),
 ("ซัมมิท คอมพิวเตอร์","ซัมมิท คอมพิวเตอร์","ltd"),
 ("สมาคมธุรกิจท่องเที่ยว","สมาคมธุรกิจท่องเที่ยวภายในประเทศ (สทน.)","assoc"),
 ("HOWE","IMFAM by HOWE","ltd"),
 ("RISE","RISE Corporate Innovation Powerhouse","ltd"),
 ("SCG","SCG (มหาชน)","plc"),
 ("บริษัทชั้นนำในประเทศไทย","องค์กรชั้นนำในประเทศไทย","assoc"),
 ("องค์กรชั้นนำ","องค์กรชั้นนำต่าง ๆ","assoc"),
]

CATS = [
 ("ai",["AI","ChatGPT","Copilot","Gemini","Generative","Prompt","ปัญญาประดิษฐ์",
        "Artificial Intelligence","Machine Learning","Agents","เอไอ"]),
 ("excel",["Excel"]),
 ("code",["Python Programming","Python Data","Google Apps"]),
 ("data",["Tableau","Power BI","Data Visualization","Data Analytics","DataViz",
          "Data-Driven","ESG","Business Intelligence","Data Science","Visualization"]),
 ("design",["Design Thinking","UX/UI","Miro","Figma","Business Model Canvas",
            "Notion","ClickUp","Knowledge Management","STARTUP"]),
]

def classify(text):
    for key, kws in CATS:
        if any(k.lower() in text.lower() for k in kws):
            return key
    return "other"

def find_client(text):
    for needle, disp, typ in CLIENTS:
        if needle in text:
            return disp, typ
    return "องค์กรชั้นนำต่าง ๆ", "assoc"

def read(name):
    return [l.rstrip("\n") for l in open(os.path.join(SRC, name), encoding="utf-8") if l.strip()]

training = []
for line in read("raw_training.txt"):
    m = re.match(r"^\[(\d+)\]\s*(.+)$", line.strip())
    n, rest = int(m.group(1)), m.group(2)
    parts = rest.split(" - ", 1)
    org, typ = find_client(rest)
    training.append({"n":n, "t":parts[0].strip(),
                     "d":parts[1].strip() if len(parts) > 1 else "",
                     "org":org, "type":typ, "cat":classify(parts[0])})
training.sort(key=lambda x: -x["n"])

pubs = []
for line in read("raw_pubs.txt"):
    n, yr, title, venue, authors, kind, award = line.split("|")
    pubs.append({"y":int(yr), "t":title, "v":venue, "a":authors, "k":kind, "aw":int(award)})

teaching = [l.strip() for l in read("raw_teaching.txt")]
certs = [{"t":a, "o":b} for a,b in (l.split("|") for l in read("raw_certs.txt"))]
projects = []
for line in read("raw_projects.txt"):
    p = line.split("|")
    projects.append({"y":int(p[0]), "t":p[1], "e":p[2], "aw":p[3] if len(p) > 3 else ""})

# organisations, grouped by type, alphabetical inside each group — no repeat counts
seen = OrderedDict()
for t in training:
    seen.setdefault((t["org"], t["type"]), True)
orgs = [{"n":n, "type":ty} for (n,ty) in seen.keys()]
orgs.sort(key=lambda o: (o["type"], o["n"]))

site = json.load(open(os.path.join(SRC, "site.base.json"), encoding="utf-8"))
site["training"] = training
site["pubs"] = pubs
site["teaching"] = teaching
site["certs"] = certs
site["projects"] = projects
site["orgs"] = orgs

with open(os.path.join(SRC, "site.json"), "w", encoding="utf-8") as f:
    json.dump(site, f, ensure_ascii=False, separators=(",", ":"))

print("training", len(training), "| orgs", len(orgs), "| pubs", len(pubs),
      "| teaching", len(teaching), "| certs", len(certs), "| projects", len(projects))
print("org types:", dict(Counter(o["type"] for o in orgs)))
print("programs by type:", dict(Counter(t["type"] for t in training)))
print("programs by cat:", dict(Counter(t["cat"] for t in training)))
