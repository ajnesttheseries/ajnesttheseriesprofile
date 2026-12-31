/* Admin console for the Aj. NesT the Series profile.
   It edits the same site.json the public page renders from, and saves through
   whichever route is available: the artifact runtime, a GitHub commit, or a file. */
(() => {
"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const LANGS = [["th","TH"],["en","EN"],["zh","中"],["ja","日"]];

let SITE = null, PAGE_HTML = null, dirty = false, current = null, capability = null;
const MARK = '<script id="site-data" type="application/json">';

/* ---------------- loading ---------------- */
async function loadSite(){
  try{
    const r = await fetch("content/site.json", {cache:"no-store"});
    if(r.ok){ const j = await r.json(); if(j && j.training) return j; }
  }catch(e){}
  const r2 = await fetch("index.html", {cache:"no-store"});
  if(!r2.ok) throw new Error("ไม่พบ index.html");
  PAGE_HTML = await r2.text();
  const a = PAGE_HTML.indexOf(MARK);
  if(a < 0) throw new Error("ไม่พบข้อมูลในหน้าเว็บ");
  const b = PAGE_HTML.indexOf("</" + "script>", a);
  return JSON.parse(PAGE_HTML.slice(a + MARK.length, b));
}
async function pageHtml(){
  if(PAGE_HTML) return PAGE_HTML;
  const r = await fetch("index.html", {cache:"no-store"});
  PAGE_HTML = await r.text();
  return PAGE_HTML;
}

/* ---------------- PIN ---------------- */
async function sha256(t){
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,"0")).join("");
}
function gate(){
  const stored = (SITE.admin && SITE.admin.pinHash) || "";
  const first = !stored;
  if(first){
    $("#gateTitle").textContent = "ตั้ง PIN ครั้งแรก";
    $("#gateDesc").textContent = "ยังไม่เคยตั้ง PIN — ตั้งตอนนี้แล้วกดบันทึกหนึ่งครั้งเพื่อเก็บไว้ถาวร (4–12 หลัก)";
    $("#pin2").style.display = "block";
    $("#pin2").placeholder = "ใส่อีกครั้ง";
    $("#gateOk").textContent = "ตั้ง PIN แล้วเข้าสู่ระบบ";
  }
  $("#gateForm").addEventListener("submit", async e => {
    e.preventDefault();
    const v = $("#pin").value.trim();
    if(v.length < 4 || v.length > 12) return ($("#gateErr").textContent = "ต้องมี 4–12 หลัก");
    if(first){
      if(v !== $("#pin2").value.trim()) return ($("#gateErr").textContent = "PIN สองช่องไม่ตรงกัน");
      SITE.admin = SITE.admin || {};
      SITE.admin.pinHash = await sha256(v);
      markDirty();
    }else if(await sha256(v) !== stored){
      return ($("#gateErr").textContent = "PIN ไม่ถูกต้อง");
    }
    try{ sessionStorage.setItem("nest.admin", "1"); }catch(e){}
    open();
  });
  try{ if(sessionStorage.getItem("nest.admin") === "1" && !first) open(); }catch(e){}
  setTimeout(() => $("#pin").focus(), 50);
}
function open(){
  $("#gate").style.display = "none";
  $("#app").classList.add("on");
  buildNav();
  show(SECTIONS[0].id);
}

