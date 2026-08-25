# -*- coding: utf-8 -*-
import json, re, os
SRC = os.path.dirname(os.path.abspath(__file__))

CLIENTS = [  # (needle, display, sector)
 ("Motul","Motul (Thailand)","mfg"),
 ("Innovex","Innovex Holdings","tech"),
 ("EPE Packaging","EPE Packaging (Thailand)","mfg"),
 ("การไฟฟ้านครหลวง","การไฟฟ้านครหลวง (MEA)","util"),
 ("บุญถาวร","บุญถาวร รีเทล คอร์ปอเรชั่น","retail"),
 ("SCG Chemical","SCG Chemicals","mfg"),
 ("ธนาคารแห่งประเทศไทย","ธนาคารแห่งประเทศไทย (BOT)","fin"),
 ("Bank of Thailand","ธนาคารแห่งประเทศไทย (BOT)","fin"),
 ("องค์การเภสัชกรรม","องค์การเภสัชกรรม (GPO)","health"),
 ("การประปาส่วนภูมิภาค","การประปาส่วนภูมิภาค (PWA)","util"),
 ("การประปานครหลวง","การประปานครหลวง (MWA)","util"),
 ("Cisco","Cisco Systems (Thailand)","tech"),
 ("AIG","AIG ประกันภัย (ประเทศไทย)","fin"),
 ("Isuzu Motors","Isuzu Motors (Thailand)","mfg"),
 ("Tri Petch Isuzu","Tri Petch Isuzu Sales","mfg"),
 ("True Corporation","True Corporation · CPF · CPALL","corp"),
 ("Computer Union","Computer Union","tech"),
 ("Cargill","Cargill","mfg"),
 ("HIKVision","HIKVision","tech"),
 ("เจียไต๋","เจียไต๋","mfg"),
 ("Loxley","Loxley","tech"),
 ("MFEC","MFEC","tech"),
 ("TCEB","TCEB สำนักงานส่งเสริมการจัดประชุมฯ","gov"),
 ("ตลาดหลักทรัพย์","ตลาดหลักทรัพย์แห่งประเทศไทย (SET)","fin"),
 ("TK Park","TK Park (OKMD)","gov"),

 ("NIDA","NIDA Business School","edu"),
 ("จุฬาลงกรณ์","จุฬาลงกรณ์มหาวิทยาลัย","edu"),
 ("CEO Chula","จุฬาลงกรณ์มหาวิทยาลัย","edu"),
 ("โรงเรียนธรรมศาสตร์คลองหลวง","โรงเรียนธรรมศาสตร์คลองหลวงวิทยาคม","edu"),
 ("ธรรมศาสตร์","มหาวิทยาลัยธรรมศาสตร์","edu"),
 ("เกษตรศาสตร์","มหาวิทยาลัยเกษตรศาสตร์","edu"),
 ("สวนสุนันทา","ม.ราชภัฏสวนสุนันทา","edu"),
 ("วไลยอลงกรณ์","ม.ราชภัฏวไลยอลงกรณ์","edu"),
 ("VRU","ม.ราชภัฏวไลยอลงกรณ์","edu"),
 ("พระจอมเกล้าพระนครเหนือ","มจพ. (KMUTNB)","edu"),
 ("ราชมงคลกรุงเทพ","มทร.กรุงเทพ","edu"),
 ("ราชมงคลอีสาน","มทร.อีสาน","edu"),
 ("STEM CMU","STEM CMU ม.เชียงใหม่","edu"),
 ("Bangkok University International","Bangkok University International","edu"),
 ("มหาวิทยาลัยกรุงเทพ","มหาวิทยาลัยกรุงเทพ","edu"),
 ("กระทรวงการคลัง","กระทรวงการคลัง","gov"),
 ("กระทรวงดิจิทัล","กระทรวงดิจิทัลเพื่อเศรษฐกิจและสังคม","gov"),
 ("กระทรวงการอุดมศึกษา","กระทรวง อว.","gov"),
 ("กองทัพบก","กองทัพบก","gov"),
 ("โรงพยาบาลกลาง","สำนักการแพทย์ กรุงเทพมหานคร","health"),
 ("สำนักการแพทย์","สำนักการแพทย์ กรุงเทพมหานคร","health"),
 ("พิพิธภัณฑ์วิทยาศาสตร์","อพวช. (NSM)","gov"),
 ("Baania","Baania","tech"),
 ("ซัมมิท คอมพิวเตอร์","ซัมมิท คอมพิวเตอร์","tech"),
 ("สมาคมธุรกิจท่องเที่ยว","สมาคมธุรกิจท่องเที่ยวภายในประเทศ","tour"),
 ("HOWE","IMFAM by HOWE","corp"),
 ("RISE","RISE Corporate Innovation","tech"),
 ("SCG","SCG","mfg"),
 ("บริษัทชั้นนำในประเทศไทย","องค์กรชั้นนำในประเทศไทย","corp"),
 ("องค์กรชั้นนำ","องค์กรชั้นนำต่าง ๆ","corp"),
]

CATS = [
 ("ai",["AI","ChatGPT","Copilot","Gemini","Generative","Prompt","ปัญญาประดิษฐ์","Artificial Intelligence","Machine Learning","Agents","เอไอ"]),
 ("excel",["Excel"]),
 ("code",["Python Programming","Python Data","Google Apps"]),
 ("data",["Tableau","Power BI","Data Visualization","Data Analytics","DataViz","Data-Driven","ESG","Business Intelligence","Data Science","Visualization"]),
 ("design",["Design Thinking","UX/UI","Miro","Figma","Business Model Canvas","Notion","ClickUp","Knowledge Management","STARTUP"]),
]

def classify(text):
    for key, kws in CATS:
        for k in kws:
            if k.lower() in text.lower():
                return key
    return "other"

def find_client(text):
    for needle, disp, sec in CLIENTS:
        if needle in text:
            return disp, sec
    return "องค์กรชั้นนำต่าง ๆ", "corp"

# ---- training ----
training = []
for line in open(os.path.join(SRC,"raw_training.txt"), encoding="utf-8"):
    line = line.strip()
    if not line: continue
    m = re.match(r"^\[(\d+)\]\s*(.+)$", line)
    n, rest = int(m.group(1)), m.group(2)
    parts = rest.split(" - ", 1)
    title = parts[0].strip()
    desc = parts[1].strip() if len(parts) > 1 else ""
    client, sector = find_client(rest)
    training.append({"n":n,"t":title,"d":desc,"c":client,"s":sector,"k":classify(title)})
training.sort(key=lambda x: -x["n"])

# ---- publications ----
pubs = []
for line in open(os.path.join(SRC,"raw_pubs.txt"), encoding="utf-8"):
    line = line.rstrip("\n")
    if not line.strip(): continue
    n, yr, title, venue, authors, kind, award = line.split("|")
    pubs.append({"n":int(n),"y":int(yr),"t":title,"v":venue,"a":authors,"k":kind,"aw":int(award)})

teaching = [l.strip() for l in open(os.path.join(SRC,"raw_teaching.txt"), encoding="utf-8") if l.strip()]

certs = []
for line in open(os.path.join(SRC,"raw_certs.txt"), encoding="utf-8"):
    if not line.strip(): continue
    name, org = line.strip().split("|")
    certs.append({"t":name,"o":org})

projects = []
for line in open(os.path.join(SRC,"raw_projects.txt"), encoding="utf-8"):
    if not line.strip(): continue
    p = line.rstrip("\n").split("|")
    projects.append({"y":int(p[0]),"t":p[1],"e":p[2],"aw":p[3] if len(p)>3 else ""})

# ---- client wall (unique, ordered by frequency) ----
from collections import Counter
cc = Counter((t["c"], t["s"]) for t in training)
clients = [{"n":k[0],"s":k[1],"c":v} for k,v in cc.most_common()]

out = {"TRAINING":training,"PUBS":pubs,"TEACHING":teaching,"CERTS":certs,
       "PROJECTS":projects,"CLIENTS":clients}

with open(os.path.join(SRC,"data.js"),"w",encoding="utf-8") as f:
    for k,v in out.items():
        f.write("const %s = %s;\n" % (k, json.dumps(v, ensure_ascii=False)))

print("training:",len(training),"| pubs:",len(pubs),"| teaching:",len(teaching),
      "| certs:",len(certs),"| projects:",len(projects),"| clients:",len(clients))
print("categories:", Counter(t["k"] for t in training))
print("sectors:", Counter(t["s"] for t in training))
print("\nTop clients:")
for c in clients[:20]: print("  %-45s %s  x%d" % (c["n"], c["s"], c["c"]))