/* ---------------- helpers ---------------- */
function markDirty(){ dirty = true; $("#save").disabled = false; setStatus("ยังไม่ได้บันทึก"); }
function setStatus(m, cls){ const e = $("#status"); e.textContent = m; e.className = "status " + (cls || ""); }
const ytId = v => {
  v = (v || "").trim();
  let m = v.match(/[?&]list=([A-Za-z0-9_-]+)/); if(m) return m[1];
  m = v.match(/[?&]v=([A-Za-z0-9_-]{6,})/);     if(m) return m[1];
  m = v.match(/youtu\.be\/([A-Za-z0-9_-]{6,})/); if(m) return m[1];
  m = v.match(/embed\/([A-Za-z0-9_-]{6,})/);     if(m) return m[1];
  return v;
};
function downscale(file, max){
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = () => rej(new Error("อ่านไฟล์ไม่ได้"));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => rej(new Error("ไฟล์ไม่ใช่รูปภาพ"));
      im.onload = () => {
        const sc = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement("canvas");
        c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", .84));
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
let pickTarget = null;
$("#picker").addEventListener("change", async e => {
  const f = e.target.files && e.target.files[0];
  e.target.value = "";
  if(!f || !pickTarget) return;
  setStatus("กำลังย่อรูป…");
  try{
    pickTarget.obj[pickTarget.key] = await downscale(f, pickTarget.max);
    markDirty(); render();
  }catch(err){ setStatus(err.message, "bad"); }
});

/* ---------------- what the console can edit ---------------- */
const F = {
  text:  (k,l,ph) => ({k, t:"text", l, ph}),
  num:   (k,l)    => ({k, t:"num", l}),
  area:  (k,l)    => ({k, t:"area", l}),
  i18n:  (k,l)    => ({k, t:"i18n", l}),
  i18na: (k,l)    => ({k, t:"i18n", l, area:true}),
  img:   (k,l,m)  => ({k, t:"img", l, max:m || 520}),
  yt:    (k,l)    => ({k, t:"yt", l}),
  sel:   (k,l,o)  => ({k, t:"sel", l, opts:o}),
  lines: (k,l,h)  => ({k, t:"lines", l, help:h}),
  pairs: (k,l)    => ({k, t:"pairs", l}),
  sub:   (k,l,f)  => ({k, t:"sub", l, fields:f}),
  color: (k,l)    => ({k, t:"text", l, ph:"#102040"}),
};
const typeOpts = () => (SITE.orgTypes || []).map(o => [o.id, o.label.th || o.id]);
const catOpts  = () => (SITE.cats || []).map(c => [c.id, c.label.th || c.id]);
const secOpts  = () => (SITE.sectors || []).map(x => [x.id, x.label.th || x.id]);

const SECTIONS = [
 {g:"หน้าเว็บ", id:"profile", t:"โปรไฟล์และหัวเว็บ", kind:"obj", path:"meta", fields:[
   F.img("portrait","รูปโปรไฟล์",800),
   F.text("display","ชื่อใหญ่บนหน้าเว็บ (ขึ้นบรรทัดใหม่ได้)"),
   F.text("nameTh","ชื่อภาษาไทย"), F.text("nameEn","ชื่อภาษาอังกฤษ"),
   F.i18n("eyebrow","บรรทัดเล็กเหนือชื่อ"),
   F.i18na("position","ตำแหน่งงาน"),
   F.i18na("lede","คำโปรยใต้ชื่อ"),
   {k:"roles", t:"i18nlines", l:"บทบาทที่วิ่งสลับกัน (บรรทัดละหนึ่งอัน)"},
   F.i18n("portraitAlt","คำอธิบายรูป (สำหรับคนตาบอด)")]},

 {id:"quick", t:"ข้อมูลด่วนข้างรูป", kind:"list", path:"quick",
  title:x => x.k, blank:() => ({k:"", v:{th:"",en:"",zh:"",ja:""}}),
  fields:[F.text("k","หัวข้อ (ภาษาอังกฤษสั้น ๆ)"), F.i18n("v","ข้อความ")]},

 {id:"stats", t:"ตัวเลขสรุป", kind:"list", path:"stats",
  title:x => (x.label && x.label.th) || "", blank:() => ({v:0, suffix:"", label:{th:"",en:"",zh:"",ja:""}}),
  hint:'ช่อง "ดึงจากข้อมูล" ทำให้ตัวเลขคำนวณเองตอน build — เว้นว่างถ้าจะพิมพ์เอง',
  fields:[F.num("v","ตัวเลข"), F.text("suffix","ต่อท้าย เช่น +"),
          F.text("from","ดึงจากข้อมูล (programs, orgs, teaching, pubs, books, courses, certs, projects)"),
          F.i18n("label","คำอธิบาย")]},

 {id:"copy", t:"หัวข้อและคำอธิบายแต่ละ section", kind:"copy", path:"copy"},

 {g:"เนื้อหา", id:"domains", t:"ความเชี่ยวชาญ", kind:"list", path:"domains",
  title:x => (x.t && x.t.th) || "", blank:() => ({t:{th:"",en:"",zh:"",ja:""}, d:{th:"",en:"",zh:"",ja:""}, tags:[]}),
  fields:[F.i18n("t","หัวข้อ"), F.i18na("d","คำอธิบาย"), F.lines("tags","แท็ก (บรรทัดละหนึ่งอัน)")]},

 {id:"courses", t:"คอร์สเรียนฟรี", kind:"list", path:"courses",
  title:x => x.t, blank:() => ({t:"คอร์สใหม่", sub:{th:"",en:"",zh:"",ja:""}, level:"Beginner",
    hours:"", c1:"#101836", c2:"#2E4794", url:"", yt:"", lessons:[]}),
  hint:"ช่อง YouTube วางได้ทั้งลิงก์เต็มและ ID — ระบบตัดเอา ID ให้เอง วาง playlist ได้ทั้งชุด",
  fields:[F.text("t","ชื่อคอร์ส"), F.i18na("sub","คำอธิบาย"),
          F.text("level","ระดับ"), F.text("hours","ความยาว"),
          F.yt("yt","YouTube playlist หรือวิดีโอ"), F.text("url","ลิงก์หน้าคอร์ส (ถ้ามี)"),
          F.img("img","ภาพปกคอร์ส (ถ้าไม่ใส่จะใช้สีพื้น)"),
          F.color("c2","สีพื้นบน"), F.color("c1","สีพื้นล่าง"),
          F.sub("lessons","รายการบทเรียน", [F.text("t","ชื่อบทเรียน"), F.yt("id","YouTube ID")])]},

 {id:"training", t:"หลักสูตรองค์กร", kind:"list", path:"training", search:true,
  title:x => `[${x.n}] ${x.t}`, blank:() => ({n:(Math.max(0,...SITE.training.map(t=>t.n))+1),
    t:"หลักสูตรใหม่", d:"", org:"", type:"ltd", sector:"tech", cat:"ai"}),
  fields:[F.num("n","ลำดับ"), F.text("t","ชื่อหลักสูตร"), F.area("d","รายละเอียด"),
          F.text("org","องค์กร (เว้นว่างได้ถ้าไม่เปิดเผยชื่อลูกค้า)"),
          F.sel("type","ประเภทองค์กร", typeOpts), F.sel("sector","กลุ่มอุตสาหกรรม", secOpts),
          F.sel("cat","หมวดเนื้อหา", catOpts)]},

 {id:"books", t:"หนังสือ", kind:"list", path:"books",
  title:x => `${x.t} ${x.vol || ""}`, blank:() => ({t:"หนังสือใหม่", vol:"", year:"", price:"",
    sub:{th:"",en:"",zh:"",ja:""}, img:"", c1:"#101836", c2:"#2E4794", toc:[], buy:[]}),
  fields:[F.img("img","ภาพปก"), F.text("t","ชื่อหนังสือ"), F.text("vol","เล่มที่ / ฉบับ"),
          F.text("year","ปี"), F.text("price","ราคา"), F.i18na("sub","คำอธิบาย"),
          F.lines("toc","สารบัญ (บรรทัดละหนึ่งบท)"), F.pairs("buy","ช่องทางสั่งซื้อ"),
          F.color("c2","สีพื้นบน"), F.color("c1","สีพื้นล่าง")]},

 {id:"pubs", t:"ผลงานตีพิมพ์", kind:"list", path:"pubs", search:true,
  title:x => `${x.y} · ${x.t}`, blank:() => ({y:new Date().getFullYear(), t:"", a:"", v:"", k:"conf", aw:0}),
  fields:[F.num("y","ปี"), F.text("t","ชื่อบทความ"), F.text("a","ผู้แต่ง"), F.area("v","แหล่งตีพิมพ์"),
          F.sel("k","ประเภท", () => [["conf","ประชุมวิชาการ"],["journal","วารสาร"]]),
          F.sel("aw","รางวัล", () => [[0,"—"],[1,"Best Paper Award"]])]},

 {id:"teaching", t:"รายวิชาที่สอน", kind:"strings", path:"teaching"},

 {id:"projects", t:"ผลงานนักศึกษา", kind:"list", path:"projects", search:true,
  title:x => `${x.y} · ${x.t}`, blank:() => ({y:new Date().getFullYear(), t:"", e:"", aw:""}),
  fields:[F.num("y","ปี"), F.text("t","ชื่อไทย"), F.text("e","ชื่ออังกฤษ"), F.text("aw","รางวัล (ถ้ามี)")]},

 {g:"ประวัติ", id:"edu", t:"การศึกษา", kind:"list", path:"edu",
  title:x => x.deg, blank:() => ({deg:"", inst:"", note:{th:"",en:"",zh:"",ja:""}, hon:""}),
  fields:[F.text("deg","วุฒิ"), F.area("inst","สถาบัน"), F.i18na("note","หมายเหตุ"), F.text("hon","เกียรตินิยม")]},

 {id:"certs", t:"ใบรับรอง", kind:"list", path:"certs", search:true,
  title:x => `${x.t} — ${x.o}`, blank:() => ({t:"", o:"", y:"", url:""}),
  fields:[F.text("t","ชื่อใบรับรอง"), F.text("o","หน่วยงานที่ออก"),
          F.text("y","ปี"), F.text("url","ลิงก์ใบรับรอง")]},

 {id:"orgs", t:"องค์กรที่ร่วมงาน", kind:"list", path:"orgs", search:true,
  title:x => x.n, blank:() => ({n:"", type:"ltd", sector:"tech"}),
  hint:"รายการนี้สร้างใหม่ทุกครั้งที่รัน tools/gen.py จากชื่อองค์กรในหลักสูตร — แก้ที่หลักสูตรจะยั่งยืนกว่า",
  fields:[F.text("n","ชื่อองค์กร"), F.sel("type","ประเภทองค์กร", typeOpts),
          F.sel("sector","กลุ่มอุตสาหกรรม (ใช้จัดกลุ่มบนหน้าเว็บ)", secOpts)]},

 {g:"ติดต่อ", id:"contacts", t:"ช่องทางติดต่อ", kind:"list", path:"contacts",
  title:x => `${x.k} · ${x.v}`, blank:() => ({k:"", v:"", url:""}),
  fields:[F.text("k","ชื่อช่องทาง"), F.text("v","ข้อความที่แสดง"), F.text("url","ลิงก์")]},

 {id:"community", t:"การ์ดชุมชน", kind:"list", path:"community",
  title:x => `${x.k} · ${x.n}`, blank:() => ({k:"", n:"", d:{th:"",en:"",zh:"",ja:""}, url:""}),
  fields:[F.text("k","ชื่อช่องทาง"), F.text("n","ชื่อที่แสดง"), F.i18na("d","คำอธิบาย"), F.text("url","ลิงก์")]},

 {g:"ตั้งค่า", id:"labels", t:"ชื่อกลุ่มและหมวด", kind:"two",
  hint:"ลำดับของกลุ่มอุตสาหกรรมที่นี่ คือลำดับที่แสดงบนหน้าเว็บ",
  a:{path:"sectors", t:"กลุ่มอุตสาหกรรม (จัดกลุ่มองค์กรบนหน้าเว็บ)"},
  b:{path:"orgTypes", t:"ประเภทองค์กร (ใช้เป็นตัวกรอง)"},
  c:{path:"cats", t:"หมวดเนื้อหาของหลักสูตร"}},

 {id:"repo", t:"ที่เก็บข้อมูล (GitHub)", kind:"obj", path:"admin.repo",
  hint:"ใช้ตอนเปิดหน้านี้จากเว็บจริง เพื่อบันทึกกลับขึ้น GitHub",
  fields:[F.text("owner","เจ้าของ repo"), F.text("name","ชื่อ repo"),
          F.text("branch","branch"), F.text("path","ไฟล์ข้อมูล")]},
];

/* ---------------- rendering ---------------- */
const getPath = p => p.split(".").reduce((o,k) => (o == null ? o : o[k]), SITE);
let BIND = [], langOf = {};

function fieldHtml(obj, f, id){
  const bind = (key, extra = "") => `data-b="${BIND.push({obj, key}) - 1}"${extra}`;
  const v = obj[f.k];
  if(f.t === "text" || f.t === "num")
    return `<div class="f"><label>${esc(f.l)}</label><input type="text" ${bind(f.k)}
      ${f.t === "num" ? 'data-num="1" inputmode="numeric"' : ""}
      ${f.ph ? `placeholder="${esc(f.ph)}"` : ""} value="${esc(v)}"></div>`;
  if(f.t === "area")
    return `<div class="f"><label>${esc(f.l)}</label><textarea ${bind(f.k)} rows="3">${esc(v)}</textarea></div>`;
  if(f.t === "lines")
    return `<div class="f"><label>${esc(f.l)}</label><textarea data-lines="${BIND.push({obj, key:f.k}) - 1}"
      rows="${Math.min(10, Math.max(3, (v||[]).length + 1))}">${esc((v || []).join("\n"))}</textarea></div>`;
  if(f.t === "sel"){
    const opts = f.opts();
    return `<div class="f"><label>${esc(f.l)}</label><select ${bind(f.k)}>${opts.map(([val,lab]) =>
      `<option value="${esc(val)}"${String(val) === String(v) ? " selected" : ""}>${esc(lab)}</option>`).join("")}</select></div>`;
  }
  if(f.t === "yt"){
    const idv = ytId(v);
    return `<div class="f"><label>${esc(f.l)}</label><div class="ytrow">
      <input type="text" data-yt="${BIND.push({obj, key:f.k}) - 1}" value="${esc(v)}"
        placeholder="วางลิงก์ YouTube หรือ ID">
      <span class="peek">${idv ? `ID: <b>${esc(idv)}</b> · <a href="${/^PL|^UU|^OL/.test(idv)
        ? "https://www.youtube.com/playlist?list=" + encodeURIComponent(idv)
        : "https://www.youtube.com/watch?v=" + encodeURIComponent(idv)}" target="_blank" rel="noopener">เปิดดู ↗</a>`
        : "ยังไม่ได้ใส่"}</span></div></div>`;
  }
  if(f.t === "img"){
    const i = BIND.push({obj, key:f.k, max:f.max}) - 1;
    const kb = v ? Math.round(v.length * 0.75 / 1024) : 0;
    return `<div class="f"><label>${esc(f.l)}</label><div class="imgrow">
      <div class="prev">${v ? `<img src="${v}" alt="">` : "<span>ไม่มีรูป</span>"}</div>
      <div class="side">
        <button class="btn ghost sm" type="button" data-pick="${i}">${v ? "เปลี่ยนรูป" : "เลือกรูป"}</button>
        ${v ? `<button class="btn danger sm" type="button" data-imgdel="${i}">ลบรูป</button>` : ""}
        <span class="meta">${v ? kb + " KB · ย่อเหลือ " + f.max + "px" : "รองรับ JPG PNG WebP"}</span>
      </div></div></div>`;
  }
  if(f.t === "i18n"){
    const o = obj[f.k] = obj[f.k] || {};
    const cur = langOf[id + f.k] || "th";
    return `<div class="f"><label>${esc(f.l)}</label>
      <div class="langtabs">${LANGS.map(([c,n]) =>
        `<button type="button" data-lang="${c}" data-for="${id + f.k}"
          class="${c === cur ? "on" : ""}${o[c] ? "" : " empty"}">${n}</button>`).join("")}</div>
      ${f.area
        ? `<textarea ${bind("__i18n")} data-i18nkey="${f.k}" data-i18nlang="${cur}" rows="3">${esc(o[cur] || "")}</textarea>`
        : `<input type="text" ${bind("__i18n")} data-i18nkey="${f.k}" data-i18nlang="${cur}" value="${esc(o[cur] || "")}">`}
      </div>`;
  }
  if(f.t === "i18nlines"){
    const o = obj[f.k] = obj[f.k] || {};
    const cur = langOf[id + f.k] || "th";
    return `<div class="f"><label>${esc(f.l)}</label>
      <div class="langtabs">${LANGS.map(([c,n]) =>
        `<button type="button" data-lang="${c}" data-for="${id + f.k}"
          class="${c === cur ? "on" : ""}${(o[c] || []).length ? "" : " empty"}">${n}</button>`).join("")}</div>
      <textarea data-i18nlines="${BIND.push({obj, key:f.k, lang:cur}) - 1}" rows="4">${esc((o[cur] || []).join("\n"))}</textarea></div>`;
  }
  if(f.t === "pairs"){
    const arr = obj[f.k] = obj[f.k] || [];
    return `<div class="f"><label>${esc(f.l)}</label><div class="pairs">
      ${arr.map((pr,i) => `<div class="pair">
        <input type="text" data-pair="${f.k}" data-i="${i}" data-j="0" value="${esc(pr[0])}" placeholder="ชื่อร้าน">
        <input type="text" data-pair="${f.k}" data-i="${i}" data-j="1" value="${esc(pr[1])}" placeholder="https://">
        <button class="btn danger sm" type="button" data-pairdel="${f.k}" data-i="${i}">✕</button></div>`).join("")}
      <button class="addrow" type="button" data-pairadd="${f.k}">+ เพิ่มช่องทาง</button></div></div>`;
  }
  if(f.t === "sub"){
    const arr = obj[f.k] = obj[f.k] || [];
    return `<div class="f"><label>${esc(f.l)} · ${arr.length}</label><div class="pairs">
      ${arr.map((it,i) => `<div class="pair">
        ${f.fields.map((sf,j) => `<input type="text" data-sub="${f.k}" data-i="${i}" data-key="${sf.k}"
            value="${esc(it[sf.k])}" placeholder="${esc(sf.l)}">`).join("")}
        <button class="btn danger sm" type="button" data-subdel="${f.k}" data-i="${i}">✕</button></div>`).join("")}
      <button class="addrow" type="button" data-subadd="${f.k}">+ เพิ่มบทเรียน</button></div></div>`;
  }
  return "";
}

function itemHtml(sec, obj, i, n){
  const t = sec.title ? sec.title(obj) : "";
  return `<details class="item" data-i="${i}">
    <summary><span class="no">${String(i+1).padStart(2,"0")}</span>
      <span class="ttl">${esc(t) || "(ยังไม่มีชื่อ)"}</span>
      <span class="tools">
        <button type="button" data-mv="${i}" data-d="-1" title="ขึ้น">↑</button>
        <button type="button" data-mv="${i}" data-d="1" title="ลง">↓</button>
        <button type="button" class="del" data-del="${i}" title="ลบ">✕</button>
      </span></summary>
    <div class="fields">${sec.fields.map(f => fieldHtml(obj, f, sec.id + i)).join("")}</div>
  </details>`;
}

function buildNav(){
  $("#nav").innerHTML = SECTIONS.map(s => {
    const n = s.kind === "list" || s.kind === "strings" ? (getPath(s.path) || []).length : "";
    return (s.g ? `<div class="navgroup">${esc(s.g)}</div>` : "") +
      `<button type="button" data-sec="${s.id}"><span>${esc(s.t)}</span>${n !== "" ? `<i>${n}</i>` : ""}</button>`;
  }).join("");
  $$("#nav button").forEach(b => b.addEventListener("click", () => show(b.dataset.sec)));
}
function show(id){
  current = SECTIONS.find(s => s.id === id);
  $$("#nav button").forEach(b => b.classList.toggle("on", b.dataset.sec === id));
  $("#secTitle").textContent = current.t;
  filter = "";
  render();
  window.scrollTo(0, 0);
}

let filter = "";
function render(){
  const sec = current, box = $("#body");
  BIND = [];
  let html = sec.hint ? `<div class="hint">${esc(sec.hint)}</div>` : "";

  if(sec.kind === "obj"){
    const o = getPath(sec.path) || {};
    html += `<div class="item" style="display:block"><div class="fields">
      ${sec.fields.map(f => fieldHtml(o, f, sec.id)).join("")}</div></div>`;
  }
  else if(sec.kind === "copy"){
    const c = getPath("copy") || {};
    html += `<div class="hint">หัวข้อและคำโปรยของแต่ละ section · พิมพ์ {programs} {orgs} {teaching} {pubs} {books} {certs} {projects} {cat_ai} เพื่อให้เติมตัวเลขจากข้อมูลจริงอัตโนมัติ</div>`;
    html += Object.keys(c).map((k, i) => `<details class="item"><summary>
        <span class="no">${String(i + 1).padStart(2, "0")}</span>
        <span class="ttl">${esc(k)} · ${esc((c[k].h2 && c[k].h2.th) || "")}</span></summary>
      <div class="fields">
        ${fieldHtml(c[k], F.text("eyebrow", "บรรทัดเล็กด้านบน"), sec.id + k)}
        ${fieldHtml(c[k], F.i18n("h2", "หัวข้อใหญ่"), sec.id + k)}
        ${c[k].p !== undefined ? fieldHtml(c[k], F.i18na("p", "คำโปรย"), sec.id + k) : ""}
      </div></details>`).join("");
  }
  else if(sec.kind === "strings"){
    const a = getPath(sec.path) || [];
    html += `<div class="hint">บรรทัดละหนึ่งรายการ · ตอนนี้มี ${a.length} รายการ</div>
      <div class="f"><textarea data-strings="1" rows="${Math.min(30, a.length + 2)}">${esc(a.join("\n"))}</textarea></div>`;
  }
  else if(sec.kind === "two"){
    for(const side of ["a", "b", "c"]){
      const cfg = sec[side];
      if(!cfg) continue;
      const a = getPath(cfg.path) || [];
      html += `<h3 style="margin-top:.6rem">${esc(cfg.t)}</h3>` + a.map((o, i) =>
        `<details class="item"><summary><span class="no">${String(i + 1).padStart(2, "0")}</span>
          <span class="ttl">${esc(o.id)} · ${esc(o.label.th || "")}</span></summary>
         <div class="fields">${fieldHtml(o, F.text("id", "รหัส (ห้ามซ้ำ)"), cfg.path + i)}
           ${fieldHtml(o, F.i18n("label", "ชื่อที่แสดง"), cfg.path + i)}</div></details>`).join("");
    }
  }
  else {
    const a = getPath(sec.path) || [];
    const q = filter.trim().toLowerCase();
    const idx = a.map((o, i) => i).filter(i => !q || JSON.stringify(a[i]).toLowerCase().includes(q));
    if(sec.search)
      html += `<div class="search"><span>⌕</span><input type="text" id="filter" placeholder="ค้นหาในรายการนี้" value="${esc(filter)}">
        <span class="count">${idx.length} / ${a.length}</span></div>`;
    html += idx.map(i => itemHtml(sec, a[i], i)).join("") || `<p class="empty">ไม่พบรายการที่ค้นหา</p>`;
    html += `<button class="addrow" type="button" id="add">+ เพิ่มรายการใหม่</button>`;
  }
  box.innerHTML = html;
  wire();
}

/* the object a control belongs to: the list entry it sits in, or the section itself */
function holderOf(el){
  const d = el.closest("details.item");
  const o = getPath(current.path);
  if(d && Array.isArray(o)) return o[+d.dataset.i];
  return o;
}

function wire(){
  const sec = current;
  const list = () => getPath(sec.path) || [];

  $$("#body [data-b]").forEach(el => el.addEventListener("input", () => {
    const b = BIND[+el.dataset.b];
    if(el.dataset.i18nkey){
      b.obj[el.dataset.i18nkey] = b.obj[el.dataset.i18nkey] || {};
      b.obj[el.dataset.i18nkey][el.dataset.i18nlang] = el.value;
    }else if(el.dataset.num === "1"){
      const n = parseFloat(el.value);
      b.obj[b.key] = isNaN(n) ? el.value : n;
    }else{
      b.obj[b.key] = el.value;
    }
    markDirty();
    const d = el.closest("details"), t = d && d.querySelector(".ttl");
    if(t && sec.title) t.textContent = sec.title(b.obj) || "(ยังไม่มีชื่อ)";
  }));

  $$("#body [data-lines]").forEach(el => el.addEventListener("input", () => {
    const b = BIND[+el.dataset.lines];
    b.obj[b.key] = el.value.split("\n").map(s => s.trim()).filter(Boolean);
    markDirty();
  }));
  $$("#body [data-i18nlines]").forEach(el => el.addEventListener("input", () => {
    const b = BIND[+el.dataset.i18nlines];
    b.obj[b.key] = b.obj[b.key] || {};
    b.obj[b.key][b.lang] = el.value.split("\n").map(s => s.trim()).filter(Boolean);
    markDirty();
  }));
  $$("#body [data-yt]").forEach(el => {
    el.addEventListener("input", () => {
      const b = BIND[+el.dataset.yt];
      b.obj[b.key] = ytId(el.value);
      markDirty();
    });
    el.addEventListener("change", () => render());
  });
  $$("#body [data-lang]").forEach(el => el.addEventListener("click", () => {
    langOf[el.dataset.for] = el.dataset.lang;
    render();
  }));
  $$("#body [data-pick]").forEach(el => el.addEventListener("click", () => {
    pickTarget = BIND[+el.dataset.pick];
    $("#picker").click();
  }));
  $$("#body [data-imgdel]").forEach(el => el.addEventListener("click", () => {
    const b = BIND[+el.dataset.imgdel];
    b.obj[b.key] = "";
    markDirty(); render();
  }));

  $$("#body [data-pair]").forEach(el => el.addEventListener("input", () => {
    holderOf(el)[el.dataset.pair][+el.dataset.i][+el.dataset.j] = el.value;
    markDirty();
  }));
  $$("#body [data-pairdel]").forEach(el => el.addEventListener("click", () => {
    holderOf(el)[el.dataset.pairdel].splice(+el.dataset.i, 1);
    markDirty(); render();
  }));
  $$("#body [data-pairadd]").forEach(el => el.addEventListener("click", () => {
    holderOf(el)[el.dataset.pairadd].push(["", ""]);
    markDirty(); render();
  }));
  $$("#body [data-sub]").forEach(el => el.addEventListener("input", () => {
    holderOf(el)[el.dataset.sub][+el.dataset.i][el.dataset.key] = el.value;
    markDirty();
  }));
  $$("#body [data-subdel]").forEach(el => el.addEventListener("click", () => {
    holderOf(el)[el.dataset.subdel].splice(+el.dataset.i, 1);
    markDirty(); render();
  }));
  $$("#body [data-subadd]").forEach(el => el.addEventListener("click", () => {
    holderOf(el)[el.dataset.subadd].push({t:"", id:""});
    markDirty(); render();
  }));

  $$("#body [data-mv]").forEach(el => el.addEventListener("click", e => {
    e.preventDefault(); e.stopPropagation();
    const a = list(), i = +el.dataset.mv, j = i + (+el.dataset.d);
    if(j < 0 || j >= a.length) return;
    const keep = a[i]; a[i] = a[j]; a[j] = keep;
    markDirty(); render();
  }));
  /* deleting asks for a second press rather than a dialog, which the artifact frame refuses */
  $$("#body [data-del]").forEach(el => el.addEventListener("click", e => {
    e.preventDefault(); e.stopPropagation();
    if(el.dataset.armed !== "1"){
      el.dataset.armed = "1"; el.textContent = "แน่ใจ?"; el.style.color = "var(--bad)";
      setTimeout(() => { el.dataset.armed = "0"; el.textContent = "✕"; el.style.color = ""; }, 2600);
      return;
    }
    list().splice(+el.dataset.del, 1);
    markDirty(); buildNav(); render();
  }));

  const add = $("#add");
  if(add) add.addEventListener("click", () => {
    list().unshift(sec.blank());
    markDirty(); buildNav(); render();
    const first = $("#body details.item");
    if(first){ first.open = true; const i = first.querySelector("input"); if(i) i.focus(); }
  });

  const fl = $("#filter");
  if(fl) fl.addEventListener("input", () => {
    const pos = fl.selectionStart;
    filter = fl.value;
    render();
    const n = $("#filter");
    if(n){ n.focus(); n.setSelectionRange(pos, pos); }
  });

  const st = $("#body [data-strings]");
  if(st) st.addEventListener("input", () => {
    const a = getPath(current.path);
    a.length = 0;
    st.value.split("\n").map(s => s.trim()).filter(Boolean).forEach(x => a.push(x));
    markDirty();
  });
}

/* ---------------- saving ----------------
   Three routes, tried in order of what the page is actually running inside:
   the artifact runtime, a GitHub commit, or a file the browser downloads. */
let dlCap = null;

function jsonText(){ return JSON.stringify(SITE); }

async function saveToArtifact(){
  const html = await pageHtml();
  const a = html.indexOf(MARK);
  if(a < 0) throw new Error("ไม่พบช่องข้อมูลในหน้าเว็บ");
  const b = html.indexOf("</" + "script>", a);
  const next = html.slice(0, a + MARK.length) + jsonText() + html.slice(b);
  await capability.publish(next);
  PAGE_HTML = next;
  return "บันทึกแล้ว · หน้าเว็บอัปเดตทันที";
}

async function saveToGitHub(){
  const cfg = (SITE.admin && SITE.admin.repo) || {};
  if(!cfg.owner || !cfg.name) throw new Error("ยังไม่ได้ตั้งค่า repo ในหน้า ตั้งค่า");
  let token = "";
  try{ token = localStorage.getItem("nest.ghtoken") || ""; }catch(e){}
  if(!token){
    token = await askForToken(cfg);
    if(!token) throw new Error("ยกเลิก");
    try{ localStorage.setItem("nest.ghtoken", token); }catch(e){}
  }
  const path = cfg.path || "content/site.json";
  const branch = cfg.branch || "main";
  const api = `https://api.github.com/repos/${cfg.owner}/${cfg.name}/contents/${path}`;
  const head = {Authorization:"Bearer " + token, Accept:"application/vnd.github+json"};

  const forget = () => { try{ localStorage.removeItem("nest.ghtoken"); }catch(e){} };

  const cur = await fetch(`${api}?ref=${encodeURIComponent(branch)}`, {headers:head, cache:"no-store"});
  if(cur.status === 401){
    forget();
    throw new Error("token ไม่ถูกต้องหรือหมดอายุ · กดบันทึกอีกครั้งเพื่อใส่ token ใหม่");
  }
  if(cur.status === 403 || cur.status === 404){
    forget();
    throw new Error(`token นี้เข้าถึง ${cfg.owner}/${cfg.name} ไม่ได้ · ตอน generate ต้องเลือก repo นี้ใน Repository access ` +
                    "· กดบันทึกอีกครั้งเพื่อใส่ token ใหม่");
  }
  const sha = cur.ok ? (await cur.json()).sha : undefined;

  const bytes = new TextEncoder().encode(jsonText());
  let bin = ""; bytes.forEach(x => bin += String.fromCharCode(x));
  const r = await fetch(api, {method:"PUT", headers:{...head, "Content-Type":"application/json"},
    body: JSON.stringify({message:"Update site content from the admin console", content: btoa(bin), sha, branch})});

  if(r.status === 401 || r.status === 403){
    // the read worked and the write did not, so the token reaches the repo
    // but carries Contents: Read-only
    forget();
    throw new Error('token อ่าน repo ได้แต่เขียนไม่ได้ · ต้องตั้ง Permissions → Contents เป็น "Read and write" ' +
                    "(ของเดิมเป็น Read-only) · แก้แล้วกดบันทึกอีกครั้งเพื่อใส่ token ใหม่");
  }
  if(r.status === 409){
    throw new Error("มีคนบันทึกก่อนหน้า · กดรีเฟรชหน้านี้แล้วแก้ใหม่อีกครั้ง");
  }
  if(!r.ok){
    let detail = "";
    try{ detail = (JSON.parse(await r.text()).message || ""); }catch(e){}
    throw new Error(`GitHub ตอบ ${r.status}${detail ? " · " + detail : ""}`);
  }
  return "บันทึกขึ้น GitHub แล้ว · เว็บจะอัปเดตภายใน 1–2 นาที";
}

/* GitHub's classic-token page takes the scope in the URL, so the step that
   actually goes wrong - choosing the permission - can be made for the user.
   The fine-grained page has no such parameter, hence the two routes. */
function askForToken(cfg){
  const repo = `${cfg.owner}/${cfg.name}`;
  $("#tokRepo").textContent = repo;
  $("#tokClassic").href = "https://github.com/settings/tokens/new?scopes=repo&description=" +
    encodeURIComponent("Aj. NesT profile site - " + repo);
  $("#tokFine").href = "https://github.com/settings/personal-access-tokens/new";
  $("#tokenErr").textContent = "";
  $("#tokenInput").value = "";
  $("#tokenModal").hidden = false;
  setTimeout(() => $("#tokenInput").focus(), 60);

  return new Promise(resolve => {
    const done = v => {
      $("#tokenModal").hidden = true;
      $("#tokenOk").onclick = $("#tokenCancel").onclick = null;
      $("#tokenInput").onkeydown = null;
      resolve(v);
    };
    const take = () => {
      const v = $("#tokenInput").value.trim();
      if(v.length < 20) return ($("#tokenErr").textContent = "ดูสั้นเกินกว่าจะเป็น token · ลองคัดลอกใหม่");
      done(v);
    };
    $("#tokenOk").onclick = take;
    $("#tokenCancel").onclick = () => done("");
    $("#tokenInput").onkeydown = e => { if(e.key === "Enter"){ e.preventDefault(); take(); } };
  });
}

async function saveToFile(){
  const text = jsonText();
  if(dlCap && typeof dlCap.download === "function"){
    await dlCap.download("site.json", new Blob([text], {type:"application/json"}));
    return "ดาวน์โหลด site.json แล้ว · นำไปวางที่ content/site.json";
  }
  const url = URL.createObjectURL(new Blob([text], {type:"application/json"}));
  const a = document.createElement("a");
  a.href = url; a.download = "site.json"; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "ดาวน์โหลด site.json แล้ว · นำไปวางที่ content/site.json";
}

async function save(){
  $("#save").disabled = true;
  setStatus("กำลังบันทึก…");
  try{
    let msg;
    if(capability) msg = await saveToArtifact();
    else if(location.protocol === "https:" || location.protocol === "http:") msg = await saveToGitHub();
    else msg = await saveToFile();
    dirty = false;
    setStatus(msg, "ok");
  }catch(e){
    setStatus(e.message || "บันทึกไม่สำเร็จ", "bad");
    $("#save").disabled = false;
  }
}

/* ---------------- boot ---------------- */
$("#save").addEventListener("click", save);
$("#dlJson").addEventListener("click", saveToFile);
$("#forgetToken").addEventListener("click", () => {
  let had = false;
  try{ had = !!localStorage.getItem("nest.ghtoken"); localStorage.removeItem("nest.ghtoken"); }catch(e){}
  setStatus(had ? "ลบ token แล้ว · ครั้งต่อไปที่กดบันทึกจะถามใหม่" : "ยังไม่มี token เก็บไว้", "ok");
});
$("#changePin").addEventListener("click", async () => {
  const a = prompt("PIN ใหม่ (4–12 หลัก)");
  if(a === null) return;
  if(a.trim().length < 4 || a.trim().length > 12) return setStatus("ต้องมี 4–12 หลัก", "bad");
  const b = prompt("ใส่ PIN ใหม่อีกครั้ง");
  if(b === null) return;
  if(a.trim() !== (b || "").trim()) return setStatus("PIN สองช่องไม่ตรงกัน", "bad");
  SITE.admin = SITE.admin || {};
  SITE.admin.pinHash = await sha256(a.trim());
  markDirty();
  setStatus("เปลี่ยน PIN แล้ว · กดบันทึกเพื่อให้มีผล", "ok");
});
window.addEventListener("beforeunload", e => { if(dirty){ e.preventDefault(); e.returnValue = ""; } });

(async () => {
  try{
    if(window.claude && typeof claude.use === "function"){
      try{ capability = await claude.use("artifact"); }catch(e){}
      try{ dlCap = await claude.use("downloads"); }catch(e){}
    }
    SITE = await loadSite();
    SITE.admin = SITE.admin || {};
    SITE.admin.repo = SITE.admin.repo ||
      {owner:"ajnesttheseries", name:"ajnesttheseriesprofile", branch:"main", path:"content/site.json"};
    gate();
  }catch(e){
    $("#gateErr").textContent = "โหลดข้อมูลไม่สำเร็จ: " + (e.message || e);
    $("#gateOk").disabled = true;
  }
})();
})();
