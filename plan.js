// =====================================================================
// מעצב חכם — עורך תוכניות (2D), תלת־ממד, ייצוא DXF
// כל המידות בס"מ. ציר Y של העולם כלפי מטה (כמו במסך).
// =====================================================================
(function () {
const WALL_TYPES = {
  interior: { name: 'קיר פנימי (גבס/בלוק)', thick: 10, fill: '#b9b2a8', c3: 0xefeae3 },
  exterior: { name: 'קיר חיצוני', thick: 20, fill: '#6f6760', c3: 0xe4ddd3 },
  bearing:  { name: 'קיר נושא', thick: 20, fill: 'url(#hBearing)', c3: 0xd9d0c4 },
  mamad:    { name: 'קיר ממ"ד', thick: 30, fill: 'url(#hMamad)', c3: 0xd6c4bc },
  unknown:  { name: 'לא מאומת', thick: 15, fill: 'url(#hUnknown)', c3: 0xe9e2d0 }
};
const OPENING_STYLES = {
  door: { open: 'פתח חופשי (בלי דלת)', swing: 'רגילה (ציר)', double: 'כפולה', sliding: 'הזזה', pocket: 'כיס (נכנסת לקיר)', accordion: 'הרמוניקה', pivot: 'פיבוט (ציר מרכזי)' },
  window: { casement: 'נפתח (כנף)', sliding: 'הזזה', fixed: 'קבוע (לא נפתח)' }
};
const OPENING_TIPS = {
  double: 'דלת כפולה: הכנפיים לא חייבות להיות שוות. אפשר ששתיים, ורק אחת נפתחת.',
  sliding: 'דלת הזזה: לא חייבת משקוף. צריך מקום על הקיר לצד הפתח, באורך הדלת, כדי שתיפתח עד הסוף.',
  pocket: 'דלת כיס: נכנסת לתוך הקיר — צריך קיר בעובי מתאים ואורך פנוי בתוך הקיר. לא חייבת משקוף.',
  accordion: 'דלת הרמוניקה: מסילה וצירים. רוחב כל כנף = אורך הפתח ÷ מספר הכנפיים.',
  pivot: 'דלת פיבוט: יושבת על ציר מרכזי. מתאימה לדלת גדולה, בדרך כלל בכניסה.',
  fixed: 'חלון קבוע: לא נפתח.'
};
const OPENING_DEF = new Proxy({}, { get(_, k) { const o = (typeof PR === 'function' ? PR().open : window.PLAN_RULES.open); return ({
  door:   { name: 'דלת', width: o.doorW, height: o.doorH, sill: 0 },
  window: { name: 'חלון', width: o.winW, height: o.winH, sill: o.winSill }
})[k]; } });

// ---------------- ספריית ריהוט וסניטריה (מידות מחוברת הקורס) ----------------
// w = רוחב, d = עומק (ס"מ). הצד האחורי למעלה (y=0), החזית למטה (y=d). h = גובה לתלת־ממד.
const R = (x, y, w, h, r = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${extra}/>`;
const FURN = {
  catItem:  { name: 'מוצר מהקטלוג', cat: '__hidden', w: 30, d: 30, h: 30, c3: 0xffffff,
    svg: (w, d) => `<ellipse cx="${w / 2}" cy="${d / 2}" rx="${w / 2}" ry="${d / 2}" stroke-dasharray="3 2"/><path d="M${w * .3},${d / 2} H${w * .7} M${w / 2},${d * .3} V${d * .7}"/>` },
  bed2:     { name: 'מיטה זוגית', cat: 'שינה', w: 160, d: 200, h: 50, c3: 0xe8e1d6,
    svg: (w, d) => R(0, 0, w, d) + R(w * .05, d * .04, w * .4, d * .2, 4) + R(w * .55, d * .04, w * .4, d * .2, 4) + `<path d="M0,${d * .29} H${w} M0,${d * .5} L${w * .26},${d * .29} V${d * .5} Z"/>` },
  bed1:     { name: 'מיטת יחיד', cat: 'שינה', w: 80, d: 190, h: 50, c3: 0xe8e1d6,
    svg: (w, d) => R(0, 0, w, d) + R(w * .12, d * .08, w * .76, d * .14) + `<path d="M0,${d * .18} H${w} M0,${d * .32} Q${w * .2},${d * .22} ${w * .37},${d * .33} Q${w * .3},${d * .25} ${w * .37},${d * .18}"/>` },
  wardrobe: { name: 'ארון בגדים', cat: 'שינה', w: 120, d: 60, h: 230, c3: 0xcdb89b,
    svg: (w, d) => R(0, 0, w, d) + `<path d="M0,${d / 2} H${w}"/>` + Array.from({ length: Math.floor(w / 12) }, (_, i) => `<path d="M${i * 12 + 4},${d / 2 + 8} L${i * 12 + 12},${d / 2 - 8}"/>`).join('') },
  sofa3:    { name: 'ספה תלת', cat: 'סלון', w: 240, d: 80, h: 80, c3: 0x9c8f80,
    svg: (w, d) => R(0, 0, w, d) + R(0, 0, w, 13) + R(0, 0, 8, d) + R(w - 8, 0, 8, d) + `<path d="M${8 + (w - 16) / 3},13 V${d} M${8 + 2 * (w - 16) / 3},13 V${d}"/>` },
  armchair: { name: 'כורסה', cat: 'סלון', w: 67, d: 55, h: 80, c3: 0x9c8f80,
    svg: (w, d) => R(6, 0, w - 12, d) + R(6, 0, w - 12, 8) + R(0, 8, 6, d - 14) + R(w - 6, 8, 6, d - 14) },
  armchairR:{ name: 'כורסה מעוגלת', cat: 'סלון', w: 85, d: 80, h: 78, c3: 0x9c8f80,
    svg: (w, d) => `<path d="M3,0 H${w - 3} Q${w},0 ${w},3 V${d - 25} A25,25 0 0 1 ${w - 25},${d} H25 A25,25 0 0 1 0,${d - 25} V3 Q0,0 3,0 Z M16,8 V${d - 24} A8,8 0 0 0 24,${d - 16} H${w - 24} A8,8 0 0 0 ${w - 16},${d - 24} V8 Z"/>` },
  plant:    { name: 'עציץ / צמח', cat: 'סלון', w: 55, d: 55, h: 120, c3: 0x5c8a5a, round: true,
    svg: (w, d) => `<circle cx="${w / 2}" cy="${d / 2}" r="${Math.min(w, d) / 2}"/><circle cx="${w / 2}" cy="${d / 2}" r="${Math.min(w, d) / 5}"/>` + [0, 60, 120].map(a => `<line x1="${w / 2 - Math.cos(a * Math.PI / 180) * w / 2}" y1="${d / 2 - Math.sin(a * Math.PI / 180) * d / 2}" x2="${w / 2 + Math.cos(a * Math.PI / 180) * w / 2}" y2="${d / 2 + Math.sin(a * Math.PI / 180) * d / 2}"/>`).join('') },
  pouf:     { name: 'כיסא / פוף', cat: 'סלון', w: 50, d: 53, h: 45, c3: 0xa89a89,
    svg: (w, d) => R(0, 0, w, d - 8, 5) + R(0, d - 7, w, 7, 2) },
  coffee:   { name: 'שולחן קפה', cat: 'סלון', w: 50, d: 80, h: 40, c3: 0x8a6d55, svg: (w, d) => R(0, 0, w, d) },
  tvunit:   { name: 'מזנון / יחידת טלוויזיה', cat: 'סלון', w: 180, d: 45, h: 50, c3: 0x8a6d55, svg: (w, d) => R(0, 0, w, d) + `<path d="M${w / 3},0 V${d} M${2 * w / 3},0 V${d}"/>` },
  dining6:  { name: 'שולחן אוכל + 6 כיסאות', cat: 'אוכל', w: 270, d: 100, h: 75, c3: 0x8a6d55, chairs: 6,
    svg: (w, d) => R(0, 0, w, d) + [0, 1, 2].map(i => { const cx = 10 + 67 / 2 + i * (67 + 24.5) * (w - 20) / 250; return chairSvg(cx, 0, false) + chairSvg(cx, d, true); }).join('') },
  dining4sq:{ name: 'שולחן מרובע + 4 כיסאות', cat: 'אוכל', w: 120, d: 120, h: 75, c3: 0x8a6d55, chairs: 4,
    svg: (w, d) => R(0, 0, w, d) + chairSvg(w / 2, 0, false) + chairSvg(w / 2, d, true) + chairSvgSide(0, d / 2, false) + chairSvgSide(w, d / 2, true) },
  dining4r: { name: 'שולחן עגול + 4 כיסאות', cat: 'אוכל', w: 150, d: 150, h: 75, c3: 0x8a6d55, chairs: 4, round: true,
    svg: (w, d) => `<circle cx="${w / 2}" cy="${d / 2}" r="${w / 2}"/>` + chairSvg(w / 2, 0, false) + chairSvg(w / 2, d, true) + chairSvgSide(0, d / 2, false) + chairSvgSide(w, d / 2, true) },
  counter:  { name: 'משטח מטבח (ארון תחתון)', cat: 'מטבח', w: 240, d: 60, h: 90, c3: 0xd9d4cc,
    svg: (w, d) => { const n = Math.max(1, Math.round(w / 60)); return R(0, 0, w, d) + Array.from({ length: n }, (_, i) => { const x0 = i * w / n, x1 = (i + 1) * w / n; return `<path d="M${x0},0 L${x1},${d} M${x1},0 L${x0},${d}"/>`; }).join(''); } },
  island:   { name: 'אי מטבח', cat: 'מטבח', w: 180, d: 90, h: 90, c3: 0xd9d4cc, svg: (w, d) => R(0, 0, w, d) + `<path d="M0,60 H${w}" stroke-dasharray="4 3"/>` },
  fridge:   { name: 'מקרר', cat: 'מטבח', w: 70, d: 70, h: 185, c3: 0xdedede, svg: (w, d) => R(0, 0, w, d) + `<path d="M0,0 L${w},${d} M${w},0 L0,${d}"/>` + `<text x="${w / 2}" y="${d / 2 + 4}" font-size="11" text-anchor="middle" stroke="none" fill="#2f2a26">מקרר</text>` },
  sinkR:    { name: 'כיור עגול', cat: 'רחצה', w: 35, d: 35, h: 85, c3: 0xf4f4f2, round: true,
    svg: (w, d) => `<circle cx="${w / 2}" cy="${d / 2}" r="${w / 2}"/><circle cx="${w / 2}" cy="${d / 2}" r="${w / 2 - 3}"/><circle cx="${w / 2}" cy="${d / 2}" r="2"/>` },
  sinkRect: { name: 'כיור מלבני', cat: 'רחצה', w: 60, d: 40, h: 85, c3: 0xf4f4f2,
    svg: (w, d) => R(0, 0, w, d, 8) + R(w / 2 - 3, -2, 6, 12) + `<circle cx="${w / 2}" cy="${d * .55}" r="2.5"/>` },
  shower:   { name: 'מגש מקלחת', cat: 'רחצה', w: 80, d: 80, h: 5, c3: 0xf4f4f2,
    svg: (w, d) => R(0, 0, w, d) + R(5, 5, w - 10, d - 10, 10) + `<circle cx="${w * .2}" cy="${d * .8}" r="2.5"/><path d="M${w * .28},${d * .72} L${w * .5},${d * .5}"/>` },
  bath:     { name: 'אמבטיה', cat: 'רחצה', w: 180, d: 60, h: 55, c3: 0xf4f4f2,
    svg: (w, d) => R(0, 0, w, d) + R(6, 6, w - 12, d - 12, 22) + `<circle cx="${w - 22}" cy="${d / 2}" r="2.5"/>` },
  toilet:   { name: 'אסלה', cat: 'רחצה', w: 40, d: 60, h: 40, c3: 0xf4f4f2,
    svg: (w, d) => R(0, 0, w, 5) + `<path d="M3,5 V${d - 22} A${w / 2 - 3},22 0 0 0 ${w - 3},${d - 22} V5"/><ellipse cx="${w / 2}" cy="${d * .45}" rx="${w / 2 - 7}" ry="${d * .27}"/>` }
};
function chairSvg(cx, y, front) { // כיסא עם משענת, מתחת לשולחן בקו מקווקו
  const cw = 50, cd = 45, dir = front ? 1 : -1, y0 = front ? y - 18 : y - cd + 18;
  return `<g stroke-dasharray="3 2">${R(cx - cw / 2, y0, cw, cd, 3)}</g>` + R(cx - cw / 2, front ? y0 + cd : y0 - 7, cw, 7);
}
function chairSvgSide(x, cy, right) {
  const cw = 45, cd = 50, x0 = right ? x - 18 : x - cw + 18;
  return `<g stroke-dasharray="3 2">${R(x0, cy - cd / 2, cw, cd, 3)}</g>` + R(right ? x0 + cw : x0 - 7, cy - cd / 2, 7, cd);
}
// 📐 כללי השרטוט נקראים תמיד מספר הכללים (לשונית "כללים") — שינוי שם חל כאן מיד
// עובי תקני: מצמידים לערך הקרוב ברשימה (10/15/20/25/30). ב-1:50: עובי ÷ 5 = מספר השנתות בסרגל
function thickStd() { const a = (PR().thick || [10, 15, 20, 25, 30]).map(Number).filter(v => v > 0).sort((p, q) => p - q); return a.length ? a : [10, 15, 20, 25, 30]; }
// כמה ס"מ כל פס בסרגל בקנה המידה הנוכחי (ברירת מחדל: 1:50 → 5)
function scaleTick(sc) { sc = sc || AID().scale || 50; const t = PR().ticks || {}; return +t[sc] || Math.max(1, Math.round(sc / 10)); }
function snapThick(cm) { const a = thickStd(); return a.reduce((p, q) => Math.abs(q - cm) < Math.abs(p - cm) ? q : p); }
function PR() {
  const base = window.PLAN_RULES, c = (typeof S !== 'undefined' && S.custom && S.custom.plan) || {};
  const walls = {}; for (const k of Object.keys(base.walls)) walls[k] = { ...base.walls[k], ...((c.walls || {})[k] || {}) };
  return { walls, furn: { ...base.furn, ...(c.furn || {}) }, open: { ...base.open, ...(c.open || {}) }, thick: c.thick || base.thick, ticks: { ...(base.ticks || {}), ...(c.ticks || {}) },
    infra: Object.fromEntries(Object.keys(base.infra || {}).map(k => [k, { ...base.infra[k], ...((c.infra || {})[k] || {}) }])), plumb: { ...(base.plumb || {}), ...(c.plumb || {}) } };
}
const WR = (w) => PR().walls[w.type || 'unknown'] || PR().walls.unknown;
// כללי מרווח לריהוט — המספרים מספר הכללים
const rg = (a, b) => b > 0 ? `${a}–${b}` : `${a}`; // טווח לתצוגה
const FURN_RULES = new Proxy({}, { get(_, k) { const f = PR().furn; return ({
  bed2: { side: f.bedSide, sideMax: f.bedSideMax, front: f.bedFront, frontMax: f.bedFrontMax, msg: `בין מיטה לקיר ${rg(f.bedSide, f.bedSideMax)} ס"מ; מול המיטה ${rg(f.bedFront, f.bedFrontMax)} ס"מ.` },
  bed1: { side: f.bedSide, sideMax: f.bedSideMax, anySide: true, front: f.bedFront, frontMax: f.bedFrontMax, msg: `מיטת יחיד יכולה להיצמד לקיר מצד אחד; בצד הפתוח ${rg(f.bedSide, f.bedSideMax)} ס"מ, מול המיטה ${rg(f.bedFront, f.bedFrontMax)}.` },
  dining6: { all: f.dining, maxAll: f.diningMax, corners: true, msg: `${rg(f.dining, f.diningMax)} ס"מ בין השולחן לקיר.` }, dining4sq: { all: f.dining, maxAll: f.diningMax, corners: true, msg: `${rg(f.dining, f.diningMax)} ס"מ בין השולחן לקיר (גם מהשפיץ/הפינה לקיר).` },
  dining4r: { all: f.dining, maxAll: f.diningMax, corners: true, msg: `${rg(f.dining, f.diningMax)} ס"מ בין השולחן לקיר.` }, island: { all: f.island, maxAll: f.islandMax, msg: `מרווח סביב אי ${rg(f.island, f.islandMax)} ס"מ.` },
  wardrobe: { front: f.wardrobeFront, frontMax: f.wardrobeFrontMax, msg: `צריך מקום לפתיחת דלתות הארון מלפנים: ${rg(f.wardrobeFront, f.wardrobeFrontMax)} ס"מ.` }
})[k]; } });

const P = {
  p: null, plan: null, svg: null, g: null, tool: 'select', sel: null,
  view: { s: 0.5, tx: 40, ty: 40 }, showOriginal: false, chain: null, cursor: null,
  pointers: new Map(), gesture: null, calib: null, bgImgEl: null
};

function ensurePlan(p) {
  if (!p.plan) p.plan = { walls: [], openings: [], height: 280, bg: null, original: null };
  // ניקוי קירות פגומים (בלי קואורדינטות) שנוצרו בתקלה בגרסה 0.9.4
  const okW = (w) => [w.x1, w.y1, w.x2, w.y2].every(Number.isFinite);
  if (p.plan.walls.some(w => !okW(w))) { p.plan.walls = p.plan.walls.filter(okW); const ids = new Set(p.plan.walls.map(w => w.id)); p.plan.openings = (p.plan.openings || []).filter(o => ids.has(o.wallId)); }
  if (!p.plan.furniture) p.plan.furniture = [];
  return p.plan;
}
const cur = () => (P.showOriginal && P.plan.original) ? P.plan.original : P.plan;
const len = (w) => Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
const fmt = (n) => Math.round(n);

// ---------------- כללים ----------------
const LVL_MSG = { red: 'אסור לפי ספר הכללים', orange: 'לפי ספר הכללים — מותר עם אזהרה' };
function ruleOf(level, msg) { return level === 'green' || !level ? null : { level, msg }; }
function openingRule(w, kind) {
  const n = kind === 'door' ? 'דלת' : 'חלון', r = WR(w), nm = r.name;
  if (w.type === 'mamad') {
    const cnt = (P.plan?.openings || []).filter(o => o.wallId === w.id && o.kind === kind).length, max = kind === 'door' ? r.maxDoors : r.maxWindows;
    if (cnt >= max) return ruleOf(r.extra, r.extra === 'red' ? `בקיר הממ"ד הזה כבר יש ${cnt} ${kind === 'door' ? 'דלתות' : 'חלונות'} (המקסימום בספר הכללים: ${max}). אסור להוסיף עוד.` : `מעבר למקסימום שבספר הכללים (${max}). להוסיף בכל זאת?`);
    return ruleOf(r.open, r.open === 'red' ? `ספר הכללים אוסר פתחים בקיר ממ"ד.` : `מסמנים ${n} בקיר ממ"ד (פתח מקורי — דלת/חלון הדף)? אסור לפרוץ, להרחיב או להזיז אותם.`);
  }
  return ruleOf(r.open, r.open === 'red' ? `ספר הכללים אוסר פתיחת ${n} ב${nm}.` : `זה ${nm}. ${w.type === 'bearing' ? 'פריצה מחייבת אישור קונסטרוקטור.' : w.type === 'exterior' ? 'שינוי בחזית דורש היתר.' : 'כדאי לבדוק עם קונסטרוקטור.'} להוסיף ${n} לסקיצה בכל זאת?`);
}
// כללי "שינוי/הריסה" חלים על קירות קיימים באמת — כלומר כשנשמר "מצב קיים" והקיר הוא חלק ממנו.
// בזמן שמשרטטים את הדירה (לפני "מצב קיים") זה תיקון שרטוט, ומותר ליישר / לקצר / למחוק גם ממ"ד.
const isExisting = (w) => !!(P.plan?.original && P.plan.original.walls.some(o => o.id === w.id));
function deleteRule(w) { if (!isExisting(w)) return null; const r = WR(w); return ruleOf(r.remove, r.remove === 'red' ? `ספר הכללים אוסר להרוס ${r.name}.` : `זה ${r.name}. הריסה מחייבת בדיקה${w.type === 'bearing' ? ' של קונסטרוקטור והיתר' : ''}. למחוק מהסקיצה בכל זאת?`); }
function changeRule(w) { if (!isExisting(w)) return null; const r = WR(w); return ruleOf(r.change, r.change === 'red' ? `ספר הכללים אוסר להזיז או לשנות ${r.name}.` : `⚠️ ${r.name} — שינוי מחייב בדיקה של איש מקצוע.`); }
function checkRule(r) {
  if (!r) return true;
  if (r.level === 'red') { alertBox(r); return false; }
  return confirm('⚠️ ' + r.msg);
}
function alertBox(r) {
  modal('⛔ פעולה אסורה', `<div class="rule red"><span class="dot red"></span><div><b>${esc(r.msg)}</b></div></div>
    <div class="muted" style="margin-top:8px">הכלל מופיע ב"ספר הכללים". האפליקציה היא כלי עזר, ואיש מקצוע מוסמך הוא שמחליט.</div>`);
}
function openingIssues(o, w) {
  const out = [];
  if (o.kind === 'door' && o.width < 70) out.push({ level: 'red', msg: 'פתח דלת צר מ-70 ס"מ — קטן מהמינימום לכל חדר.' });
  else if (o.kind === 'door' && o.width < 90) out.push({ level: 'green', msg: 'מינימום פתח: כניסה 90, חדרי שינה וחדרים 80, שירותים/אמבטיה 70. גובה דלת 210.' });
  const L = len(w);
  if (o.pos - o.width / 2 < 0 || o.pos + o.width / 2 > L) out.push({ level: 'red', msg: 'הפתח יוצא מגבולות הקיר.' });
  for (const x of P.plan.openings) if (x !== o && x.wallId === o.wallId && Math.abs(x.pos - o.pos) < (x.width + o.width) / 2) out.push({ level: 'orange', msg: 'הפתח חופף לפתח אחר באותו קיר.' });
  return out;
}

// ---------------- גאומטריה ----------------
function toWorld(cx, cy) { const r = P.svg.getBoundingClientRect(); return { x: (cx - r.left - P.view.tx) / P.view.s, y: (cy - r.top - P.view.ty) / P.view.s }; }
function projOnWall(w, pt) {
  const dx = w.x2 - w.x1, dy = w.y2 - w.y1, L2 = dx * dx + dy * dy || 1;
  let t = ((pt.x - w.x1) * dx + (pt.y - w.y1) * dy) / L2; t = Math.max(0, Math.min(1, t));
  const x = w.x1 + t * dx, y = w.y1 + t * dy;
  return { t, x, y, d: Math.hypot(pt.x - x, pt.y - y), pos: t * Math.sqrt(L2) };
}
function hitWall(pt, walls = cur().walls) {
  let best = null;
  for (const w of walls) { const pr = projOnWall(w, pt); const tol = (w.thick || 10) / 2 + 14 / P.view.s; if (pr.d < tol && (!best || pr.d < best.d)) best = { w, ...pr }; }
  return best;
}
function hitOpening(pt) {
  const pl = cur();
  for (const o of pl.openings) {
    const w = pl.walls.find(x => x.id === o.wallId); if (!w) continue;
    const pr = projOnWall(w, pt); if (pr.d < (w.thick / 2 + 14 / P.view.s) && Math.abs(pr.pos - o.pos) < o.width / 2) return o;
  }
  return null;
}
const AID = () => { const st = (typeof S !== 'undefined' && S.settings) || {}; return { step: [2, 5].includes(st.planStep) ? st.planStep : (st.planScale === 20 ? 2 : 5), rulers: st.planRulers !== false, loupe: st.planLoupe !== false, pro: !!st.planPro, scale: st.planScale || 0 }; };
function snap(pt, from, skip) {
  const tol = 16 / P.view.s, STEP = AID().step;
  for (const w of P.plan.walls) if (w !== skip) for (const e of [[w.x1, w.y1], [w.x2, w.y2]]) if (Math.hypot(pt.x - e[0], pt.y - e[1]) < tol) return { x: e[0], y: e[1], snapped: true };
  let x = Math.round(pt.x / STEP) * STEP, y = Math.round(pt.y / STEP) * STEP;
  if (from) {
    const dx = x - from.x, dy = y - from.y;
    if (Math.abs(dy) < Math.abs(dx) * 0.2) y = from.y; else if (Math.abs(dx) < Math.abs(dy) * 0.2) x = from.x;
  }
  return { x, y };
}
function wallPoly(w) {
  const L = len(w) || 1, nx = -(w.y2 - w.y1) / L * w.thick / 2, ny = (w.x2 - w.x1) / L * w.thick / 2;
  return [[w.x1 + nx, w.y1 + ny], [w.x2 + nx, w.y2 + ny], [w.x2 - nx, w.y2 - ny], [w.x1 - nx, w.y1 - ny]];
}
function along(w, d) { const L = len(w) || 1; return { x: w.x1 + (w.x2 - w.x1) * d / L, y: w.y1 + (w.y2 - w.y1) * d / L, ux: (w.x2 - w.x1) / L, uy: (w.y2 - w.y1) / L }; }

// ---------------- ציור SVG ----------------
function planSVG(pl, opts = {}) {
  const s = opts.forPrint ? 1 : P.view.s;
  const parts = [];
  const orig = opts.diff ? P.plan.original : null;
  const origIds = orig ? new Set([...orig.walls.map(w => w.id), ...orig.openings.map(o => o.id)]) : null;
  const curIds = orig ? new Set([...pl.walls.map(w => w.id), ...pl.openings.map(o => o.id)]) : null;
  if (orig) for (const w of orig.walls) if (!curIds.has(w.id)) parts.push(`<polygon points="${wallPoly(w).join(' ')}" fill="none" stroke="#c0392b" stroke-width="${2 / s}" stroke-dasharray="${8 / s} ${5 / s}"/>`);
  for (const w of pl.walls) {
    const isSel = P.sel?.kind === 'wall' && P.sel.id === w.id && !opts.forPrint;
    const isNew = orig && !origIds.has(w.id);
    const pro = AID().pro, fill = pro ? (w.type === 'mamad' ? 'url(#hatchMamad)' : w.type === 'interior' ? '#a9a9a9' : '#7d7d7d') : (WALL_TYPES[w.type] || WALL_TYPES.interior).fill;
    parts.push(`<polygon data-w="${w.id}" points="${wallPoly(w).join(' ')}" fill="${fill}" stroke="${isSel ? '#a86b4a' : isNew ? '#2e8b57' : '#2f2a26'}" stroke-width="${(isSel || isNew ? 3 : 1) / s}"/>`);
  }
  for (const o of pl.openings) {
    const w = pl.walls.find(x => x.id === o.wallId); if (!w) continue;
    const a = along(w, o.pos - o.width / 2), b = along(w, o.pos + o.width / 2);
    const nx = -a.uy * w.thick / 2, ny = a.ux * w.thick / 2;
    const isSel = P.sel?.kind === 'opening' && P.sel.id === o.id && !opts.forPrint;
    const isNew = orig && !origIds.has(o.id);
    const col = isSel ? '#a86b4a' : isNew ? '#2e8b57' : '#2f2a26';
    parts.push(`<polygon points="${a.x + nx * 1.05},${a.y + ny * 1.05} ${b.x + nx * 1.05},${b.y + ny * 1.05} ${b.x - nx * 1.05},${b.y - ny * 1.05} ${a.x - nx * 1.05},${a.y - ny * 1.05}" fill="#fff" stroke="none"/>`);
    const st = o.style || (o.kind === 'door' ? 'swing' : 'casement');
    const sw = 1 / s, ln = (x1, y1, x2, y2, w = 1.5, dash = '') => parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${w * sw}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`);
    const arc = (hx, hy, r, tx, ty, ex, ey, sweep) => parts.push(`<path d="M${tx},${ty} A${r},${r} 0 0,${sweep} ${ex},${ey}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-dasharray="${4 * sw} ${3 * sw}"/>`);
    const leaf = (hx, hy, ux, uy, W, flipSide) => { // כנף על ציר בנקודה h, נפתחת לכיוון u לאורך W
      const f = flipSide ? -1 : 1, px = -a.uy * f, py = a.ux * f;
      const bx = hx + px * w.thick / 2, by = hy + py * w.thick / 2, tx = bx + px * W, ty = by + py * W, ex = bx + ux * W, ey = by + uy * W;
      ln(bx, by, tx, ty, 2); arc(bx, by, W, tx, ty, ex, ey, (px * uy - py * ux) > 0 ? 1 : 0);
    };
    if (o.kind === 'door' && st !== 'open') {
      if (st === 'double') { leaf(a.x, a.y, a.ux, a.uy, o.width / 2, o.flip); leaf(b.x, b.y, -a.ux, -a.uy, o.width / 2, o.flip); }
      else if (st === 'sliding') { const off = w.thick / 2 + 4; const f = o.flip ? -1 : 1; ln(a.x - a.uy * off * f, a.y + a.ux * off * f, b.x + a.ux * o.width * 0.9 - a.uy * off * f, b.y + a.uy * o.width * 0.9 + a.ux * off * f, 3); ln(a.x, a.y, b.x, b.y, 1, `${4 * sw} ${3 * sw}`); }
      else if (st === 'pocket') { ln(a.x, a.y, b.x, b.y, 3); ln(b.x, b.y, b.x + a.ux * o.width, b.y + a.uy * o.width, 1.5, `${4 * sw} ${3 * sw}`); }
      else if (st === 'accordion') { const n = Math.max(2, Math.round(o.width / 25)), seg = o.width / n, f = o.flip ? -1 : 1; let pts = []; for (let i = 0; i <= n; i++) { const d = i * seg, z = (i % 2 ? 1 : 0) * seg * 0.6 * f; pts.push(`${a.x + a.ux * d - a.uy * (w.thick / 2 + z) * f},${a.y + a.uy * d + a.ux * (w.thick / 2 + z) * f}`); } parts.push(`<polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="${1.5 * sw}"/>`); }
      else if (st === 'pivot') { const c = along(w, o.pos - o.width / 2 + o.width * 0.15), L2 = o.width * 0.85, ang = Math.PI / 3 * (o.flip ? -1 : 1), cs = Math.cos(ang), sn = Math.sin(ang); const dx = a.ux * cs - a.uy * sn, dy = a.ux * sn + a.uy * cs; ln(c.x - dx * o.width * 0.15, c.y - dy * o.width * 0.15, c.x + dx * L2, c.y + dy * L2, 3); parts.push(`<circle cx="${c.x}" cy="${c.y}" r="${3 * sw}" fill="${col}"/>`); }
      else leaf(a.x, a.y, a.ux, a.uy, o.width, o.flip);
    } else {
      if (st === 'fixed') { ln(a.x, a.y, b.x, b.y, 1.5); ln(a.x + nx * .9, a.y + ny * .9, b.x + nx * .9, b.y + ny * .9, 1); ln(a.x - nx * .9, a.y - ny * .9, b.x - nx * .9, b.y - ny * .9, 1); }
      else if (st === 'sliding') { const m = along(w, o.pos); ln(a.x + nx * .3, a.y + ny * .3, m.x + a.ux * 5 + nx * .3, m.y + a.uy * 5 + ny * .3, 2.5); ln(m.x - a.ux * 5 - nx * .3, m.y - a.uy * 5 - ny * .3, b.x - nx * .3, b.y - ny * .3, 2.5); ln(a.x + nx * .9, a.y + ny * .9, b.x + nx * .9, b.y + ny * .9, 1); ln(a.x - nx * .9, a.y - ny * .9, b.x - nx * .9, b.y - ny * .9, 1); }
      else for (const k of [-0.5, 0, 0.5]) ln(a.x + nx * k * 1.8, a.y + ny * k * 1.8, b.x + nx * k * 1.8, b.y + ny * k * 1.8, k === 0 ? 1 : 1.5);
    }
  }
  if (orig) for (const o of orig.openings) if (!curIds.has(o.id)) {
    const w = orig.walls.find(x => x.id === o.wallId); if (!w) continue;
    const a = along(w, o.pos - o.width / 2), b = along(w, o.pos + o.width / 2);
    parts.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#c0392b" stroke-width="${4 / s}" stroke-dasharray="${6 / s} ${4 / s}"/>`);
  }
  for (const f of (pl.furniture || [])) {
    const def = FURN[f.type]; if (!def) continue;
    const isSel = P.sel?.kind === 'furn' && P.sel.id === f.id && !opts.forPrint;
    parts.push(`<g transform="translate(${f.x},${f.y}) rotate(${f.rot || 0}) translate(${-f.w / 2},${-f.d / 2})" fill="${isSel ? '#fbe9dc' : '#fff'}" fill-opacity="${isSel ? 1 : .85}" stroke="${isSel ? '#a86b4a' : '#4a433d'}" stroke-width="${(isSel ? 2.5 : 1) / s}" vector-effect="non-scaling-stroke">${def.svg(f.w, f.d)}</g>`);
  }
  const ccx = pl.walls.reduce((t, w) => t + w.x1 + w.x2, 0) / (2 * pl.walls.length || 1), ccy = pl.walls.reduce((t, w) => t + w.y1 + w.y2, 0) / (2 * pl.walls.length || 1);
  if (opts.dims !== false && AID().pro) for (const w of pl.walls) { // קווי מידה אדריכליים: קו מקביל (בצד החיצוני), סימוני קצה אלכסוניים, מידה ועובי
    const L = len(w); if (L < 20) continue; const m = along(w, 0); let nx = -m.uy, ny = m.ux;
    if (nx * ((w.x1 + w.x2) / 2 - ccx) + ny * ((w.y1 + w.y2) / 2 - ccy) < 0) { nx = -nx; ny = -ny; }
    const off = w.thick / 2 + 22 / s;
    const ax = w.x1 + nx * off, ay = w.y1 + ny * off, bx = w.x2 + nx * off, by = w.y2 + ny * off, sw = 1 / s, tk = 5 / s;
    parts.push(`<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="#333" stroke-width="${sw}"/>`);
    for (const [px, py] of [[ax, ay], [bx, by]]) parts.push(`<line x1="${px - (m.ux + nx) * tk}" y1="${py - (m.uy + ny) * tk}" x2="${px + (m.ux + nx) * tk}" y2="${py + (m.uy + ny) * tk}" stroke="#333" stroke-width="${1.6 * sw}"/>`, `<line x1="${px - nx * off * 0.85}" y1="${py - ny * off * 0.85}" x2="${px + nx * 4 / s}" y2="${py + ny * 4 / s}" stroke="#777" stroke-width="${0.7 * sw}"/>`);
    const tx = (ax + bx) / 2 + nx * 8 / s, ty = (ay + by) / 2 + ny * 8 / s; let ang = Math.atan2(m.uy, m.ux) * 180 / Math.PI; if (ang > 90 || ang < -90) ang += 180;
    parts.push(`<text x="${tx}" y="${ty}" font-size="${11 / s}" text-anchor="middle" dominant-baseline="middle" transform="rotate(${ang} ${tx} ${ty})" fill="#222">${fmt(L)}</text>`);
    if (L > 60) { const q = along(w, Math.min(30 / s + 10, L / 4)); parts.push(`<text x="${q.x}" y="${q.y}" font-size="${8.5 / s}" text-anchor="middle" dominant-baseline="middle" transform="rotate(${ang} ${q.x} ${q.y})" fill="#fff">${fmt(w.thick)}</text>`); }
  }
  else if (opts.dims !== false) for (const w of pl.walls) {
    const L = len(w); if (L < 20) continue;
    const m = along(w, L / 2), off = w.thick / 2 + 14 / s;
    const tx = m.x - m.uy * off, ty = m.y + m.ux * off;
    let ang = Math.atan2(m.uy, m.ux) * 180 / Math.PI; if (ang > 90 || ang < -90) ang += 180;
    parts.push(`<text x="${tx}" y="${ty}" font-size="${12 / s}" text-anchor="middle" dominant-baseline="middle" transform="rotate(${ang} ${tx} ${ty})" fill="#5a524b" stroke="#fff" stroke-width="${3 / s}" paint-order="stroke">${fmt(L)}</text>`);
  }
  parts.push(infraSVG(pl, s)); parts.push(roomsSVG(pl, s));
  return parts.join('');
}
const DEFS = `<defs><pattern id="hatchMamad" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(45)"><rect width="8" height="8" fill="#5c5c5c"/><line x1="0" y1="0" x2="0" y2="8" stroke="#d0d0d0" stroke-width="2"/></pattern>
  <pattern id="hBearing" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#8d847b"/><line x1="0" y1="0" x2="0" y2="8" stroke="#2f2a26" stroke-width="3"/></pattern>
  <pattern id="hMamad" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#d98b7e"/><line x1="0" y1="0" x2="0" y2="8" stroke="#8e2b1f" stroke-width="3"/><line x1="4" y1="0" x2="4" y2="8" stroke="#8e2b1f" stroke-width="1"/></pattern>
  <pattern id="hUnknown" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#e8d9a0"/><line x1="0" y1="0" x2="0" y2="10" stroke="#b89b2f" stroke-width="4"/></pattern>
</defs>`;

function draw() {
  if (!P.svg) return;
  const eh = document.getElementById('emptyHint'); if (eh && (P.plan.walls.length || P.chain || P.tool !== 'select')) { eh.remove(); P.hintClosed = true; }
  const pl = cur(), s = P.view.s;
  const bg = P.plan.bg && P.bgImgEl ? `<image href="${P.bgImgEl}" x="${P.plan.bg.x || 0}" y="${P.plan.bg.y || 0}" width="${P.plan.bg.w * P.plan.bg.scale}" height="${P.plan.bg.h * P.plan.bg.scale}" opacity="${P.plan.bg.opacity ?? 0.5}" preserveAspectRatio="none"/>` : '';
  // רשת
  const r = P.svg.getBoundingClientRect();
  const x0 = -P.view.tx / s, y0 = -P.view.ty / s, x1 = x0 + r.width / s, y1 = y0 + r.height / s;
  const step = s > 0.8 ? 50 : s > 0.3 ? 100 : 500; let grid = '';
  for (let x = Math.floor(x0 / step) * step; x < x1; x += step) grid += `<line x1="${x}" y1="${y0}" x2="${x}" y2="${y1}" stroke="${x % 500 === 0 ? '#ddd3c6' : '#ece5dc'}" stroke-width="${1 / s}"/>`;
  for (let y = Math.floor(y0 / step) * step; y < y1; y += step) grid += `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="${y % 500 === 0 ? '#ddd3c6' : '#ece5dc'}" stroke-width="${1 / s}"/>`;
  let extra = '';
  if (P.chain && P.cursor) {
    const a = P.chain, b = P.cursor, L = Math.hypot(b.x - a.x, b.y - a.y);
    extra += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#a86b4a" stroke-width="${WALL_TYPES[P.wallType].thick}" stroke-opacity=".5"/>
      <text x="${(a.x + b.x) / 2}" y="${(a.y + b.y) / 2 - 18 / s}" font-size="${15 / s}" text-anchor="middle" fill="#a86b4a" stroke="#fff" stroke-width="${4 / s}" paint-order="stroke" font-weight="700">${fmt(L)} ס"מ</text>`;
  }
  if (P.cursor && (P.tool === 'wall' || P.tool === 'calib')) extra += `<circle cx="${P.cursor.x}" cy="${P.cursor.y}" r="${6 / s}" fill="${P.cursor.snapped ? '#2e8b57' : '#a86b4a'}"/>`;
  const sw = selWall();
  if (sw) {
    const mx = (sw.x1 + sw.x2) / 2, my = (sw.y1 + sw.y2) / 2;
    for (const [x, y] of [[sw.x1, sw.y1], [sw.x2, sw.y2]]) extra += `<circle cx="${x}" cy="${y}" r="${11 / s}" fill="#fff" stroke="#a86b4a" stroke-width="${3 / s}"/>`;
    extra += `<circle cx="${mx}" cy="${my}" r="${13 / s}" fill="#a86b4a" stroke="#fff" stroke-width="${2 / s}"/><text x="${mx}" y="${my}" font-size="${15 / s}" text-anchor="middle" dominant-baseline="central" fill="#fff">✥</text>`;
    if (P.gesture?.type === 'wend' || P.gesture?.type === 'wmove') extra += `<text x="${mx}" y="${my - 26 / s}" font-size="${16 / s}" text-anchor="middle" fill="#a86b4a" stroke="#fff" stroke-width="${4 / s}" paint-order="stroke" font-weight="700">${fmt(len(sw))} ס"מ</text>`;
  }
  const sf = selFurn();
  if (sf) { // ידית סיבוב + מסגרת + מרחקים לקירות בזמן גרירה
    const a = (sf.rot || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), hd = sf.d / 2 + 34 / s;
    const hx = sf.x + hd * sa, hy = sf.y - hd * ca, ex = sf.x + (sf.d / 2) * sa, ey = sf.y - (sf.d / 2) * ca;
    extra += `<line x1="${ex}" y1="${ey}" x2="${hx}" y2="${hy}" stroke="#a86b4a" stroke-width="${2 / s}" stroke-dasharray="${4 / s} ${3 / s}"/>
      <circle cx="${hx}" cy="${hy}" r="${13 / s}" fill="#a86b4a" stroke="#fff" stroke-width="${2 / s}"/>
      <text x="${hx}" y="${hy}" font-size="${14 / s}" text-anchor="middle" dominant-baseline="central" fill="#fff">⟳</text>`;
    if (P.gesture?.type === 'rot') extra += `<text x="${sf.x}" y="${sf.y}" font-size="${18 / s}" text-anchor="middle" dominant-baseline="central" fill="#a86b4a" stroke="#fff" stroke-width="${4 / s}" paint-order="stroke" font-weight="700">${Math.round(sf.rot || 0)}°</text>`;
    if (P.gesture?.type === 'drag' || P.gesture?.type === 'rot' || P.nudging) {
      const cl = clearances(sf, pl);
      for (const [k, dx, dy, half] of [['front', 0, 1, sf.d / 2], ['back', 0, -1, sf.d / 2], ['left', -1, 0, sf.w / 2], ['right', 1, 0, sf.w / 2]]) {
        const v = cl[k]; if (!(v < 600)) continue;
        const ox = sf.x + (dx * half) * ca - (dy * half) * sa, oy = sf.y + (dx * half) * sa + (dy * half) * ca;
        const vx = dx * ca - dy * sa, vy = dx * sa + dy * ca, tx = ox + vx * v, ty = oy + vy * v;
        extra += `<line x1="${ox}" y1="${oy}" x2="${tx}" y2="${ty}" stroke="#2e7dd7" stroke-width="${1.5 / s}" stroke-dasharray="${3 / s} ${2 / s}"/>
          <text x="${(ox + tx) / 2}" y="${(oy + ty) / 2}" font-size="${12 / s}" text-anchor="middle" dominant-baseline="central" fill="#2e7dd7" stroke="#fff" stroke-width="${3 / s}" paint-order="stroke" font-weight="700">${Math.round(v)}</text>`;
      }
    }
  }
  if (P.calib?.a) extra += `<circle cx="${P.calib.a.x}" cy="${P.calib.a.y}" r="${6 / s}" fill="#c0392b"/>` + (P.cursor ? `<line x1="${P.calib.a.x}" y1="${P.calib.a.y}" x2="${P.cursor.x}" y2="${P.cursor.y}" stroke="#c0392b" stroke-width="${2 / s}"/>` : '');
  if (P.lasso && P.lasso.length > 1) extra += `<path d="M${P.lasso.map(p => p.x + ',' + p.y).join(' L')}" fill="rgba(168,107,74,.12)" stroke="#a86b4a" stroke-width="${2 / s}" stroke-dasharray="${6 / s} ${4 / s}"/>`;
  const planInner = planSVG(pl, { diff: !P.showOriginal && P.plan.original && P.diffOn });
  let over = '';
  // נקודה פעילה (סמן שרטוט / גרירה) — לסרגלים ולמגדלת
  const act = P.lpt ? toWorld(P.lpt.cx, P.lpt.cy) : (P.cursor && P.gesture?.type === 'draw' ? P.cursor : null);
  const actPt = P.gesture?.type === 'wend' ? { x: P.gesture.w['x' + P.gesture.end], y: P.gesture.w['y' + P.gesture.end] } : P.gesture?.type === 'draw' && P.cursor ? P.cursor : act;
  if (AID().rulers) { // סרגלים בקצה העליון והימני, עם שנתות לפי הזום
    const W = r.width, H = r.height, RS = 20; let tick = [1, 5, 10, 50, 100, 500, 1000, 5000].find(t => t * s >= 46) || 5000, nSub = 5;
    if (AID().scale) { const tk = scaleTick(); // סרגל של קנה מידה: כל פס = tk ס"מ (1:20 → 2, 1:50 → 5), מספר כל 10 פסים
      let m = 1; while (tk * m * s < 3.5 && m < 1000) m *= 2; if (tk * 10 * m * s >= 30) { tick = tk * 10 * m; nSub = 10; } }
    const lab = v => Math.abs(v) >= 100 ? (v / 100).toFixed(tick >= 100 ? 0 : 1).replace(/\.0$/, '') + 'מ' : Math.round(v) + '';
    over += `<rect x="0" y="0" width="${W}" height="${RS}" fill="rgba(255,255,255,.9)"/><rect x="${W - RS}" y="0" width="${RS}" height="${H}" fill="rgba(255,255,255,.9)"/>`;
    for (let v = Math.floor(x0 / tick) * tick; v <= x1; v += tick) { const X = P.view.tx + v * s; for (let k = 1; k < nSub; k++) { const Xs = X + k * tick * s / nSub; over += `<line x1="${Xs}" y1="${RS - (k * 2 === nSub ? 7 : 4)}" x2="${Xs}" y2="${RS}" stroke="#b9ad9f" stroke-width="1"/>`; }
      over += `<line x1="${X}" y1="${RS - 10}" x2="${X}" y2="${RS}" stroke="#6b5f54" stroke-width="1"/><text x="${X + 2}" y="10" font-size="9" fill="#6b5f54">${lab(v)}</text>`; }
    for (let v = Math.floor(y0 / tick) * tick; v <= y1; v += tick) { const Y = P.view.ty + v * s; for (let k = 1; k < nSub; k++) { const Ys = Y + k * tick * s / nSub; over += `<line x1="${W - RS}" y1="${Ys}" x2="${W - RS + (k * 2 === nSub ? 7 : 4)}" y2="${Ys}" stroke="#b9ad9f" stroke-width="1"/>`; }
      over += `<line x1="${W - RS}" y1="${Y}" x2="${W - RS + 10}" y2="${Y}" stroke="#6b5f54" stroke-width="1"/><text x="${W - 2}" y="${Y - 2}" font-size="9" fill="#6b5f54" text-anchor="end">${lab(v)}</text>`; }
    if (actPt) { const X = P.view.tx + actPt.x * s, Y = P.view.ty + actPt.y * s;
      over += `<line x1="${X}" y1="${RS}" x2="${X}" y2="${H}" stroke="#2e7dd7" stroke-width="1" stroke-dasharray="4 3" opacity=".7"/><line x1="0" y1="${Y}" x2="${W - RS}" y2="${Y}" stroke="#2e7dd7" stroke-width="1" stroke-dasharray="4 3" opacity=".7"/>
        <rect x="${X - 2}" y="0" width="4" height="${RS}" fill="#2e7dd7"/><rect x="${W - RS}" y="${Y - 2}" width="${RS}" height="4" fill="#2e7dd7"/>`; }
  }
  if (AID().loupe && actPt && P.lpt) { // 🔍 מגדלת ליד האצבע
    const R = 62, Z = Math.min(16, Math.max(s * 4, 1.2)), px = P.lpt.cx - r.left, py = P.lpt.cy - r.top;
    const cx = Math.max(R + 4, Math.min(r.width - R - 4, px)), cy = py - R - 70 > R ? py - R - 70 : py + R + 70;
    const keep = P.view.s; P.view.s = Z; const inner = planSVG(pl, {}); P.view.s = keep;
    let fine = ''; const fstep = Z > 6 ? 1 : 10; const span = R / Z;
    for (let v = Math.floor((actPt.x - span) / fstep) * fstep; v <= actPt.x + span; v += fstep) fine += `<line x1="${v}" y1="${actPt.y - span}" x2="${v}" y2="${actPt.y + span}" stroke="${v % 10 === 0 ? '#d9cfc3' : '#efe8df'}" stroke-width="${1 / Z}"/>`;
    for (let v = Math.floor((actPt.y - span) / fstep) * fstep; v <= actPt.y + span; v += fstep) fine += `<line x1="${actPt.x - span}" y1="${v}" x2="${actPt.x + span}" y2="${v}" stroke="${v % 10 === 0 ? '#d9cfc3' : '#efe8df'}" stroke-width="${1 / Z}"/>`;
    let info = `${Math.round(actPt.x)} , ${Math.round(actPt.y)}`;
    if (P.chain && P.cursor) info = `${fmt(Math.hypot(P.cursor.x - P.chain.x, P.cursor.y - P.chain.y))} ס"מ`;
    if (P.gesture?.type === 'wend' || P.gesture?.type === 'wmove') info = `${fmt(len(P.gesture.w))} ס"מ`;
    over += `<defs><clipPath id="lpc"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath></defs>
      <g clip-path="url(#lpc)"><rect x="${cx - R}" y="${cy - R}" width="${2 * R}" height="${2 * R}" fill="#fbf8f4"/>
        <g transform="translate(${cx - actPt.x * Z},${cy - actPt.y * Z}) scale(${Z})">${fine}${inner}${P.chain && P.cursor ? `<line x1="${P.chain.x}" y1="${P.chain.y}" x2="${P.cursor.x}" y2="${P.cursor.y}" stroke="#a86b4a" stroke-width="${WALL_TYPES[P.wallType].thick}" stroke-opacity=".55"/><circle cx="${P.cursor.x}" cy="${P.cursor.y}" r="${4 / Z}" fill="${P.cursor.snapped ? '#2e8b57' : '#a86b4a'}"/>` : ''}</g></g>
      <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#a86b4a" stroke-width="3"/>
      <line x1="${cx - 10}" y1="${cy}" x2="${cx + 10}" y2="${cy}" stroke="#c0392b" stroke-width="1.5"/><line x1="${cx}" y1="${cy - 10}" x2="${cx}" y2="${cy + 10}" stroke="#c0392b" stroke-width="1.5"/>
      <rect x="${cx - 46}" y="${cy + R - 6}" width="92" height="20" rx="10" fill="#a86b4a"/><text x="${cx}" y="${cy + R + 8}" font-size="12" fill="#fff" text-anchor="middle" font-weight="700">${info}</text>`;
  }
  over += `<rect x="${r.width - 74}" y="${r.height - 26}" width="66" height="20" rx="10" fill="rgba(255,255,255,.9)" stroke="#d8cfc4"/><text x="${r.width - 41}" y="${r.height - 12}" font-size="11" text-anchor="middle" fill="#5a524b">1:${Math.round(PX_PER_CM / s)}</text>`;
  P.svg.innerHTML = DEFS + `<g transform="translate(${P.view.tx},${P.view.ty}) scale(${s})">${grid}${bg}${planInner}${extra}</g>` + over;
}

// ---------------- מסך העורך ----------------
function open(app, p) {
  if (P.p !== p) { P.hist = null; } P.p = p; P.plan = ensurePlan(p); if (!P.hist) { P.hist = [histSnap()]; P.hi = 0; } P.sel = null; P.chain = null; P.cursor = null; P.calib = null;
  P.wallType = P.wallType || 'interior';
  setHeader('📐 ' + p.name, true);
  app.innerHTML = `
    <style>
      body.planfs #stage{position:fixed!important;inset:0;height:auto!important;z-index:120;border-radius:0!important;border:0!important}
      body.planfs #ptools{position:fixed;top:calc(104px + env(safe-area-inset-top));left:8px;right:8px;z-index:130;max-height:70vh;overflow:auto;box-shadow:0 6px 24px #0005;display:none}
      body.planfs.toolsOpen #ptools{display:block}
      body.planfs #props{position:fixed;bottom:0;left:0;right:0;z-index:130;max-height:50vh;overflow:auto;margin:0!important;display:none}
      body.planfs.propsOpen #props{display:block}
      body.planfs #props .card{margin:0;border-radius:16px 16px 0 0;box-shadow:0 -6px 24px #0004}
      #fsbar{display:none}
      body.planfs #fsbar{display:flex;position:fixed;top:calc(8px + env(safe-area-inset-top));left:8px;right:8px;z-index:131;gap:5px;flex-wrap:wrap;justify-content:center;background:rgba(255,255,255,.94);border-radius:14px;padding:5px;box-shadow:0 2px 10px #0003}
      #fsbar .chip{margin:0}
      body.planfs #stage .zoomcol{top:calc(100px + env(safe-area-inset-top))!important}
      .roundbtn{width:44px;height:44px;border-radius:50%;padding:0;display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 2px 8px #0003}
    </style>
    <div id="fsbar">
      <span class="chip" data-ft="select">👆 בחירה</span><span class="chip" data-ft="pan">✋ גלילה</span><span class="chip" data-ft="wall">🧱 קיר</span>
      <button class="btn sec sm" id="fsUndo">↶</button><button class="btn sec sm" id="fsRedo">↷</button>
      <button class="btn sec sm" id="fsMore">⋯ כל הכלים</button><button class="btn sm" id="fsExit">⛶ יציאה</button></div>
    <div class="card" style="padding:10px" id="ptools">
      <div class="chips" id="tools">
        <span class="chip" data-t="select">👆 בחירה</span><span class="chip" data-t="pan">✋ גלילת מסך</span>
        <span class="chip" data-t="wall">🧱 קיר</span><span class="chip" data-t="door">🚪 דלת</span><span class="chip" data-t="window">🪟 חלון</span><span class="chip" data-t="furn">🛋️ ריהוט</span>
      </div>
      <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;align-items:center">
        <span class="chip" data-t="magic">🪄 יישור קסם</span><span class="chip" data-t="room" id="tRoom">🏷️ חדרים</span><span class="chip" data-t="infra" id="tInfra">⚡ תשתיות</span><span class="chip" id="tAlt">💡 חלופות</span>${P.plan.bg ? '<span class="chip" id="tMarks">🤖 זיהוי סימונים</span>' : ''}
        <span class="chip ${AID().rulers ? 'on' : ''}" id="aRul">📏 סרגלים</span><span class="chip ${AID().loupe ? 'on' : ''}" id="aLoupe">🔍 מגדלת</span><span class="chip ${AID().pro ? 'on' : ''}" id="aPro">📐 סגנון מקצועי</span>
        <select id="aScale" style="padding:5px 8px;width:auto"><option value="0">קנה מידה: חופשי</option>${[20, 50, 100].map(v => `<option value="${v}" ${AID().scale === v ? 'selected' : ''}>1:${v}</option>`).join('')}</select>
        <select id="aStep" style="padding:5px 8px;width:auto">${[2, 5].map(v => `<option value="${v}" ${AID().step === v ? 'selected' : ''}>דיוק ${v} ס"מ${AID().scale && scaleTick() === v ? ' (פס אחד)' : ''}</option>`).join('')}</select></div>
      <div style="display:flex;gap:6px;margin-top:8px"><button class="btn sec sm" id="hUndo" style="flex:1">↶ ביטול</button><button class="btn sec sm" id="hRedo" style="flex:1">↷ חזרה</button><button class="btn sec sm" id="hClear" style="flex:1">🧹 ניקוי</button></div>
      <div class="row" style="margin-top:8px"><span class="muted">סוג קיר חדש:</span>
        <select id="wtSel" class="grow" style="padding:7px 10px;flex:1">${Object.entries(WALL_TYPES).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}</select></div>
      <div id="hint" class="muted" style="margin-top:6px;min-height:3.9em;line-height:1.3"></div>
    </div>
    <div style="position:relative;background:#fbf8f4;border:1px solid var(--line);border-radius:14px;overflow:hidden;height:58vh;touch-action:none" id="stage">
      <svg id="psvg" width="100%" height="100%" style="display:block;touch-action:none;user-select:none"></svg>
      <div class="zoomcol" style="position:absolute;top:${AID().rulers ? 26 : 8}px;left:8px;display:flex;flex-direction:column;gap:6px;z-index:2">
        <button class="btn sec sm" id="zin">＋</button><button class="btn sec sm" id="zout">－</button><button class="btn sec sm" id="zfit">⤢</button><button class="btn sec sm" id="zfs" title="מסך מלא">⛶</button></div>
      ${!P.plan.walls.length && !P.plan.bg && !P.hintClosed ? `<div id="emptyHint" style="position:absolute;bottom:10px;right:10px;left:62px;text-align:center;background:rgba(255,255,255,.95);border:1px dashed var(--accent);border-radius:14px;padding:12px 12px 10px;color:var(--ink);font-size:13px;line-height:1.45;z-index:2">
        <button id="ehX" class="btn sm" style="position:absolute;top:6px;left:6px;padding:4px 10px">✕ הבנתי</button>
        <b>התוכנית ריקה</b><br>כל המידות בס"מ (365 = 3.65 מטר) · הסרגל למעלה מראה מטרים<br><br>✏️ לשרטט: בוחרים <b>🧱 קיר</b>, נוגעים בנקודה אחת ואז בנקודה הבאה — הקירות נמשכים זה מזה. "✓ סיום קו" כשמסיימים.<br><br>📷 או: <b>🤖 זיהוי תוכנית מתמונה</b> (למטה) — והבית נבנה לבד.<br><br>⤢ מציג את כל התוכנית.</div>` : ''}
      <div id="fbar" style="position:absolute;bottom:8px;left:8px;right:8px;display:none;gap:5px;flex-wrap:wrap;justify-content:center;background:rgba(255,255,255,.92);border:1px solid var(--line);border-radius:12px;padding:6px"></div>
      <div id="chainBar" style="position:absolute;bottom:8px;right:8px;display:none"><button class="btn sm" id="endChain">✓ סיום קו</button></div>
      ${P.plan.walls.length ? `<button class="btn roundbtn" id="planDone" title="סיימתי — מה הלאה?" style="position:absolute;bottom:${'8px'};left:8px;z-index:2">✓</button>` : ''}
      ${P.plan.original ? `<div style="position:absolute;top:${AID().rulers ? 26 : 8}px;right:26px"><button class="btn ${P.showOriginal ? '' : 'sec'} sm" id="baBtn">${P.showOriginal ? '👁 מצב קיים (לפני)' : '✏️ אחרי (תכנון)'}</button></div>` : ''}
    </div>
    <div id="props" style="margin-top:10px"></div>
    <div class="card" style="margin-top:10px">
      <button class="btn full" id="bAiPlan" style="margin-bottom:8px">🤖 זיהוי תוכנית מתמונה — מצלמים, והבית נבנה לבד</button>
      <div class="grid2">
        <button class="btn" id="b3d">🏠 תלת־ממד</button>
        <button class="btn sec" id="bDxf">⬇️ ייצוא לאוטוקאד (DXF)</button>
        <button class="btn sec" id="bBg">🖼️ סרטוט רקע</button>
        <button class="btn sec" id="bOrig">${P.plan.original ? '🔄 עדכון "מצב קיים"' : '📸 קבע כ"מצב קיים"'}</button>
      </div>
      ${P.plan.original ? `<label style="display:flex;gap:8px;align-items:center;color:var(--ink);margin-top:10px"><input type="checkbox" id="diffOn" style="width:auto" ${P.diffOn ? 'checked' : ''}> סמן שינויים (ירוק = חדש, אדום מקווקו = נהרס)</label>` : ''}
      <label>גובה תקרה (ס"מ)</label><input id="ph" type="number" inputmode="numeric" value="${P.plan.height || 280}">
      ${P.plan.bg ? `<label>שקיפות הרקע</label><input id="bgOp" type="range" min="0" max="1" step="0.05" value="${P.plan.bg.opacity ?? 0.5}" style="padding:0">
        <div class="row" style="margin-top:8px"><button class="btn sec sm" id="bCal">📏 כיול קנה מידה</button><button class="btn danger sm" id="bBgDel">הסרת הרקע</button></div>` : ''}
      <div class="muted" style="margin-top:8px">${P.plan.walls.length} קירות · ${P.plan.openings.length} פתחים</div>
    </div>`;
  P.svg = $('#psvg');
  bindTools(); bindPointer(); renderProps();
  if ($('#emptyHint')) { $('#emptyHint').addEventListener('pointerdown', e => e.stopPropagation()); $('#emptyHint').onclick = () => { $('#emptyHint')?.remove(); P.hintClosed = true; }; }
  $('#hUndo').onclick = () => histGo(-1); $('#hRedo').onclick = () => histGo(1); $('#hClear').onclick = clearMenu; histBtns();
  if (P.plan.bg) getImg(P.plan.bg.img).then(src => { P.bgImgEl = src; draw(); }); else P.bgImgEl = null;
  if (!P.fitted) { fit(); P.fitted = p.id; } else if (P.fitted !== p.id) { fit(); P.fitted = p.id; }
  setTool(P.tool); draw();
  $('#zin').onclick = () => zoomAt(1.4); $('#zout').onclick = () => zoomAt(1 / 1.4); $('#zfit').onclick = () => { fit(); draw(); };
  $('#endChain').onclick = () => { P.chain = null; P.cursor = null; $('#chainBar').style.display = 'none'; draw(); };
  $('#b3d').onclick = () => open3D(P.plan);
  $('#bDxf').onclick = () => exportDXF(p);
  $('#bBg').onclick = pickBackground;
  $('#bAiPlan').onclick = aiPlanFromImage;
  if ($('#planDone')) $('#planDone').onclick = planDoneMenu;
  // ⛶ מסך מלא: השרטוט על כל המסך, סרגל קטן עם הכלים החשובים, "⋯" פותח את כל הכלים
  const fsSync = () => { document.querySelectorAll('#fsbar [data-ft]').forEach(c => c.classList.toggle('on', c.dataset.ft === P.tool)); };
  const fsSet = (on) => { P.fs = on; document.body.classList.toggle('planfs', on); document.body.classList.remove('toolsOpen', 'propsOpen'); setTimeout(() => { fit(); draw(); }, 60); fsSync(); };
  $('#zfs').onclick = () => fsSet(!P.fs);
  $('#fsExit').onclick = () => fsSet(false);
  $('#fsMore').onclick = () => document.body.classList.toggle('toolsOpen');
  $('#fsUndo').onclick = () => histGo(-1); $('#fsRedo').onclick = () => histGo(1);
  document.querySelectorAll('#fsbar [data-ft]').forEach(c => c.onclick = () => { setTool(c.dataset.ft); fsSync(); });
  if (P.fs) { document.body.classList.add('planfs'); fsSync(); }
  $('#bOrig').onclick = () => {
    if (!P.plan.walls.length) return toast('קודם משרטטים את הבית');
    if (P.plan.original && !confirm('לעדכן את "מצב קיים" לתוכנית הנוכחית? המצב הקודם יוחלף.')) return;
    P.plan.original = clone({ walls: P.plan.walls, openings: P.plan.openings, furniture: P.plan.furniture || [] }); P.showOriginal = false; changed(); toast('נשמר כ"מצב קיים". מכאן כל שינוי נחשב "אחרי".', 3500); rerender();
  };
  if ($('#baBtn')) $('#baBtn').onclick = () => { P.showOriginal = !P.showOriginal; P.sel = null; rerender(); };
  if ($('#diffOn')) $('#diffOn').onchange = (e) => { P.diffOn = e.target.checked; draw(); };
  $('#ph').onchange = (e) => { P.plan.height = +e.target.value || 280; changed(); };
  if ($('#bgOp')) $('#bgOp').oninput = (e) => { P.plan.bg.opacity = +e.target.value; draw(); changed(); };
  if ($('#bCal')) $('#bCal').onclick = () => { P.calib = { a: null }; setTool('calib'); };
  if ($('#bBgDel')) $('#bBgDel').onclick = async () => { if (!confirm('להסיר את סרטוט הרקע?')) return; await delImg(P.plan.bg.img); P.plan.bg = null; P.bgImgEl = null; changed(); rerender(); };
}
function rerender() { open($('#app'), P.p); }
window.__plan = { P, clearances: (f) => clearances(f, cur()), cvWalls: (im) => cvWalls(im), props: () => renderProps(), magic: () => { const n = straighten(P.plan.walls.filter(w => changeRule(w)?.level !== 'red')); changed(); draw(); return [n, straighten.stats]; } }; // לבדיקות
// ---- היסטוריה: ביטול / חזרה ללא הגבלה (לכל משך העבודה על התוכנית) ----
const HKEYS = ['walls', 'openings', 'furniture', 'bg', 'original', 'mat', 'height', 'infra', 'rooms'];
function histSnap() { const o = {}; for (const k of HKEYS) o[k] = P.plan[k] === undefined ? undefined : JSON.parse(JSON.stringify(P.plan[k])); return JSON.stringify(o); }
function changed() {
  P.p.updated = Date.now(); save();
  if (!P.hist) return; const sn = histSnap(); if (sn === P.hist[P.hi]) return;
  P.hist.length = P.hi + 1; P.hist.push(sn); P.hi = P.hist.length - 1; histBtns();
}
function histBtns() { const u = $('#hUndo'), r = $('#hRedo'); if (u) u.disabled = !(P.hi > 0); if (r) r.disabled = !(P.hi < P.hist.length - 1); }
function histGo(d) {
  const ni = P.hi + d; if (!P.hist || ni < 0 || ni >= P.hist.length) return;
  P.hi = ni; const o = JSON.parse(P.hist[ni]); for (const k of HKEYS) { if (o[k] === undefined) delete P.plan[k]; else P.plan[k] = o[k]; }
  P.sel = null; P.chain = null; P.cursor = null; P.p.updated = Date.now(); save();
  rerender();
}
function clearMenu() {
  const hasSel = !!P.sel && !P.showOriginal;
  modal('🧹 ניקוי', `
    <button class="btn sec full" id="cSel" ${hasSel ? '' : 'disabled'}>✖ נקה בחירה — מוחק רק את מה שמסומן עכשיו</button><div style="height:8px"></div>
    <button class="btn sec full" id="cFurn">🛋️ נקה ריהוט — כל הרהיטים בתוכנית</button><div style="height:8px"></div>
    <button class="btn sec full" id="cPage">📄 נקה דף — קירות, פתחים ורהיטים (הסרטוט ברקע נשאר)</button><div style="height:8px"></div>
    <button class="btn danger full" id="cAll">🗑️ נקה פרויקט — הכל, כולל סרטוט הרקע ומצב "לפני"</button>
    <div class="muted" style="margin-top:10px">כל ניקוי אפשר לבטל בכפתור ↶ ביטול.</div>`, (b, close) => {
    const done = (msg) => { P.sel = null; changed(); close(); P.fitted = null; rerender(); toast(msg + ' · אפשר לבטל ב-↶'); };
    b.querySelector('#cSel').onclick = () => {
      const k = P.sel?.kind, id = P.sel?.id;
      if (k === 'furn') P.plan.furniture = P.plan.furniture.filter(x => x.id !== id);
      else if (k === 'opening') P.plan.openings = P.plan.openings.filter(x => x.id !== id);
      else if (k === 'wall') { const w = P.plan.walls.find(x => x.id === id); if (w?.type === 'mamad' && !confirm('זה קיר ממ"ד — למחוק מהסקיצה בכל זאת?')) return; P.plan.walls = P.plan.walls.filter(x => x.id !== id); P.plan.openings = P.plan.openings.filter(o => o.wallId !== id); }
      done('נמחק');
    };
    b.querySelector('#cFurn').onclick = () => { if (!confirm('למחוק את כל הרהיטים?')) return; P.plan.furniture = []; done('הרהיטים נמחקו'); };
    b.querySelector('#cPage').onclick = () => { if (!confirm('לנקות את כל הקירות, הפתחים והרהיטים?')) return; P.plan.walls = []; P.plan.openings = []; P.plan.furniture = []; done('הדף נוקה'); };
    b.querySelector('#cAll').onclick = () => { if (!confirm('לנקות את כל התוכנית, כולל סרטוט הרקע ומצב "לפני"?')) return; Object.assign(P.plan, { walls: [], openings: [], furniture: [], bg: null, original: null }); P.showOriginal = false; P.bgImgEl = null; done('התוכנית נוקתה'); };
  });
}

function setTool(t) {
  if (P.showOriginal && ['wall', 'door', 'window', 'furn'].includes(t)) { toast('במצב "לפני" אי אפשר לערוך. עוברים ל"אחרי".'); t = 'select'; }
  P.tool = t; P.chain = null; P.cursor = null; document.body.classList.remove('toolsOpen'); document.querySelectorAll('#fsbar [data-ft]').forEach(c => c.classList.toggle('on', c.dataset.ft === t));
  if (t === 'furn' && !P.furnType) setTimeout(furnPicker, 50);
  document.querySelectorAll('#tools .chip, [data-t="magic"], [data-t="infra"], [data-t="room"]').forEach(c => c.classList.toggle('on', c.dataset.t === t));
  $('#wtSel').value = P.wallType;
  $('#chainBar').style.display = 'none'; renderFBar();
  const hints = {
    select: 'נוגעים בקיר, פתח או רהיט כדי לערוך. קיר ורהיט גוררים באצבע · עיגול בקצה הקיר משנה אורך · ⟳ מסובב רהיט. גרירה על רקע ריק מזיזה את המבט, שתי אצבעות לזום.',
    magic: '🪄 מקיפים באצבע בעיגול את האזור העקום — הקירות שבתוכו מתיישרים (אופקי/אנכי/45°) והפינות נסגרות. או: "יישור כל התוכנית" בסרגל למטה.',
    pan: 'גרירה מזיזה את המבט על התוכנית (לא את הקירות). כדי להזיז קיר או רהיט — עוברים ל👆 בחירה וגוררים אותו.',
    wall: 'נוגעים בנקודת ההתחלה, ואז בנקודת הסוף (אפשר לגרור כדי לכוון). הקיר הבא ממשיך מאותה נקודה. מידות נצמדות ל-5 ס"מ.',
    door: 'נוגעים על קיר כדי להוסיף דלת (90 ס"מ).',
    window: 'נוגעים על קיר כדי להוסיף חלון (120 ס"מ).',
    furn: 'בוחרים פריט מהספרייה ונוגעים במקום להניח אותו. אחר כך: בחירה ← גרירה להזזה, וכפתור סיבוב.',
    calib: 'כיול: נוגעים בתחילת מידה ידועה בסרטוט, ואז בסופה. אחר כך מקלידים את המידה האמיתית בס"מ.'
  };
  $('#hint').textContent = hints[t] || '';
  draw();
}
function bindTools() {
  document.querySelectorAll('[data-t="magic"]').forEach(c => c.onclick = () => setTool('magic'));
  if ($('#tInfra')) $('#tInfra').onclick = () => { P.infraOff = false; P.infraA = null; setTool('infra'); renderProps(); };
  if ($('#tRoom')) $('#tRoom').onclick = () => { setTool('room'); renderProps(); };
  if ($('#tAlt')) $('#tAlt').onclick = altDialog; if ($('#tMarks')) $('#tMarks').onclick = aiPlanMarks;
  $('#aRul').onclick = () => { S.settings.planRulers = !AID().rulers; save(); $('#aRul').classList.toggle('on', AID().rulers); draw(); };
  $('#aLoupe').onclick = () => { S.settings.planLoupe = !AID().loupe; save(); $('#aLoupe').classList.toggle('on', AID().loupe); toast(AID().loupe ? 'מגדלת פעילה — מופיעה בזמן שרטוט וגרירה' : 'מגדלת כבויה'); };
  $('#aPro').onclick = () => { S.settings.planPro = !AID().pro; save(); $('#aPro').classList.toggle('on', AID().pro); draw(); };
  $('#aScale').onchange = e => { const v = +e.target.value; S.settings.planScale = v; if (v) S.settings.planStep = v === 20 ? 2 : 5; save(); if (v) { setScale(v); toast(`קנה מידה 1:${v} — כל פס בסרגל = ${scaleTick(v)} ס"מ, וההצמדה בשרטוט לכל ${v === 20 ? 2 : 5} ס"מ`); const st = $('#aStep'); if (st) st.value = String(S.settings.planStep); } else toast('זום חופשי'); draw(); };
  $('#aStep').onchange = e => { S.settings.planStep = +e.target.value; save(); toast(`הצמדה לכל ${e.target.value} ס"מ`); };
  document.querySelectorAll('#tools .chip').forEach(c => c.onclick = () => { if (c.dataset.t === 'furn') { furnPicker(); return; } setTool(c.dataset.t); });
  $('#wtSel').onchange = (e) => { P.wallType = e.target.value; setTool('wall'); };
}

// 📏 קנה מידה: 1 ס"מ על המסך = N ס"מ במציאות (בערך — לפי צפיפות המסך)
const PX_PER_CM = 96 / 2.54;
function setScale(n) {
  const r = P.svg.getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2, wx = (cx - P.view.tx) / P.view.s, wy = (cy - P.view.ty) / P.view.s;
  P.view.s = PX_PER_CM / n; P.view.tx = cx - wx * P.view.s; P.view.ty = cy - wy * P.view.s; P.fitted = true; draw(); toast(`קנה מידה 1:${n}`);
}
function fit() {
  const pl = cur(); const r = P.svg.getBoundingClientRect();
  let pts = pl.walls.flatMap(w => [[w.x1, w.y1], [w.x2, w.y2]]);
  if (!pts.length && P.plan.bg) pts = [[P.plan.bg.x || 0, P.plan.bg.y || 0], [(P.plan.bg.x || 0) + P.plan.bg.w * P.plan.bg.scale, (P.plan.bg.y || 0) + P.plan.bg.h * P.plan.bg.scale]];
  if (!pts.length) pts = [[0, 0], [1000, 800]];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const minx = Math.min(...xs) - 60, maxx = Math.max(...xs) + 60, miny = Math.min(...ys) - 60, maxy = Math.max(...ys) + 60;
  const s = Math.min(r.width / (maxx - minx), r.height / (maxy - miny)) || 0.5;
  P.view = { s, tx: (r.width - (maxx - minx) * s) / 2 - minx * s, ty: (r.height - (maxy - miny) * s) / 2 - miny * s };
}
function zoomAt(f, cx, cy) {
  const r = P.svg.getBoundingClientRect(); cx = cx ?? r.left + r.width / 2; cy = cy ?? r.top + r.height / 2;
  const w = toWorld(cx, cy); P.view.s = Math.max(0.05, Math.min(8, P.view.s * f));
  P.view.tx = cx - r.left - w.x * P.view.s; P.view.ty = cy - r.top - w.y * P.view.s; draw();
}

function bindPointer() {
  const el = P.svg;
  el.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
  el.addEventListener('pointerdown', e => {
    el.setPointerCapture(e.pointerId); P.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (P.pointers.size === 2) {
      const [a, b] = [...P.pointers.values()];
      P.gesture = { type: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, view: { ...P.view } };
      P.cursor = null; draw(); return;
    }
    const pt = toWorld(e.clientX, e.clientY);
    if (P.tool === 'magic') { P.gesture = { type: 'lasso', pts: [pt], sx: e.clientX, sy: e.clientY, view: { ...P.view } }; P.lasso = P.gesture.pts; draw(); return; }
    const drawing = ['wall', 'calib'].includes(P.tool);
    P.gesture = { type: drawing ? 'draw' : 'tap', sx: e.clientX, sy: e.clientY, view: { ...P.view }, moved: false };
    if (P.tool === 'select' && !P.showOriginal) {
      const rf = hitRotHandle(pt);
      if (rf) Object.assign(P.gesture, { type: 'rot', f: rf });
      else { const f = hitFurn(pt); if (f) { const was = P.sel?.kind === 'furn' && P.sel.id === f.id; P.sel = { kind: 'furn', id: f.id }; if (!was) { draw(); renderProps(); } Object.assign(P.gesture, { type: 'drag', f, ox: f.x - pt.x, oy: f.y - pt.y }); }
        else { const he = hitWallEnd(pt);
          if (he) { const cr = changeRule(he.w); if (cr?.level === 'red') toast(cr.msg); else Object.assign(P.gesture, { type: 'wend', w: he.w, end: he.end, links: linkedEnds(he.w, he.end) }); }
          else if (!hitOpening(pt)) { const h = hitWall(pt); if (h) {
            const was = P.sel?.kind === 'wall' && P.sel.id === h.w.id; P.sel = { kind: 'wall', id: h.w.id }; if (!was) { draw(); renderProps(); }
            if (changeRule(h.w)?.level !== 'red') Object.assign(P.gesture, { type: 'wmove', w: h.w, px: pt.x, py: pt.y, ox: 0, oy: 0, links: [...linkedEnds(h.w, 1), ...linkedEnds(h.w, 2)] });
          } }
        } }
    }
    if (drawing) { P.cursor = snap(pt, P.tool === 'wall' ? P.chain : P.calib?.a); draw(); }
  });
  el.addEventListener('pointermove', e => {
    if (!P.pointers.has(e.pointerId)) {
      if (e.pointerType === 'mouse' && ['wall', 'calib'].includes(P.tool)) { P.cursor = snap(toWorld(e.clientX, e.clientY), P.tool === 'wall' ? P.chain : P.calib?.a); draw(); }
      return;
    }
    P.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = P.gesture; if (!g) return;
    if (g.type === 'pinch' && P.pointers.size >= 2) {
      const [a, b] = [...P.pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const r = P.svg.getBoundingClientRect(), f = d / g.d;
      const wx = (g.cx - r.left - g.view.tx) / g.view.s, wy = (g.cy - r.top - g.view.ty) / g.view.s;
      P.view.s = Math.max(0.05, Math.min(8, g.view.s * f));
      P.view.tx = cx - r.left - wx * P.view.s; P.view.ty = cy - r.top - wy * P.view.s; draw(); return;
    }
    if (g.type === 'lasso') { g.pts.push(toWorld(e.clientX, e.clientY)); draw(); return; }
    if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) > 6) g.moved = true;
    if (['draw', 'drag', 'wend', 'wmove'].includes(g.type)) P.lpt = { cx: e.clientX, cy: e.clientY };
    if (g.type === 'draw') { P.cursor = snap(toWorld(e.clientX, e.clientY), P.tool === 'wall' ? P.chain : P.calib?.a); draw(); }
    else if (g.type === 'drag') { if (g.moved) { const w = toWorld(e.clientX, e.clientY), st = P.view.s > 1.2 ? 1 : P.view.s > 0.5 ? 2 : 5; g.f.x = Math.round((w.x + g.ox) / st) * st; g.f.y = Math.round((w.y + g.oy) / st) * st; draw(); } }
    else if (g.type === 'wmove') { if (g.moved) { const w = toWorld(e.clientX, e.clientY), st = P.view.s > 1.2 ? 1 : 5;
        const tx = Math.round((w.x - g.px) / st) * st, ty = Math.round((w.y - g.py) / st) * st; moveWallBy(g.w, tx - g.ox, ty - g.oy, g.links); g.ox = tx; g.oy = ty; draw(); } }
    else if (g.type === 'wend') { g.moved = true; const w = g.w, other = g.end === 1 ? { x: w.x2, y: w.y2 } : { x: w.x1, y: w.y1 };
      const p = snap(toWorld(e.clientX, e.clientY), other, w); w['x' + g.end] = p.x; w['y' + g.end] = p.y; for (const [o, k] of g.links) { o['x' + k] = p.x; o['y' + k] = p.y; clampOpenings(o); } clampOpenings(w); draw(); }
    else if (g.type === 'rot') {
      const w = toWorld(e.clientX, e.clientY); let ang = Math.atan2(w.x - g.f.x, -(w.y - g.f.y)) * 180 / Math.PI; ang = (ang + 360) % 360;
      ang = Math.round(ang / 5) * 5; const near = Math.round(ang / 90) * 90; if (Math.abs(ang - near) <= 5) ang = near % 360; // "מגנט" לישר
      g.f.rot = ang; g.moved = true; draw();
    }
    else if (g.moved) { P.view.tx = g.view.tx + e.clientX - g.sx; P.view.ty = g.view.ty + e.clientY - g.sy; draw(); }
  });
  const up = e => {
    if (!P.pointers.has(e.pointerId)) return;
    P.pointers.delete(e.pointerId);
    const g = P.gesture;
    if (g?.type === 'pinch') { if (P.pointers.size === 0) P.gesture = null; return; }
    P.gesture = null; P.lpt = null; if (!g) return;
    if (g.type === 'lasso') {
      P.lasso = null; const poly = g.pts;
      if (poly.length < 6) { draw(); return toast('מקיפים באצבע את האזור העקום'); }
      const inside = P.plan.walls.filter(w => pointInPoly({ x: w.x1, y: w.y1 }, poly) || pointInPoly({ x: w.x2, y: w.y2 }, poly) || pointInPoly({ x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }, poly));
      if (!inside.length) { draw(); return toast('לא נמצאו קירות בתוך העיגול'); }
      if (inside.some(w => changeRule(w)?.level === 'red')) toast('קירות שספר הכללים אוסר לשנות לא זזים — מיישר רק את השאר');
      const n = straighten(inside.filter(w => changeRule(w)?.level !== 'red')); changed(); draw(); renderProps(); toast(magicMsg(n), 4500); return;
    }
    if (g.type === 'draw' && P.cursor) return commitPoint(P.cursor);
    if (g.type === 'wmove' || g.type === 'wend') { if (g.moved) { const cr = changeRule(g.w); if (cr) toast(cr.msg); changed(); } draw(); renderProps(); return; }
    if (g.type === 'drag' || g.type === 'rot') { if (g.moved) { changed(); draw(); renderProps(); } else if (g.type === 'drag') { draw(); renderProps(); } return; }
    if (g.type === 'tap' && !g.moved) onTap(toWorld(e.clientX, e.clientY));
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}

function commitPoint(pt) {
  if (P.tool === 'calib') {
    if (!P.calib.a) { P.calib.a = { x: pt.x, y: pt.y }; draw(); return; }
    const a = P.calib.a, d = Math.hypot(pt.x - a.x, pt.y - a.y);
    P.calib = null; P.cursor = null;
    const real = +prompt('מה המידה האמיתית בס"מ בין שתי הנקודות?', '');
    if (real > 0 && d > 0) { const f = real / d; P.plan.bg.scale *= f; P.plan.bg.x = (P.plan.bg.x || 0) * f; P.plan.bg.y = (P.plan.bg.y || 0) * f; changed(); fit(); toast('קנה המידה כויל ✓ עכשיו משרטטים קירות מעל הסרטוט.', 3500); }
    setTool('wall'); return;
  }
  if (!P.chain) { P.chain = { x: pt.x, y: pt.y }; $('#chainBar').style.display = ''; P.cursor = null; draw(); return; }
  const a = P.chain; if (Math.hypot(pt.x - a.x, pt.y - a.y) < 5) { P.cursor = null; draw(); return; }
  const t = WALL_TYPES[P.wallType];
  P.plan.walls.push({ id: 'w' + uid(), x1: a.x, y1: a.y, x2: pt.x, y2: pt.y, thick: t.thick, type: P.wallType });
  P.chain = { x: pt.x, y: pt.y }; P.cursor = null; changed(); draw(); renderProps();
}

// 🪄 יישור: מאחד קצוות קרובים, ומיישר כל קיר לאופקי / אנכי / 45° — קירות מחוברים נשארים מחוברים
function straighten(walls) {
  straighten.stats = { removed: 0, filled: 0, trimmed: 0 };
  if (!walls.length) return 0; const STEP = AID().step, st = straighten.stats;
  // הסף יחסי לגודל התוכנית — כך זה עובד גם בתוכנית קטנה וגם בתוכנית ששורטטה בגדול
  const xs = P.plan.walls.flatMap(w => [w.x1, w.x2]), ys = P.plan.walls.flatMap(w => [w.y1, w.y2]), SZ = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 100);
  const tolJoin = Math.max(30, SZ * 0.012), tolGap = Math.max(60, SZ * 0.04), tolStub = Math.max(25, SZ * 0.055);
  const inSet = new Set(walls);
  // 1. סגירת פינות: קצוות קרובים → נקודה אחת
  const ends = walls.flatMap(w => [[w, 1], [w, 2]]), all = P.plan.walls.flatMap(w => [[w, 1], [w, 2]]);
  for (const [w, e] of ends) for (const [o, k] of all) if (!(o === w && k === e)) {
    const d = Math.hypot(w['x' + e] - o['x' + k], w['y' + e] - o['y' + k]); if (d > 0.5 && d < tolJoin) { o['x' + k] = w['x' + e]; o['y' + k] = w['y' + e]; }
  }
  const moveEnd = (w, e, x, y) => { const links = linkedEnds(w, e); w['x' + e] = x; w['y' + e] = y; for (const [o, k] of links) { o['x' + k] = x; o['y' + k] = y; } };
  // 2. יישור זוויות (כמה סבבים כדי שהשינויים יתייצבו)
  for (let r = 0; r < 4; r++) for (const w of walls) {
    const dx = w.x2 - w.x1, dy = w.y2 - w.y1, a = Math.atan2(dy, dx) * 180 / Math.PI, L = Math.hypot(dx, dy); if (L < 1) continue;
    const t = Math.round(a / 45) * 45; if (Math.abs(a - t) > 20) continue;
    if (t % 180 === 0) { const y = Math.round((w.y1 + w.y2) / 2 / STEP) * STEP; moveEnd(w, 1, w.x1, y); moveEnd(w, 2, w.x2, y); }
    else if (Math.abs(t) % 180 === 90) { const x = Math.round((w.x1 + w.x2) / 2 / STEP) * STEP; moveEnd(w, 1, x, w.y1); moveEnd(w, 2, x, w.y2); }
    else { const rad = t * Math.PI / 180; moveEnd(w, 2, Math.round(w.x1 + Math.cos(rad) * L), Math.round(w.y1 + Math.sin(rad) * L)); }
  }
  const alive = (w) => P.plan.walls.includes(w);
  const drop = (w) => { P.plan.walls = P.plan.walls.filter(x => x !== w); P.plan.openings = P.plan.openings.filter(o => o.wallId !== w.id); st.removed++; };
  const ptSeg = (x, y, o) => { const ex = o.x2 - o.x1, ey = o.y2 - o.y1, L2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - o.x1) * ex + (y - o.y1) * ey) / L2)); return Math.hypot(x - (o.x1 + t * ex), y - (o.y1 + t * ey)); };
  const freeEnd = (w, e) => { const x = w['x' + e], y = w['y' + e]; if (linkedEnds(w, e).length) return false; return !P.plan.walls.some(o => o !== w && ptSeg(x, y, o) < 2); };
  // 3. קירות כפולים: קיר שיושב על קיר אחר (אותו קו) — נבלע בו; חפיפה חלקית — מתאחדים לקיר אחד
  const collinear = (a, b) => { const ax = a.x2 - a.x1, ay = a.y2 - a.y1, La = Math.hypot(ax, ay) || 1, bx = b.x2 - b.x1, by = b.y2 - b.y1, Lb = Math.hypot(bx, by) || 1;
    if (Math.abs(ax * by - ay * bx) / (La * Lb) > 0.03) return null; const ux = ax / La, uy = ay / La, off = (p, q) => Math.abs((p - a.x1) * uy - (q - a.y1) * ux);
    if (off(b.x1, b.y1) > tolJoin * 0.5 || off(b.x2, b.y2) > tolJoin * 0.5) return null;
    const t1 = (b.x1 - a.x1) * ux + (b.y1 - a.y1) * uy, t2 = (b.x2 - a.x1) * ux + (b.y2 - a.y1) * uy; return { lo: Math.min(t1, t2), hi: Math.max(t1, t2), La, ux, uy }; };
  for (let again = true, guard = 0; again && guard < 50; guard++) { again = false;
    outer: for (const a of P.plan.walls) for (const b of P.plan.walls) { if (a === b || !inSet.has(b) || len(a) < len(b)) continue; const c = collinear(a, b); if (!c) continue;
      const ov = Math.min(c.hi, c.La) - Math.max(c.lo, 0); if (ov < Math.min(tolJoin, len(b) * 0.5)) continue; // רק נגיעה בקצה — שני קירות נפרדים, משאירים
      const lo = Math.min(0, c.lo), hi = Math.max(c.La, c.hi), x1 = a.x1, y1 = a.y1;
      if (lo < -1 || hi > c.La + 1) { if (!inSet.has(a)) continue; a.x1 = Math.round(x1 + c.ux * lo); a.y1 = Math.round(y1 + c.uy * lo); a.x2 = Math.round(x1 + c.ux * hi); a.y2 = Math.round(y1 + c.uy * hi); }
      for (const o of P.plan.openings) if (o.wallId === b.id) { o.wallId = a.id; o.pos = Math.max(0, Math.min(len(a), ((b.x1 + (b.x2 - b.x1) * (o.pos / (len(b) || 1)) - a.x1) * c.ux + (b.y1 + (b.y2 - b.y1) * (o.pos / (len(b) || 1)) - a.y1) * c.uy))); }
      P.plan.walls = P.plan.walls.filter(x => x !== b); st.removed++; again = true; break outer; } }
  // 4. חיתוך "זנבות" שבולטים מעבר לקיר אחר, והשלמת קירות שלא מגיעים עד הקיר
  const segHit = (ax, ay, bx, by, o, pad) => { // נקודת חיתוך בין הקו a→b לקטע o (עם שוליים pad בקצוות של o); מחזיר t לאורך a→b
    const rx = bx - ax, ry = by - ay, sx = o.x2 - o.x1, sy = o.y2 - o.y1, den = rx * sy - ry * sx; if (Math.abs(den) < 1e-9) return null;
    const t = ((o.x1 - ax) * sy - (o.y1 - ay) * sx) / den, u = ((o.x1 - ax) * ry - (o.y1 - ay) * rx) / den, pu = (pad || 0) / (Math.hypot(sx, sy) || 1);
    return u >= -0.001 - pu && u <= 1.001 + pu ? t : null;
  };
  const fix = () => { for (let pass = 0; pass < 3; pass++) for (const w of walls) { if (!alive(w)) continue; for (const e of [1, 2]) {
    if (linkedEnds(w, e).length) continue; // קצה מחובר — לא נוגעים
    const o_ = e === 1 ? 2 : 1, ax = w['x' + o_], ay = w['y' + o_], bx = w['x' + e], by = w['y' + e], L = Math.hypot(bx - ax, by - ay); if (L < 1) continue;
    let best = null;
    for (const o of P.plan.walls) { if (o === w) continue; const t = segHit(ax, ay, bx, by, o, tolGap); if (t == null) continue;
      const over = (1 - t) * L; // כמה הקצה בולט מעבר לקיר (חיובי) או חסר עד הקיר (שלילי)
      if (t > 0.05 && over > 2 && over < Math.max(tolStub, 150, L * 0.3) && (!best || (best.over > 0 && over < best.over))) best = best && best.over < 0 ? best : { t, over };
      if (over < -2 && over > -tolGap && (!best || best.over > 0 || Math.abs(over) < Math.abs(best.over))) best = { t, over }; }
    if (best) { w['x' + e] = Math.round(ax + (bx - ax) * best.t); w['y' + e] = Math.round(ay + (by - ay) * best.t); best.over > 0 ? st.trimmed++ : st.filled++; continue; }
    // רווח בין שני קירות על אותו קו (קצה מול קצה) — משלימים
    for (const o of P.plan.walls) { if (o === w) continue; const c = collinear(w, o); if (!c) continue;
      for (const k of [1, 2]) { const d = Math.hypot(o['x' + k] - bx, o['y' + k] - by), ahead = ((o['x' + k] - bx) * (bx - ax) + (o['y' + k] - by) * (by - ay)) > 0;
        if (ahead && d > 2 && d < tolGap * 0.6 && freeEnd(o, k)) { w['x' + e] = o['x' + k]; w['y' + e] = o['y' + k]; st.filled++; break; } } }
  } } };
  fix();
  // 5. שאריות: קטע קצר שנשאר "תלוי באוויר" (קצה אחד או שניים לא נוגעים בשום קיר) — מוסרים
  for (let again = true, guard = 0; again && guard < 20; guard++) { again = false;
    for (const w of [...walls]) { if (!alive(w)) continue; const L = len(w), f1 = freeEnd(w, 1), f2 = freeEnd(w, 2);
      if (L < 10 || ((f1 || f2) && L < tolStub && P.plan.walls.length > 1 && !P.plan.openings.some(o => o.wallId === w.id))) { drop(w); again = true; } } }
  fix();
  for (const w of walls) if (alive(w)) clampOpenings(w);
  return walls.filter(alive).length;
}
const magicMsg = (n) => { const s = straighten.stats || {}; return `🪄 יושרו ${n} קירות${s.removed ? ` · הוסרו ${s.removed} שאריות` : ''}${s.filled ? ` · הושלמו ${s.filled} חסרים` : ''}${s.trimmed ? ` · נחתכו ${s.trimmed} בליטות` : ''} · אפשר לבטל ב-↶`; };
function pointInPoly(p, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; }
function selWall() { if (P.sel?.kind !== 'wall' || P.showOriginal || P.tool !== 'select') return null; return P.plan.walls.find(x => x.id === P.sel.id) || null; }
function hitWallEnd(pt) { const w = selWall(); if (!w) return null; const r = 22 / P.view.s; if (Math.hypot(pt.x - w.x1, pt.y - w.y1) < r) return { w, end: 1 }; if (Math.hypot(pt.x - w.x2, pt.y - w.y2) < r) return { w, end: 2 }; return null; }
// קצוות של קירות אחרים שמחוברים לקצה הזה — זזים איתו כדי שהבית יישאר מחובר
function linkedEnds(w, end) { const x = w['x' + end], y = w['y' + end], out = []; for (const o of P.plan.walls) if (o !== w) for (const e of [1, 2]) if (Math.abs(o['x' + e] - x) < 1 && Math.abs(o['y' + e] - y) < 1) out.push([o, e]); return out; }
function clampOpenings(w) { const L = len(w); for (const o of P.plan.openings) if (o.wallId === w.id) { o.width = Math.min(o.width, Math.max(30, L - 10)); o.pos = Math.max(o.width / 2, Math.min(L - o.width / 2, o.pos)); } }
function moveWallBy(w, dx, dy, links) { w.x1 += dx; w.y1 += dy; w.x2 += dx; w.y2 += dy; for (const [o, e] of links) { o['x' + e] += dx; o['y' + e] += dy; clampOpenings(o); } }
// ✓ סיום שרטוט: מה עושים עם התוכנית (היא נשמרת אוטומטית בכל שינוי)
function planDoneMenu() {
  const xs = P.plan.walls.flatMap(w => [w.x1, w.x2]), ys = P.plan.walls.flatMap(w => [w.y1, w.y2]);
  const W = Math.max(...xs) - Math.min(...xs), H = Math.max(...ys) - Math.min(...ys), big = Math.max(W, H) > 3000;
  modal('✓ התוכנית נשמרה', `<div class="rule green"><span class="dot green"></span><div>כל שינוי נשמר אוטומטית בפרויקט. גודל כולל: ${(W / 100).toFixed(1)} × ${(H / 100).toFixed(1)} מטר.</div></div>
    ${big ? `<div class="rule orange" style="margin-top:8px"><span class="dot orange"></span><div><b>שים לב: התוכנית יצאה ${(Math.max(W, H) / 100).toFixed(0)} מטר — גדול מאוד לדירה.</b> המספרים על הקירות הם בס"מ (3650 = 36.5 מטר). אם התכוונת למטרים בודדים — לחץ "📐 תיקון קנה מידה" והקלד את האורך האמיתי של קיר אחד, וכל התוכנית תוקטן בהתאם.</div></div>` : ''}
    <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px">
      <button class="btn" id="dn3d">🏠 לראות ולטייל בתלת־ממד</button>
      <button class="btn sec" id="dnScale">📐 תיקון קנה מידה — לפי אורך אמיתי של קיר</button>
      <button class="btn sec" id="dnOrig">${P.plan.original ? '🔄 עדכון "מצב קיים"' : '📸 לשמור את זה כ"מצב קיים" (לפני השיפוץ)'}</button>
      <button class="btn sec" id="dnPrint">🖨️ הדפסה / PDF בקנה מידה</button>
      <button class="btn sec" id="dnDxf">⬇️ ייצוא לאוטוקאד (DXF)</button>
      <button class="btn sec" id="dnBack">📁 חזרה לפרויקט</button></div>
    <div class="muted" style="margin-top:10px">טיפ: "מצב קיים" שומר את הדירה כמו שהיא היום. אחר כך משנים (מזיזים קירות, מוסיפים רהיטים) ורואים לפני/אחרי.</div>`, (b, close) => {
    $('#dn3d', b).onclick = () => { close(); open3D(P.plan); };
    $('#dnDxf', b).onclick = () => { close(); $('#bDxf')?.click(); };
    $('#dnPrint', b).onclick = () => { close(); printDialog(); };
    $('#dnOrig', b).onclick = () => { close(); $('#bOrig')?.click(); };
    $('#dnBack', b).onclick = () => { close(); $('#backBtn')?.click(); };
    $('#dnScale', b).onclick = () => { close(); scalePlanDialog(); };
  });
}
// 🖨️ הדפסה בקנה מידה אמיתי (1:20 / 1:50 / 1:100) — נפתח עמוד להדפסה או שמירה כ-PDF
function printDialog() {
  const xs = P.plan.walls.flatMap(w => [w.x1, w.x2]), ys = P.plan.walls.flatMap(w => [w.y1, w.y2]);
  const W = Math.max(...xs) - Math.min(...xs) + 120, H = Math.max(...ys) - Math.min(...ys) + 120;
  const papers = { A4: [277, 190], A3: [400, 277], A2: [574, 400] };
  const fits = (n, p) => { const [pw, ph] = papers[p], w = W * 10 / n, h = H * 10 / n; return (w <= pw && h <= ph) || (w <= ph && h <= pw); };
  modal('🖨️ הדפסה בקנה מידה', `<div class="muted">גודל התוכנית: ${(W / 100).toFixed(1)}×${(H / 100).toFixed(1)} מ' (כולל שוליים).</div>
    <label>קנה מידה</label><div class="chips">${[20, 50, 100].map(n => `<button class="chip${n === (AID().scale || 50) ? ' on' : ''}" data-n="${n}">1:${n}</button>`).join('')}</div>
    <label>גודל דף</label><div class="chips">${Object.keys(papers).map(p => `<button class="chip${p === 'A4' ? ' on' : ''}" data-p="${p}">${p}</button>`).join('')}</div>
    <div id="pfit" style="margin-top:8px"></div>
    <button class="btn full" id="pGo" style="margin-top:10px">🖨️ לפתוח להדפסה</button>
    <div class="muted" style="margin-top:6px">בחלון ההדפסה: לבחור "שמירה כ-PDF" או מדפסת, ו<b>גודל 100% / "גודל אמיתי"</b> (בלי "התאמה לדף") — כדי שקנה המידה יישמר.</div>`, (b, close) => {
    let n = AID().scale || 50, p = 'A4';
    const upd = () => { b.querySelectorAll('[data-n]').forEach(x => x.classList.toggle('on', +x.dataset.n === n)); b.querySelectorAll('[data-p]').forEach(x => x.classList.toggle('on', x.dataset.p === p));
      $('#pfit', b).innerHTML = fits(n, p) ? `<div class="rule green"><span class="dot green"></span><div>נכנס בדף ${p} בקנה מידה 1:${n} ✓</div></div>` : `<div class="rule orange"><span class="dot orange"></span><div>לא נכנס בדף ${p} ב-1:${n}. ${Object.keys(papers).find(q => fits(n, q)) ? 'מתאים לדף ' + Object.keys(papers).find(q => fits(n, q)) : 'נסו קנה מידה קטן יותר (1:100)'}.</div></div>`; };
    b.querySelectorAll('[data-n]').forEach(x => x.onclick = () => { n = +x.dataset.n; upd(); });
    b.querySelectorAll('[data-p]').forEach(x => x.onclick = () => { p = x.dataset.p; upd(); }); upd();
    $('#pGo', b).onclick = () => {
      const minx = Math.min(...xs) - 60, miny = Math.min(...ys) - 60, [pw, ph] = papers[p], land = W >= H;
      const keep = P.view.s; P.view.s = 1; const inner = planSVG(P.plan, { forPrint: true }); P.view.s = keep;
      const title = esc(P.p.name || 'תוכנית');
      const html = `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>${title} 1:${n}</title><style>@page{size:${p} ${land ? 'landscape' : 'portrait'};margin:10mm}body{margin:0;font-family:Arial,sans-serif}h1{font-size:14pt;margin:0 0 2mm}.meta{font-size:9pt;color:#555;margin-bottom:3mm}svg{display:block}</style></head><body>
        <h1>${title}</h1><div class="meta">קנה מידה 1:${n} · דף ${p} · כל המידות בס"מ · ${new Date().toLocaleDateString('he-IL')}</div>
        <svg xmlns="http://www.w3.org/2000/svg" width="${W * 10 / n}mm" height="${H * 10 / n}mm" viewBox="${minx} ${miny} ${W} ${H}">${DEFS}${inner}
          <g transform="translate(${minx + 20},${miny + H - 25})"><rect width="100" height="6" fill="#000"/><rect x="100" width="100" height="6" fill="#fff" stroke="#000" stroke-width="1"/><text y="22" font-size="${n / 4}" >0</text><text x="200" y="22" font-size="${n / 4}" text-anchor="middle">2 מ'</text></g></svg>
        <script>setTimeout(()=>print(),400)<\/script></body></html>`;
      const w = window.open('', '_blank'); if (w) { w.document.write(html); w.document.close(); close(); }
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = `${title}-1-${n}.html`; a.click(); close(); toast('הקובץ ירד — פותחים ומדפיסים'); }
    };
  });
}
function scalePlanDialog() {
  const w0 = selWall() || P.plan.walls.slice().sort((a, b) => len(b) - len(a))[0]; if (!w0) return;
  modal('📐 תיקון קנה מידה', `<div class="muted">בוחרים קיר שאתה יודע את האורך האמיתי שלו, ומקלידים אותו. כל התוכנית (קירות, פתחים ורהיטים) תוגדל או תוקטן באותו יחס.</div>
    <label>הקיר</label><select id="scW">${P.plan.walls.map((w, i) => `<option value="${w.id}" ${w === w0 ? 'selected' : ''}>קיר ${i + 1} — עכשיו ${fmt(len(w))} ס"מ</option>`).join('')}</select>
    <label>האורך האמיתי שלו (ס"מ)</label><input id="scL" type="number" inputmode="numeric" placeholder="למשל 365">
    <button class="btn full" id="scGo" style="margin-top:12px">להתאים את כל התוכנית</button>`, (b, close) => {
    $('#scGo', b).onclick = () => {
      const w = P.plan.walls.find(x => x.id === $('#scW', b).value), real = +$('#scL', b).value; if (!w || !(real > 0)) return toast('מקלידים אורך');
      const k = real / len(w), ox = w.x1, oy = w.y1, sc = (v, o) => Math.round(o + (v - o) * k);
      for (const x of P.plan.walls) { x.x1 = sc(x.x1, ox); x.y1 = sc(x.y1, oy); x.x2 = sc(x.x2, ox); x.y2 = sc(x.y2, oy); }
      for (const o of P.plan.openings) o.pos = o.pos * k;
      for (const f of (P.plan.furniture || [])) { f.x = sc(f.x, ox); f.y = sc(f.y, oy); }
      if (P.plan.bg) { P.plan.bg.scale *= k; P.plan.bg.x = sc(P.plan.bg.x || 0, ox); P.plan.bg.y = sc(P.plan.bg.y || 0, oy); }
      for (const x of P.plan.walls) clampOpenings(x);
      changed(); close(); fit(); draw(); renderProps(); toast(`התוכנית הותאמה (×${k.toFixed(k < 0.1 ? 3 : 2)}) · אפשר לבטל ב-↶`);
    };
  });
}
// ⧉ העתקת קיר: אותו אורך, סוג ועובי — במקביל, במרחק מדויק (בלי הפתחים)
function copyWallDialog(w) {
  const L = len(w), nx = -(w.y2 - w.y1) / L, ny = (w.x2 - w.x1) / L;
  const horiz = Math.abs(nx) < Math.abs(ny); // קיר אופקי → ההעתק למעלה/למטה
  const sides = horiz ? [[ny < 0 ? 1 : -1, '⬆️ למעלה'], [ny < 0 ? -1 : 1, '⬇️ למטה']] : [[nx > 0 ? -1 : 1, '⬅️ שמאלה'], [nx > 0 ? 1 : -1, '➡️ ימינה']];
  modal('⧉ העתקת קיר', `<div class="muted">נוצר קיר זהה (${fmt(L)} ס"מ, ${WALL_TYPES[w.type]?.name || ''}) במקביל לקיר הזה.</div>
    <label>מרחק בין הקירות (ס"מ, ממרכז למרכז)</label><input id="cd" type="number" inputmode="numeric" value="${P.lastCopyDist || 300}">
    <label>לאיזה צד?</label><div class="grid2">${sides.map(([k, n]) => `<button class="btn ${k === sides[0][0] ? '' : 'sec'}" data-side="${k}">${n}</button>`).join('')}</div>
    <label>כמה העתקים?</label><input id="cn" type="number" inputmode="numeric" value="1" min="1" max="20">
    <div class="muted" style="margin-top:6px">כמה העתקים = שורה של קירות באותו מרווח (למשל מחיצות). אחרי ההעתקה אפשר לגרור כל קיר.</div>`, (b, close) => {
    b.querySelectorAll('[data-side]').forEach(btn => btn.onclick = () => {
      const d = +$('#cd', b).value, n = Math.max(1, Math.min(20, +$('#cn', b).value || 1)); if (!(d > 0)) return toast('מקלידים מרחק');
      P.lastCopyDist = d; const k = +btn.dataset.side; let last = null;
      for (let i = 1; i <= n; i++) { const off = d * i * k; last = { ...w, id: 'w' + uid(), x1: Math.round(w.x1 + nx * off), y1: Math.round(w.y1 + ny * off), x2: Math.round(w.x2 + nx * off), y2: Math.round(w.y2 + ny * off) }; if (last.type === 'mamad') last.type = 'interior', last.thick = WALL_TYPES.interior.thick; P.plan.walls.push(last); }
      P.sel = { kind: 'wall', id: last.id }; changed(); close(); draw(); renderProps(); toast(n > 1 ? `נוצרו ${n} קירות` : 'הקיר הועתק');
    });
  });
}
function selFurn() { if (P.sel?.kind !== 'furn' || P.showOriginal || P.tool !== 'select') return null; return (cur().furniture || []).find(x => x.id === P.sel.id) || null; }
function hitRotHandle(pt) {
  const f = selFurn(); if (!f) return null; const s = P.view.s, a = (f.rot || 0) * Math.PI / 180, hd = f.d / 2 + 34 / s;
  return Math.hypot(pt.x - (f.x + hd * Math.sin(a)), pt.y - (f.y - hd * Math.cos(a))) < 22 / s ? f : null;
}
// הצמדה לקיר הקרוב: מסובב כך שהגב מול הקיר ומצמיד (אפשר להשאיר מרווח)
function snapToWall(f, gap = 0) {
  const pl = cur(); let best = null;
  for (const w of pl.walls) {
    const ex = w.x2 - w.x1, ey = w.y2 - w.y1, L = Math.hypot(ex, ey); if (L < 1) continue;
    const t = Math.max(0, Math.min(L, ((f.x - w.x1) * ex + (f.y - w.y1) * ey) / L)), fx = w.x1 + ex / L * t, fy = w.y1 + ey / L * t, d = Math.hypot(f.x - fx, f.y - fy);
    if (!best || d < best.d) best = { w, d, t, L, ux: ex / L, uy: ey / L };
  }
  if (!best) return false;
  let nx = -best.uy, ny = best.ux; if ((f.x - best.w.x1) * nx + (f.y - best.w.y1) * ny < 0) { nx = -nx; ny = -ny; }
  f.rot = Math.round((Math.atan2(-nx, ny) * 180 / Math.PI + 360) % 360);
  const t = Math.max(f.w / 2, Math.min(best.L - f.w / 2, best.t)), off = best.w.thick / 2 + f.d / 2 + gap;
  f.x = Math.round(best.w.x1 + best.ux * t + nx * off); f.y = Math.round(best.w.y1 + best.uy * t + ny * off);
  return true;
}
function hitFurn(pt) {
  const list = cur().furniture || [];
  for (let i = list.length - 1; i >= 0; i--) {
    const f = list[i], a = -(f.rot || 0) * Math.PI / 180, dx = pt.x - f.x, dy = pt.y - f.y;
    const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
    if (Math.abs(lx) <= f.w / 2 && Math.abs(ly) <= f.d / 2) return f;
  }
  return null;
}
function furnPicker() {
  if (P.showOriginal) return toast('במצב "לפני" אי אפשר לערוך');
  const cats = [...new Set(Object.values(FURN).map(f => f.cat))].filter(c => c !== '__hidden');
  modal('🛋️ ספריית ריהוט וסניטריה', cats.map(c => `<h3 style="margin-top:10px">${c}</h3><div class="thumbs">${Object.entries(FURN).filter(([, f]) => f.cat === c).map(([k, f]) => {
    const pad = 30, vw = f.w + pad * 2, vh = f.d + pad * 2;
    return `<div class="t" data-k="${k}" style="background:#fff;aspect-ratio:auto;padding:4px;text-align:center"><svg viewBox="${-pad} ${-pad} ${vw} ${vh}" style="width:100%;height:70px"><g fill="#fff" stroke="#4a433d" stroke-width="${Math.max(vw, vh) / 90}">${f.svg(f.w, f.d)}</g></svg><div style="font-size:11px;line-height:1.2">${f.name}<br><span class="muted">${f.w}×${f.d}</span></div></div>`;
  }).join('')}</div>`).join('') + '<div class="muted" style="margin-top:10px">מידות לפי חוברת הריהוט של הקורס. אפשר לשנות מידה אחרי ההנחה.</div>', (b, close) => {
    b.querySelectorAll('[data-k]').forEach(el => el.onclick = () => { P.furnType = el.dataset.k; close(); setTool('furn'); toast(`נוגעים בתוכנית כדי להניח: ${FURN[P.furnType].name}`); });
  });
}
function onTap(pt) {
  if (P.tool === 'infra') { infraTap(pt); return; }
  if (P.tool === 'room') { roomTap(pt); return; }
  if (P.tool === 'furn' && P.furnType) {
    const d = FURN[P.furnType];
    const f = { id: 'f' + uid(), type: P.furnType, x: Math.round(pt.x / 5) * 5, y: Math.round(pt.y / 5) * 5, rot: 0, w: d.w, d: d.d };
    P.plan.furniture.push(f); P.sel = { kind: 'furn', id: f.id }; P.tool = 'select'; P.furnType = null;
    changed(); setTool('select'); renderProps(); return;
  }
  if (P.tool === 'select') { const f = hitFurn(pt); if (f) { P.sel = { kind: 'furn', id: f.id }; draw(); renderProps(); return; } }
  if (P.tool === 'door' || P.tool === 'window') {
    const h = hitWall(pt); if (!h) return toast('נוגעים על קיר');
    const r = openingRule(h.w, P.tool); if (!checkRule(r)) return;
    const d = OPENING_DEF[P.tool], L = len(h.w);
    const width = Math.min(d.width, L - 10); if (width < 40) return toast('הקיר קצר מדי לפתח');
    const pos = Math.max(width / 2, Math.min(L - width / 2, h.pos));
    if (!infraOpenCheck(h.w, pos, width)) return;
    const o = { id: 'o' + uid(), wallId: h.w.id, kind: P.tool, pos, width, height: d.height, sill: d.sill };
    P.plan.openings.push(o); P.sel = { kind: 'opening', id: o.id }; changed(); draw(); renderProps(); return;
  }
  if (infraTap(pt)) return;
  const o = hitOpening(pt); if (o) { P.sel = { kind: 'opening', id: o.id }; draw(); renderProps(); return; }
  const h = hitWall(pt); if (!h && roomTap(pt)) return; P.sel = h ? { kind: 'wall', id: h.w.id } : null; draw(); renderProps();
}

// ---------------- פאנל מאפיינים ----------------
function renderFBar() {
  const bar = $('#fbar'); if (!bar) return; if (infraBar(bar) || roomBar(bar)) return; const f = selFurn(), wsel = selWall();
  if (P.tool === 'magic' && !P.showOriginal) {
    bar.style.display = 'flex';
    bar.innerHTML = `<div class="muted" style="width:100%;text-align:center;font-size:12px">מקיפים באצבע את האזור העקום ✍️</div><button class="btn sm" id="mgAll">🪄 יישור כל התוכנית</button><button class="btn sec sm" id="mgX">✓ סיום</button>`;
    $('#mgAll', bar).onclick = () => { const n = straighten(P.plan.walls.filter(w => changeRule(w)?.level !== 'red')); changed(); draw(); toast(magicMsg(n), 4500); };
    $('#mgX', bar).onclick = () => setTool('select');
    return;
  }
  if (wsel && changeRule(wsel)?.level !== 'red') {
    bar.style.display = 'flex';
    bar.innerHTML = `<button class="btn sec sm" data-n="0,-1">▲</button><button class="btn sec sm" data-n="0,1">▼</button><button class="btn sec sm" data-n="1,0">▶</button><button class="btn sec sm" data-n="-1,0">◀</button><button class="btn sec sm" id="wcopy">⧉ העתקה</button><button class="btn sm" id="fok">✓</button>
      <div style="width:100%;display:flex;gap:4px;justify-content:center;align-items:center;flex-wrap:wrap"><span style="font-size:12px">עובי:</span>${thickStd().map(t => `<button class="chip${wsel.thick === t ? ' on' : ''}" data-th="${t}" title="1:${AID().scale || 50}: ${+(t / scaleTick()).toFixed(1)} פסים בסרגל" style="padding:3px 8px;font-size:12px;line-height:1.1">${t}<br><small style="opacity:.6;font-size:9px">${t % scaleTick() ? +(t / scaleTick()).toFixed(1) + ' פס' : '|'.repeat(t / scaleTick())}</small></button>`).join('')}<input id="thC" type="number" inputmode="numeric" placeholder="אחר" style="width:62px;padding:4px 6px;font-size:12px"></div>
      <div class="muted" style="width:100%;text-align:center;font-size:11px">גוררים את הקיר (✥) להזזה · גוררים עיגול בקצה לשינוי אורך וכיוון · חצים = ס"מ אחד</div>`;
    const links = [...linkedEnds(wsel, 1), ...linkedEnds(wsel, 2)];
    bar.querySelectorAll('[data-n]').forEach(b => {
      const [dx, dy] = b.dataset.n.split(',').map(Number); let t = null, n = 0;
      const step = () => { const k = n++ > 8 ? 5 : 1; moveWallBy(wsel, dx * k, dy * k, links); draw(); };
      b.onpointerdown = (e) => { e.preventDefault(); n = 0; step(); t = setInterval(step, 120); };
      const stop = () => { if (t) { clearInterval(t); t = null; changed(); draw(); renderProps(); } };
      b.onpointerup = stop; b.onpointerleave = stop; b.onpointercancel = stop;
    });
    $('#fok', bar).onclick = () => { P.sel = null; draw(); renderProps(); };
    $('#wcopy', bar).onclick = () => copyWallDialog(wsel);
    const setTh = (t) => { if (!(t >= 3 && t <= 100)) return; const cr = changeRule(wsel); if (cr?.level === 'red') return toast(cr.msg); wsel.thick = t; changed(); draw(); renderProps(); toast(`עובי הקיר: ${t} ס"מ`); };
    bar.querySelectorAll('[data-th]').forEach(c => c.onclick = () => setTh(+c.dataset.th));
    $('#thC', bar).onchange = e => setTh(+e.target.value);
    return;
  }
  if (!f) { bar.style.display = 'none'; return; }
  bar.style.display = 'flex';
  bar.innerHTML = `<button class="btn sec sm" data-n="0,-1">▲</button><button class="btn sec sm" data-n="0,1">▼</button><button class="btn sec sm" data-n="1,0">▶</button><button class="btn sec sm" data-n="-1,0">◀</button>
    <button class="btn sec sm" data-r="-15">⟲15°</button><button class="btn sec sm" data-r="15">⟳15°</button><button class="btn sec sm" data-r="90">⟳90°</button><button class="btn sec sm" id="fwall">⇥ לקיר</button><button class="btn sm" id="fok">✓</button>`;
  const done = () => { P.nudging = false; changed(); draw(); renderProps(); };
  bar.querySelectorAll('[data-n]').forEach(b => {
    const [dx, dy] = b.dataset.n.split(',').map(Number); let t = null, n = 0;
    const step = () => { const k = n++ > 8 ? 5 : 1; f.x += dx * k; f.y += dy * k; P.nudging = true; draw(); };
    b.onpointerdown = (e) => { e.preventDefault(); n = 0; step(); t = setInterval(step, 120); };
    const stop = () => { if (t) { clearInterval(t); t = null; done(); } };
    b.onpointerup = stop; b.onpointerleave = stop; b.onpointercancel = stop;
  });
  bar.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { f.rot = (((f.rot || 0) + +b.dataset.r) % 360 + 360) % 360; done(); });
  $('#fwall', bar).onclick = () => { if (snapToWall(f)) { done(); toast('הוצמד לקיר הקרוב (גב לקיר)'); } };
  $('#fok', bar).onclick = () => { P.sel = null; P.nudging = false; draw(); renderProps(); };
}
function renderProps() {
  renderFBar();
  { const bar = $('#fbar'); document.body.classList.remove('propsOpen');
    if (P.fs && P.sel && bar && bar.style.display !== 'none' && !$('#fsProps', bar)) { const b = document.createElement('button'); b.className = 'btn sec sm'; b.id = 'fsProps'; b.textContent = '📝 פרטים'; b.onclick = () => document.body.classList.toggle('propsOpen'); bar.insertBefore(b, bar.querySelector('#fok') || null); }
    else if (P.fs && P.sel && bar && bar.style.display === 'none') { bar.style.display = 'flex'; bar.innerHTML = '<button class="btn sec sm" id="fsProps">📝 פרטים</button><button class="btn sm" id="fok">✓</button>'; $('#fsProps', bar).onclick = () => document.body.classList.toggle('propsOpen'); $('#fok', bar).onclick = () => { P.sel = null; draw(); renderProps(); }; } }
  const box = $('#props'); if (!box) return;
  const pl = cur(), ro = P.showOriginal;
  if (!P.sel) { box.innerHTML = ''; return; }
  if (P.sel.kind === 'furn') {
    const f = (pl.furniture || []).find(x => x.id === P.sel.id); if (!f) { box.innerHTML = ''; return; }
    const def = FURN[f.type], cl = clearances(f, pl), rule = FURN_RULES[f.type], issues = [];
    const sideTxt = (v) => v === Infinity ? 'אין קיר' : (v < 3 ? 'צמוד לקיר' : fmt(v) + ' ס"מ');
    if (rule) { // טווח: פחות מהמינימום = צפוף מדי · יותר מהמקסימום (כשיש קיר) = רחוק מדי
      const chk = (n, v, mn, mx) => { if (v < mn) issues.push(`${n}: ${sideTxt(v)} — מינימום ${mn}`); else if (mx > 0 && v < Infinity && v > mx) issues.push(`${n}: ${sideTxt(v)} — מקסימום ${mx}`); };
      if (rule.all) for (const [n, v] of [['אחור', cl.back], ['חזית', cl.front], ['ימין', cl.right], ['שמאל', cl.left]]) chk(n, v, rule.all, rule.maxAll);
      if (rule.corners) { // גם מהשפיץ (פינת השולחן) לקיר — חשוב כשהשולחן מסובב או קרוב לפינה
        const cd = cornerGap(f, pl); if (cd < rule.all) issues.push(`פינת השולחן: ${sideTxt(cd)} מהקיר — מינימום ${rule.all}`); }
      if (rule.front) chk('חזית', cl.front, rule.front, rule.frontMax);
      if (rule.side) {
        const sides = [cl.left, cl.right];
        if (rule.anySide) chk('צד פתוח', Math.max(...sides), rule.side, rule.sideMax);
        else for (const [i, v] of sides.entries()) chk(i ? 'ימין' : 'שמאל', v, rule.side, rule.sideMax);
      }
    }
    const ed = (k, v) => v === Infinity ? `<div><label>${k[1]}</label><input disabled value="אין קיר"></div>` : `<div><label>${k[1]}</label><input type="number" inputmode="numeric" data-cl="${k[0]}" value="${Math.round(v)}" ${ro ? 'disabled' : ''}></div>`;
    box.innerHTML = `<div class="card"><h3>🛋️ ${esc(f.name || def.name)}</h3>
      <div class="grid2"><div><label>רוחב (ס"מ)</label><input id="fw" type="number" inputmode="numeric" value="${f.w}" ${ro ? 'disabled' : ''}></div>
        <div><label>עומק (ס"מ)</label><input id="fd" type="number" inputmode="numeric" value="${f.d}" ${ro ? 'disabled' : ''}></div></div>
      <label>📏 מרחק מהקירות (ס"מ) — אפשר להקליד מספר מדויק</label>
      <div class="grid2">${ed(['front', 'חזית'], cl.front)}${ed(['back', 'גב'], cl.back)}${ed(['right', 'ימין'], cl.right)}${ed(['left', 'שמאל'], cl.left)}</div>
      <div class="grid2" style="margin-top:6px"><div><label>זווית (°)</label><input id="frotv" type="number" inputmode="numeric" value="${Math.round(f.rot || 0)}" ${ro ? 'disabled' : ''}></div><div></div></div>
      ${issues.length ? `<div class="rule orange" style="margin-top:8px"><span class="dot orange"></span><div><b>מרווח מחוץ לטווח המומלץ</b><br>${issues.map(esc).join('<br>')}<br><span class="muted">${esc(rule.msg)}</span></div></div>` : rule ? `<div class="rule green" style="margin-top:8px"><span class="dot green"></span><div>המרווחים תקינים ✓</div></div>` : ''}
      ${ro ? '' : `<div class="grid2" style="margin-top:10px"><button class="btn sec" id="fdup">⧉ שכפול</button><button class="btn danger" id="fdel">מחיקה</button></div>
      <div class="muted" style="margin-top:6px">גוררים את הפריט באצבע · העיגול ⟳ מסובב בכל זווית · החצים בתחתית התוכנית מזיזים בס"מ אחד</div>`}</div>`;
    if (ro) return;
    const upd = () => { changed(); draw(); setTimeout(renderProps, 0); };
    $('#fw').onchange = e => { const v = +e.target.value; if (v > 0) { f.w = v; upd(); } };
    $('#fd').onchange = e => { const v = +e.target.value; if (v > 0) { f.d = v; upd(); } };
    $('#frotv').onchange = e => { f.rot = ((+e.target.value % 360) + 360) % 360; upd(); };
    box.querySelectorAll('[data-cl]').forEach(inp => inp.onchange = () => {
      const k = inp.dataset.cl, want = +inp.value, now = clearances(f, cur())[k]; if (!(want >= 0) || now === Infinity) return;
      const a = (f.rot || 0) * Math.PI / 180, [dx, dy] = { front: [0, 1], back: [0, -1], left: [-1, 0], right: [1, 0] }[k];
      const mv = now - want; f.x = Math.round((f.x + (dx * Math.cos(a) - dy * Math.sin(a)) * mv) * 10) / 10; f.y = Math.round((f.y + (dx * Math.sin(a) + dy * Math.cos(a)) * mv) * 10) / 10; upd();
    });
    $('#fdup').onclick = () => { const n = { ...f, id: 'f' + uid(), x: f.x + 30, y: f.y + 30 }; P.plan.furniture.push(n); P.sel = { kind: 'furn', id: n.id }; upd(); };
    $('#fdel').onclick = () => { P.plan.furniture = P.plan.furniture.filter(x => x !== f); P.sel = null; upd(); };
    return;
  }
  if (P.sel.kind === 'wall') {
    const w = pl.walls.find(x => x.id === P.sel.id); if (!w) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="card"><h3>🧱 קיר · ${fmt(len(w))} ס"מ</h3>
      <label>סוג הקיר</label><select id="wt" ${ro ? 'disabled' : ''}>${Object.entries(WALL_TYPES).map(([k, v]) => `<option value="${k}" ${w.type === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select>
      <div class="grid2"><div><label>אורך (ס"מ)</label><input id="wl" type="number" inputmode="numeric" value="${fmt(len(w))}" ${ro ? 'disabled' : ''}></div>
        <div><label>עובי (ס"מ)</label><input id="wk" type="number" inputmode="numeric" value="${w.thick}" ${ro ? 'disabled' : ''}></div></div>
      <div class="grid2"><div><label>זווית (°)</label><input id="wa" type="number" inputmode="numeric" value="${Math.round(((Math.atan2(w.y2 - w.y1, w.x2 - w.x1) * 180 / Math.PI) + 360) % 360)}" ${ro || changeRule(w)?.level === 'red' ? 'disabled' : ''}></div><div></div></div>
      ${ro ? '' : '<div class="muted" style="margin-top:6px">✥ גוררים את הקיר להזזה · העיגולים בקצוות = שינוי אורך וכיוון (נצמד לישר ולקירות אחרים) · קירות מחוברים זזים איתו</div>'}
      ${(() => { const r = WR(w), L = { red: 'אסור', orange: 'באזהרה', green: 'מותר' }; return r.open === 'green' && r.change === 'green' && r.remove === 'green' ? '' : `<div class="rule ${[r.open, r.change, r.remove].includes('red') ? 'red' : 'orange'}" style="margin-top:8px"><span class="dot ${[r.open, r.change, r.remove].includes('red') ? 'red' : 'orange'}"></span><div>${esc(r.name)} לפי ספר הכללים: פתח — ${L[r.open]} · הזזה/שינוי — ${L[r.change]} · הריסה — ${L[r.remove]}</div></div>`; })()}
      ${w.type === 'unknown' ? '<div class="rule orange" style="margin-top:8px"><span class="dot orange"></span><div>לא ידוע אם הקיר נושא. כדאי לבדוק ולסמן.</div></div>' : ''}
      ${ro ? '' : '<div class="grid2" style="margin-top:10px"><button class="btn sec" id="wcp">⧉ העתקת קיר</button><button class="btn danger" id="wdel">מחיקת הקיר</button></div>'}</div>`;
    if (ro) return;
    $('#wt').onchange = e => {
      const nt = e.target.value;
      if (w.type === 'mamad' && nt !== 'mamad' && !confirm('לשנות סוג של קיר ממ"ד? עושים את זה רק אם הסימון היה טעות.')) { e.target.value = w.type; return; }
      w.type = nt; w.thick = WALL_TYPES[nt].thick; changed(); draw(); renderProps();
    };
    $('#wk').onchange = e => { w.thick = Math.max(5, +e.target.value || w.thick); changed(); draw(); };
    $('#wa').onchange = e => { // מסובב סביב נקודת ההתחלה; קירות שמחוברים לקצה השני נמשכים איתו
      const a = (+e.target.value || 0) * Math.PI / 180, L = len(w), links = linkedEnds(w, 2);
      w.x2 = Math.round(w.x1 + Math.cos(a) * L); w.y2 = Math.round(w.y1 + Math.sin(a) * L); for (const [o, k] of links) { o['x' + k] = w.x2; o['y' + k] = w.y2; clampOpenings(o); }
      changed(); draw(); setTimeout(renderProps, 0);
    };
    $('#wl').onchange = e => {
      const nl = +e.target.value; if (!(nl > 0)) return;
      { const cr = changeRule(w); if (cr && !checkRule(cr.level === 'red' ? cr : { level: 'orange', msg: cr.msg.replace('⚠️ ', '') + ' להמשיך בסקיצה?' })) { e.target.value = fmt(len(w)); return; } }
      const L = len(w), ox = w.x2, oy = w.y2;
      w.x2 = w.x1 + (w.x2 - w.x1) / L * nl; w.y2 = w.y1 + (w.y2 - w.y1) / L * nl;
      for (const o of P.plan.walls) if (o !== w) { if (Math.abs(o.x1 - ox) < 1 && Math.abs(o.y1 - oy) < 1) { o.x1 = w.x2; o.y1 = w.y2; } if (Math.abs(o.x2 - ox) < 1 && Math.abs(o.y2 - oy) < 1) { o.x2 = w.x2; o.y2 = w.y2; } }
      changed(); draw(); renderProps();
    };
    $('#wcp').onclick = () => copyWallDialog(w);
    $('#wdel').onclick = () => {
      removeWallFlow(w, () => { P.sel = null; changed(); draw(); renderProps(); });
    };
  } else {
    const o = pl.openings.find(x => x.id === P.sel.id); const w = o && pl.walls.find(x => x.id === o.wallId);
    if (!o || !w) { box.innerHTML = ''; return; }
    const issues = openingIssues(o, w);
    box.innerHTML = `<div class="card"><h3>${o.kind === 'door' ? '🚪 דלת' : '🪟 חלון'}</h3>
      <div class="grid2"><div><label>רוחב (ס"מ)</label><input id="ow" type="number" inputmode="numeric" value="${fmt(o.width)}" ${ro ? 'disabled' : ''}></div>
        <div><label>גובה (ס"מ)</label><input id="oh" type="number" inputmode="numeric" value="${fmt(o.height)}" ${ro ? 'disabled' : ''}></div></div>
      <label>סוג</label><select id="ost" ${ro ? 'disabled' : ''}>${Object.entries(OPENING_STYLES[o.kind]).map(([k, v]) => `<option value="${k}" ${(o.style || (o.kind === 'door' ? 'swing' : 'casement')) === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <div class="grid2"><div><label>מרחק מתחילת הקיר (ס"מ)</label><input id="op" type="number" inputmode="numeric" value="${fmt(o.pos - o.width / 2)}" ${ro ? 'disabled' : ''}></div>
        <div><label>${o.kind === 'window' ? 'גובה אדן (ס"מ)' : 'כיוון פתיחה'}</label>${o.kind === 'window' ? `<input id="os" type="number" inputmode="numeric" value="${fmt(o.sill)}" ${ro ? 'disabled' : ''}>` : `<button class="btn sec full" id="oflip" ${ro ? 'disabled' : ''}>⇄ הפוך</button>`}</div></div>
      ${OPENING_TIPS[o.style || ''] ? `<div class="muted" style="margin-top:6px">💡 ${OPENING_TIPS[o.style]}</div>` : ''}
      ${issues.map(i => `<div class="rule ${i.level}" style="margin-top:8px"><span class="dot ${i.level}"></span><div>${esc(i.msg)}</div></div>`).join('')}
      ${ro ? '' : '<div style="height:10px"></div><button class="btn danger full" id="odel">מחיקה</button>'}</div>`;
    if (ro) return;
    const upd = () => { changed(); draw(); setTimeout(renderProps, 0); };
    $('#ow').onchange = e => { const v = +e.target.value; if (v > 0) { o.width = v; upd(); } };
    $('#oh').onchange = e => { const v = +e.target.value; if (v > 0) { o.height = v; upd(); } };
    $('#op').onchange = e => { const v = +e.target.value; if (v >= 0) { o.pos = v + o.width / 2; upd(); } };
    if ($('#os')) $('#os').onchange = e => { o.sill = Math.max(0, +e.target.value || 0); upd(); };
    if ($('#oflip')) $('#oflip').onclick = () => { o.flip = !o.flip; upd(); };
    $('#ost').onchange = e => { o.style = e.target.value; upd(); };
    $('#odel').onclick = () => {
      if (w.type === 'mamad' && isExisting(w) && WR(w).change !== 'green' && !confirm('זה פתח בקיר ממ"ד (כנראה החלון/הדלת המקוריים של הממ"ד). לפי ספר הכללים אסור לשנות אותם. למחוק מהסקיצה בכל זאת?')) return;
      P.plan.openings = P.plan.openings.filter(x => x !== o); P.sel = null; upd();
    };
  }
}

// מרחק מכל צד של הפריט לקיר הקרוב (קרן מאמצע הצד החוצה)
// המרחק הקצר ביותר מפינות הרהיט (או מהיקף שולחן עגול) לקיר הקרוב — "מהשפיץ לקיר"
function cornerGap(f, pl) {
  const a = (f.rot || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), round = FURN[f.type]?.round;
  const pts = round ? Array.from({ length: 16 }, (_, i) => { const t = i / 16 * Math.PI * 2; return [Math.cos(t) * f.w / 2, Math.sin(t) * f.d / 2]; }) : [[-f.w / 2, -f.d / 2], [f.w / 2, -f.d / 2], [f.w / 2, f.d / 2], [-f.w / 2, f.d / 2]];
  let best = Infinity;
  for (const [lx, ly] of pts) { const x = f.x + lx * ca - ly * sa, y = f.y + lx * sa + ly * ca;
    for (const w of pl.walls) { const ex = w.x2 - w.x1, ey = w.y2 - w.y1, L2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - w.x1) * ex + (y - w.y1) * ey) / L2));
      best = Math.min(best, Math.max(0, Math.hypot(x - (w.x1 + t * ex), y - (w.y1 + t * ey)) - w.thick / 2)); } }
  return best;
}
function clearances(f, pl) {
  const a = (f.rot || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const loc = (lx, ly) => ({ x: f.x + lx * ca - ly * sa, y: f.y + lx * sa + ly * ca });
  const dirs = { back: [0, -1, f.d / 2], front: [0, 1, f.d / 2], left: [-1, 0, f.w / 2], right: [1, 0, f.w / 2] };
  const out = {};
  for (const [k, [dx, dy, half]] of Object.entries(dirs)) {
    let best = Infinity;
    const samples = (k === 'back' || k === 'front') ? [-f.w / 2 + 2, 0, f.w / 2 - 2] : [-f.d / 2 + 2, 0, f.d / 2 - 2];
    for (const t of samples) {
      const o = (k === 'back' || k === 'front') ? loc(t, dy * half) : loc(dx * half, t);
      const v = { x: dx * ca - dy * sa, y: dx * sa + dy * ca };
      for (const w of pl.walls) {
        const ex = w.x2 - w.x1, ey = w.y2 - w.y1, den = v.x * ey - v.y * ex; if (Math.abs(den) < 1e-9) continue;
        const tt = ((w.x1 - o.x) * ey - (w.y1 - o.y) * ex) / den, uu = ((w.x1 - o.x) * v.y - (w.y1 - o.y) * v.x) / den;
        if (tt > -1 && uu >= 0 && uu <= 1) { const L = Math.hypot(ex, ey), cos = Math.abs((v.x * -ey + v.y * ex) / L); best = Math.min(best, Math.max(0, tt - (w.thick / 2) / (cos || 1))); }
      }
    }
    out[k] = best;
  }
  return out;
}



// ---------------- 📐 זיהוי מדויק של תוכנית מודפסת (בלי AI) ----------------
// קירות בתוכנית מקצועית הם שטחים מלאים (אפור/שחור). קווי מידה וטקסט דקים — מסננים אותם.
// כל קיר נשמר בעובי האמיתי שלו, ואין המצאה של דלתות/קירות.
function cvWalls(im) {
  const sc = Math.min(1, 1600 / Math.max(im.width, im.height)), W = Math.round(im.width * sc), H = Math.round(im.height * sc);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(im, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, dark = new Uint8Array(W * H), lum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]; lum[i] = r * .3 + g * .59 + b * .11; dark[i] = lum[i] < 175 ? 1 : 0; }
  // פתיחה מורפולוגית: מוחקים כל מה שדק מ-k פיקסלים (קווי מידה, טקסט, חצים)
  const integ = (m) => { const I = new Int32Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) { let row = 0; for (let xx = 0; xx < W; xx++) { row += m[y * W + xx]; I[(y + 1) * (W + 1) + xx + 1] = I[y * (W + 1) + xx + 1] + row; } } return I; };
  const box = (I, x0, y0, x1, y1) => I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0];
  const open = (m, k) => { const h = k >> 1, I = integ(m), er = new Uint8Array(W * H);
    for (let y = h; y < H - h; y++) for (let xx = h; xx < W - h; xx++) if (box(I, xx - h, y - h, xx + h + 1, y + h + 1) === k * k) er[y * W + xx] = 1;
    const I2 = integ(er), out = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) { const x0 = Math.max(0, xx - h), y0 = Math.max(0, y - h), x1 = Math.min(W, xx + h + 1), y1 = Math.min(H, y + h + 1); if (box(I2, x0, y0, x1, y1) > 0 && m[y * W + xx]) out[y * W + xx] = 1; }
    return out; };
  const k = Math.max(5, Math.round(Math.max(W, H) / 260)); const m = open(dark, k);
  // ריצות ארוכות אופקיות/אנכיות → רצועות קיר
  // עובי הקירות: ברוב הפיקסלים של קיר, ה"ריצה" הקצרה (לרוחב הקיר) = העובי. לוקחים את העובי הגדול הנפוץ
  const runs = []; const lim = Math.max(W, H) / 12;
  for (let y = 0; y < H; y += 2) { let s0 = -1; for (let xx = 0; xx <= W; xx++) { const v = xx < W && m[y * W + xx]; if (v && s0 < 0) s0 = xx; if (!v && s0 >= 0) { if (xx - s0 <= lim) runs.push(xx - s0); s0 = -1; } } }
  for (let xx = 0; xx < W; xx += 2) { let s0 = -1; for (let y = 0; y <= H; y++) { const v = y < H && m[y * W + xx]; if (v && s0 < 0) s0 = y; if (!v && s0 >= 0) { if (y - s0 <= lim) runs.push(y - s0); s0 = -1; } } }
  runs.sort((p, q) => p - q); const maxT = runs[Math.floor(runs.length * 0.9)] || k * 4;
  const minRun = Math.max(k * 3, Math.round(maxT * 2.2)), Hm = new Uint8Array(W * H), Vm = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) { let s0 = -1; for (let xx = 0; xx <= W; xx++) { const v = xx < W && m[y * W + xx]; if (v && s0 < 0) s0 = xx; if (!v && s0 >= 0) { if (xx - s0 >= minRun) for (let t = s0; t < xx; t++) Hm[y * W + t] = 1; s0 = -1; } } }
  for (let xx = 0; xx < W; xx++) { let s0 = -1; for (let y = 0; y <= H; y++) { const v = y < H && m[y * W + xx]; if (v && s0 < 0) s0 = y; if (!v && s0 >= 0) { if (y - s0 >= minRun) for (let t = s0; t < y; t++) Vm[t * W + xx] = 1; s0 = -1; } } }
  // כל רצועה אופקית: לכל עמודה מודדים עובי; רצועה = קיר עם עובי יציב
  const comps = (M) => { const lab = new Int32Array(W * H).fill(-1), out = []; for (let i = 0; i < W * H; i++) { if (!M[i] || lab[i] >= 0) continue; const st = [i]; lab[i] = out.length; let x0 = W, y0 = H, x1 = 0, y1 = 0, n = 0; while (st.length) { const q = st.pop(), qx = q % W, qy = (q / W) | 0; n++; if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy; for (const nb of [q - 1, q + 1, q - W, q + W]) { if (nb < 0 || nb >= W * H || lab[nb] >= 0 || !M[nb]) continue; if ((nb === q - 1 && qx === 0) || (nb === q + 1 && qx === W - 1)) continue; lab[nb] = out.length; st.push(nb); } } out.push({ x0, y0, x1, y1, n }); } return out; };
  const walls = [];
  // לכל רצועה: פרופיל עובי לאורכה. רק קטעים שהעובי שלהם יציב (≥60% מהחציון) הם קיר — כך קו מידה שנוגע בקיר לא "מאריך" אותו
  const dbg = [];
  const strips = (M, horiz) => {
    for (const bb of comps(M)) { dbg.push({ horiz, ...bb });
      const len = horiz ? bb.x1 - bb.x0 + 1 : bb.y1 - bb.y0 + 1, wid = horiz ? bb.y1 - bb.y0 + 1 : bb.x1 - bb.x0 + 1; if (len < minRun || wid < k) continue;
      const cnt = [], cen = [];
      for (let i = 0; i < len; i++) { let n = 0, sum = 0; for (let j = 0; j < wid; j++) { const xx = horiz ? bb.x0 + i : bb.x0 + j, yy = horiz ? bb.y0 + j : bb.y0 + i; if (M[yy * W + xx]) { n++; sum += j; } } cnt.push(n); cen.push(n ? sum / n : 0); }
      const nz = cnt.filter(v => v > 0).sort((p, q) => p - q), med = nz[Math.floor(nz.length / 2)] || 0; if (med < k) continue;
      // מחלקים לקטעים: קטע חדש כשהעובי משתנה (קיר 30 שהופך לקיר 15) — ושומרים כל קטע בעובי שלו
      const push = (i, j) => { if (j - i < Math.max(k * 2, 6)) return; const seg = cnt.slice(i, j).sort((p, q) => p - q), t = seg[Math.floor(seg.length / 2)], cc = cen.slice(i, j).reduce((p, q) => p + q, 0) / (j - i); if (t < k) return;
        walls.push(horiz ? { o: 'h', a: bb.x0 + i, b: bb.x0 + j, c: bb.y0 + cc + 0.5, t } : { o: 'v', a: bb.y0 + i, b: bb.y0 + j, c: bb.x0 + cc + 0.5, t }); };
      let i = 0; while (i < len) { if (cnt[i] < k) { i++; continue; } let j = i, ref = cnt[i], dev = 0;
        while (j < len && cnt[j] >= k) { if (Math.abs(cnt[j] - ref) > Math.max(2, ref * 0.3)) { if (++dev >= k) { j -= dev - 1; break; } } else { dev = 0; ref = ref * 0.9 + cnt[j] * 0.1; } j++; }
        push(i, j); i = Math.max(j, i + 1); }
    }
  };
  strips(Hm, true); strips(Vm, false);
  // שאריות: חלקי קיר קצרים (זיזים, קטעים ליד פתחים) שלא נתפסו כרצועה ארוכה
  { const cov = new Uint8Array(W * H);
    for (const w of walls) { const pad = 2; if (w.o === 'h') { for (let y = Math.max(0, Math.round(w.c - w.t / 2 - pad)); y < Math.min(H, w.c + w.t / 2 + pad); y++) for (let xx = Math.max(0, w.a - pad); xx < Math.min(W, w.b + pad); xx++) cov[y * W + xx] = 1; }
      else { for (let xx = Math.max(0, Math.round(w.c - w.t / 2 - pad)); xx < Math.min(W, w.c + w.t / 2 + pad); xx++) for (let y = Math.max(0, w.a - pad); y < Math.min(H, w.b + pad); y++) cov[y * W + xx] = 1; } }
    const left = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) left[i] = m[i] && !cov[i] ? 1 : 0;
    for (const bb of comps(left)) { const w = bb.x1 - bb.x0 + 1, h = bb.y1 - bb.y0 + 1; if (bb.n < k * k * 1.5 || Math.min(w, h) < k) continue;
      // צד שנוגע בקיר קיים — מחזירים את השוליים שנגזרו (pad) כדי שהזיז יימדד במלואו (בליטה של 13 לא תצא 8)
      const touch = (side) => { for (let q = (side === 'l' || side === 'r' ? bb.y0 : bb.x0); q <= (side === 'l' || side === 'r' ? bb.y1 : bb.x1); q++) { const px = side === 'l' ? bb.x0 - 1 : side === 'r' ? bb.x1 + 1 : q, py = side === 't' ? bb.y0 - 1 : side === 'b' ? bb.y1 + 1 : q; if (px >= 0 && py >= 0 && px < W && py < H && cov[py * W + px] && m[py * W + px]) return 1; } return 0; };
      const x0 = bb.x0 - 2 * touch('l'), x1 = bb.x1 + 2 * touch('r'), y0 = bb.y0 - 2 * touch('t'), y1 = bb.y1 + 2 * touch('b'), ww = x1 - x0 + 1, hh = y1 - y0 + 1;
      if (ww >= hh) walls.push({ o: 'h', a: x0, b: x1 + 1, c: (y0 + y1 + 1) / 2, t: hh, lo: 1 }); else walls.push({ o: 'v', a: y0, b: y1 + 1, c: (x0 + x1 + 1) / 2, t: ww, lo: 1 }); } }
  // עובי מדויק (תת־פיקסל): סוכמים את "כמות הכהות" לרוחב הקיר — שולי הקיר המטושטשים נספרים חלקית, כך 15 לא נמדד כ-12
  for (const w of walls) { const L = w.b - w.a; if (L < 4 || w.lo) continue; const vals = [], cs = [];
    for (let i = Math.round(w.a + L * .2); i < w.a + L * .8; i++) { const ci = Math.round(w.c), px = w.o === 'h' ? i : ci, py = w.o === 'h' ? ci : i; if (px < 0 || py < 0 || px >= W || py >= H) continue; cs.push(lum[py * W + px]); }
    cs.sort((p, q) => p - q); const Lw = cs[Math.floor(cs.length / 2)]; if (!(Lw < 190)) continue; const bg = 250;
    for (let i = Math.round(w.a + L * .2); i < w.a + L * .8; i++) { let sum = 0; const h0 = Math.floor(w.c - w.t / 2 - 3), h1 = Math.ceil(w.c + w.t / 2 + 3);
      for (let j = h0; j <= h1; j++) { const px = w.o === 'h' ? i : j, py = w.o === 'h' ? j : i; if (px < 0 || py < 0 || px >= W || py >= H) continue; sum += Math.max(0, Math.min(1, (bg - lum[py * W + px]) / (bg - Lw))); }
      vals.push(sum); }
    if (vals.length >= 3) { vals.sort((p, q) => p - q); const t2 = vals[Math.floor(vals.length / 2)]; if (t2 > w.t * 0.7 && t2 < w.t * 1.5) w.t = t2; } }
  // חיבור פינות: קצה של קיר אופקי שנוגע בקיר אנכי → נצמד לקו האמצע שלו (וההפך)
  for (const w of walls) for (const e of ['a', 'b']) {
    let best = null;
    for (const o of walls) { if (o.o === w.o || (o.lo && !w.lo)) continue; const within = w.c >= o.a - w.t && w.c <= o.b + w.t; if (!within) continue;
      const dEnd = Math.abs(w[e] - o.c); if (dEnd <= o.t / 2 + w.t * 0.6 + 2 && (!best || dEnd < best.d)) best = { d: dEnd, v: o.c }; }
    if (best) w[e] = best.v; else w[e] = e === 'a' ? w.a + w.t / 2 * 0 : w.b; // קצה חופשי נשאר בקצה הקיר
  }
  return { walls: walls.filter(w => w.b - w.a > w.t * 0.8), W, H, sc, dbg };
}

// תצוגה מקדימה של הזיהוי + קנה מידה + יצירה
function cvImportUI(out, cv, im, dataURL, known, closeAll, tryAI) {
  const ws = cv.walls, tCnt = {}; ws.forEach(w => tCnt[w.t] = (tCnt[w.t] || 0) + (w.b - w.a));
  const longest = ws.slice().sort((p, q) => (q.b - q.a) - (p.b - p.a))[0], maxT = Math.max(...ws.map(w => w.t));
  const kn = (known.match(/(\d+(?:\.\d+)?)/) || [])[1]; const guessCmPx = 30 / maxT; // ניחוש: הקיר העבה ביותר = 30 ס"מ
  const lenPx = longest.b - longest.a;
  out.innerHTML = `<div class="rule green"><span class="dot green"></span><div>זוהו <b>${ws.length} קירות</b> עם העובי האמיתי של כל אחד. קווי מידה וטקסט סוננו. לא נוספו דלתות — פתחים נשארים פתוחים.</div></div>
    <canvas id="cvPrev" style="width:100%;border-radius:10px;margin-top:8px;background:#fff"></canvas>
    <label>האורך האמיתי של הקיר <b style="color:#e74c3c">המודגש באדום</b> (ס"מ, כמו שכתוב בשרטוט)</label>
    <input id="cvLen" type="number" inputmode="numeric" value="${kn ? '' : Math.round(lenPx * guessCmPx / 5) * 5}" placeholder="למשל 524">
    <div class="muted" style="font-size:12px">אפשר גם לתקן אחר כך: ✓ ← "📐 תיקון קנה מידה".</div>
    <button class="btn full" id="cvGo" style="margin-top:10px">🏠 לבנות את התוכנית</button>
    <button class="btn sec full" id="cvAI" style="margin-top:6px">🤖 לא יצא טוב? לנסות עם AI</button>`;
  const c = $('#cvPrev', out), k = Math.min(1, 900 / cv.W); c.width = cv.W * k; c.height = cv.H * k; const x = c.getContext('2d');
  x.globalAlpha = .35; x.drawImage(im, 0, 0, c.width, c.height); x.globalAlpha = 1;
  for (const w of ws) { x.strokeStyle = w === longest ? '#e74c3c' : w.t >= maxT * 0.85 ? '#2c3e50' : '#2e86de'; x.lineWidth = Math.max(2, w.t * k * 0.8); x.beginPath();
    if (w.o === 'h') { x.moveTo(w.a * k, w.c * k); x.lineTo(w.b * k, w.c * k); } else { x.moveTo(w.c * k, w.a * k); x.lineTo(w.c * k, w.b * k); } x.stroke(); }
  $('#cvAI', out).onclick = tryAI;
  $('#cvGo', out).onclick = async () => {
    const L = +$('#cvLen', out).value; if (!(L > 0)) return toast('מקלידים את האורך של הקיר האדום');
    const cmPx = L / lenPx, r5 = v => Math.round(v), T = (t, len) => { const cm = t * cmPx; return len * cmPx < Math.max(45, cm * 1.5) ? Math.max(5, Math.round(cm)) : snapThick(cm); }; // קיר = עובי תקני; זיז/בליטה קצרה = המידה שנמדדה
    const walls = ws.map(w => { const t = T(w.t, w.b - w.a), type = t >= 25 ? 'exterior' : 'interior';
      return w.o === 'h' ? { id: 'w' + uid(), x1: r5(w.a * cmPx), y1: r5(w.c * cmPx), x2: r5(w.b * cmPx), y2: r5(w.c * cmPx), thick: t, type } : { id: 'w' + uid(), x1: r5(w.c * cmPx), y1: r5(w.a * cmPx), x2: r5(w.c * cmPx), y2: r5(w.b * cmPx), thick: t, type }; });
    if (P.plan.walls.length && !confirm(`להחליף את מה שכבר משורטט ב-${walls.length} הקירות שזוהו? (אפשר לבטל ב-↶)`)) return;
    P.plan.walls = walls; P.plan.openings = [];
    P.plan.bg = { img: await putImg(dataURL), w: im.width, h: im.height, scale: cmPx * cv.sc, x: 0, y: 0, opacity: 0.3 };
    P.plan.original = clone({ walls: P.plan.walls, openings: [], furniture: P.plan.furniture || [] }); P.showOriginal = false; // תוכנית שהועלתה = "מצב קיים": ספר הכללים חל על הקירות שלה
    changed(); P.fitted = null; closeAll(); rerender();
    const ts = [...new Set(walls.map(w => w.thick))].sort((p, q) => q - p);
    modal('✓ התוכנית נבנתה', `<div class="rule green"><span class="dot green"></span><div>${walls.length} קירות · עוביים שזוהו: ${ts.join(', ')} ס"מ</div></div>
      <div class="rule orange" style="margin-top:8px"><span class="dot orange"></span><div>התוכנית נשמרה כ"מצב קיים" — מעכשיו ספר הכללים שומר על הקירות שלה. השלב הבא: לסמן אילו קירות נושאים / ממ"ד (לוחצים על קיר), ואיפה עוברים חשמל ומים (⚡ תשתיות, או 🤖 זיהוי סימונים).</div></div><div class="muted" style="margin-top:8px">קירות של 25 ס"מ ומעלה סומנו כחיצוניים, השאר כפנימיים. לוחצים על קיר כדי לשנות סוג (נושא / ממ"ד) או עובי. דלתות וחלונות מוסיפים בכלים 🚪 🪟 — במקומות הפתוחים בקיר.</div>
      <button class="btn full" style="margin-top:10px" id="ap3d">🏠 לראות בתלת־ממד</button>`, (b2, c2) => { $('#ap3d', b2).onclick = () => { c2(); open3D(P.plan); }; });
  };
}
// ---------------- 🤖 זיהוי תוכנית מתמונה (AI) ----------------
// מצלמים / מעלים תוכנית (מודפסת, PDF או שרטוט בעיפרון). ה-AI מחזיר קירות ופתחים,
// התמונה נשארת ברקע מתחת — כך רואים מיד איפה צריך לתקן.
function aiPlanFromImage() {
  if (P.showOriginal) return toast('במצב "לפני" אי אפשר לערוך');
  modal('📐 זיהוי תוכנית מתמונה', `
    <div class="muted"><b>תוכנית מודפסת / PDF</b> (קירות מלאים באפור או שחור): זיהוי מדויק — כל קיר בעובי האמיתי שלו, בלי המצאות. <b>שרטוט בעיפרון</b>: זיהוי עם AI (פחות מדויק).</div>
    <div class="grid2" style="margin-top:10px"><button class="btn" id="apCam">📷 צילום</button><button class="btn sec" id="apGal">🖼️ תמונה / PDF</button></div>
    <label>מידה ידועה (לא חובה — אם אין מידות כתובות)</label>
    <input id="apKnown" placeholder="למשל: הקיר העליון 640 ס&quot;מ, או רוחב הדירה 9 מטר">
    <div id="apOut" style="margin-top:10px"></div>`, (b, close) => {
    const run = async (file, forceAI) => {
      if (!file) return; const out = $('#apOut', b);
      out.innerHTML = '<div style="text-align:center"><div class="spinner"></div><span id="apSt">מכין את התמונה…</span></div>';
      try {
        const dataURL = (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) ? await pdfToImage(file) : await compressImage(file, 2400, 0.92);
        const im = await new Promise((res, rej) => { const x = new Image(); x.onload = () => res(x); x.onerror = rej; x.src = dataURL; });
        const W = im.width, H = im.height, known = $('#apKnown', b).value.trim();
        if (!forceAI) { const cv = cvWalls(im); if (cv.walls.length >= 3) return cvImportUI(out, cv, im, dataURL, known, close, () => run(file, true)); }
        if (!(S.settings.apiKey || '').trim()) throw new Error('לא זוהו קירות מלאים בתמונה. לשרטוט בעיפרון צריך מפתח AI בהגדרות.');
        const prompt = `You are an expert architectural drafter. Read this floor plan image (it may be a printed plan, CAD export, or a hand pencil sketch) and extract its geometry.
Coordinates: use normalized image coordinates 0-1000 for x (left→right) and 0-1000 for y (top→bottom), measured on the wall CENTER LINES.
Return ONLY JSON:
{"walls":[{"x1":n,"y1":n,"x2":n,"y2":n,"kind":"exterior|interior|mamad","thick_cm":10|15|20|25|30}],
 "openings":[{"wall":index,"kind":"door|window","t":0..1 position of the opening center along the wall from (x1,y1),"width_cm":n}],
 "scale":{"x1":n,"y1":n,"x2":n,"y2":n,"cm":n} — ONE clearly written dimension in the drawing (its two end points in the same normalized coords and its real length in cm; convert meters to cm) or null,
 "rooms":[{"name":"Hebrew room name if written","x":n,"y":n}],
 "notes":"short Hebrew note about what was unclear"}
Rules: include every wall segment (split walls at corners and T-junctions); straight walls should be exactly horizontal/vertical when they look so; wall thickness is ALWAYS one of 10, 15, 20, 25, 30 cm (on a 1:50 plan each ruler tick is 5cm: 10=2 ticks, 15=3, 20=4, 25=5, 30=6) — exterior usually 25, interior 10, a safe room (ממ"ד) 30; do not invent walls; ignore furniture, text and dimension lines as walls.${known ? '\nThe user says this known dimension: ' + known : ''}`;
        const st = (m) => { const e = $('#apSt', b); if (e) e.textContent = m; };
        st('ה-AI קורא את התוכנית…');
        const h = dataURL.split(',');
        const txt = await geminiText([{ text: prompt }, { inline_data: { mime_type: h[0].match(/data:(.*?);/)?.[1] || 'image/jpeg', data: h[1] } }], true, (m) => st('ה-AI קורא את התוכנית… ' + m), { timeout: 150000 });
        let j; try { j = JSON.parse(txt.replace(/^```json|```$/g, '').trim()); } catch { throw new Error('התשובה של ה-AI לא הייתה תקינה. נסו שוב או צלמו ברור יותר.'); }
        const walls0 = (j.walls || []).filter(w => [w.x1, w.y1, w.x2, w.y2].every(v => typeof v === 'number'));
        if (!walls0.length) throw new Error('לא זוהו קירות בתמונה. נסו צילום ישר וברור יותר, עם קווים כהים.');
        // קנה מידה: ס"מ לפיקסל
        const px = (x, y) => ({ x: x / 1000 * W, y: y / 1000 * H });
        let cmPerPx = null, scaleNote = '';
        if (j.scale && j.scale.cm > 0) { const a = px(j.scale.x1, j.scale.y1), c = px(j.scale.x2, j.scale.y2), d = Math.hypot(c.x - a.x, c.y - a.y); if (d > 5) { cmPerPx = j.scale.cm / d; scaleNote = `קנה המידה נלקח מהמידה ${Math.round(j.scale.cm)} ס"מ שכתובה בשרטוט.`; } }
        if (!cmPerPx) {
          const m = known.match(/(\d+(?:\.\d+)?)\s*(מ|מטר|m)?/); let cm = m ? +m[1] * (m[2] || +m[1] < 30 ? 100 : 1) : 0;
          const xs = walls0.flatMap(w => [w.x1, w.x2]); const spanPx = (Math.max(...xs) - Math.min(...xs)) / 1000 * W;
          cmPerPx = (cm || 1000) / spanPx; scaleNote = cm ? `קנה המידה לפי מה שכתבת: הרוחב הכולל ${Math.round(cm)} ס"מ.` : '⚠️ לא נמצאה מידה — הנחתי שרוחב הדירה 10 מטר. כדאי לכייל: "📏 כיול קנה מידה".';
        }
        const T = { exterior: ['exterior', 25], interior: ['interior', 10], mamad: ['mamad', 30] };
        let walls = walls0.map(w => { const a = px(w.x1, w.y1), c = px(w.x2, w.y2), [type, th] = T[w.kind] || T.interior;
          return { id: 'w' + uid(), x1: a.x * cmPerPx, y1: a.y * cmPerPx, x2: c.x * cmPerPx, y2: c.y * cmPerPx, thick: snapThick(w.thick_cm || th), type }; });
        // יישור: כמעט אופקי/אנכי → ישר; חיבור קצוות קרובים
        for (const w of walls) { const dx = w.x2 - w.x1, dy = w.y2 - w.y1; if (Math.abs(dy) < Math.abs(dx) * 0.09) { const y = (w.y1 + w.y2) / 2; w.y1 = w.y2 = y; } else if (Math.abs(dx) < Math.abs(dy) * 0.09) { const x = (w.x1 + w.x2) / 2; w.x1 = w.x2 = x; } }
        const pts = walls.flatMap(w => [[w, 1], [w, 2]]);
        for (let i = 0; i < pts.length; i++) for (let k = i + 1; k < pts.length; k++) {
          const [a, ai] = pts[i], [c, ci] = pts[k]; const ax = a['x' + ai], ay = a['y' + ai], cx = c['x' + ci], cy = c['y' + ci];
          if (Math.hypot(ax - cx, ay - cy) < 25) { const mx = (ax + cx) / 2, my = (ay + cy) / 2; a['x' + ai] = c['x' + ci] = mx; a['y' + ai] = c['y' + ci] = my; }
        }
        for (const w of walls) for (const k of ['x1', 'y1', 'x2', 'y2']) w[k] = Math.round(w[k]);
        walls = walls.filter(w => len(w) > 20);
        const openings = [];
        for (const o of (j.openings || [])) {
          const w = walls[o.wall]; if (!w || !(o.t >= 0 && o.t <= 1)) continue; const L = len(w), kind = o.kind === 'window' ? 'window' : 'door';
          const d = OPENING_DEF[kind], width = Math.min(L - 10, Math.max(50, Math.round(o.width_cm || d.width))); if (width < 40) continue;
          openings.push({ id: 'o' + uid(), wallId: w.id, kind, pos: Math.max(width / 2, Math.min(L - width / 2, o.t * L)), width, height: d.height, sill: d.sill });
        }
        if (P.plan.walls.length && !confirm(`זוהו ${walls.length} קירות ו-${openings.length} פתחים. להחליף את מה שכבר משורטט? (אפשר לבטל אחר כך ב-↶)`)) { out.innerHTML = ''; return; }
        P.plan.walls = walls; P.plan.openings = openings;
        if (P.plan.bg?.img) {} // הרקע הקודם נשאר במאגר — כדי שביטול יחזיר אותו
        P.plan.bg = { img: await putImg(dataURL), w: W, h: H, scale: cmPerPx, x: 0, y: 0, opacity: 0.35 };
        P.plan.original = clone({ walls: P.plan.walls, openings: P.plan.openings, furniture: P.plan.furniture || [] }); P.showOriginal = false;
        changed(); P.fitted = null; close(); rerender();
        modal('✓ התוכנית זוהתה', `<div class="rule green"><span class="dot green"></span><div>${walls.length} קירות · ${openings.length} פתחים${(j.rooms || []).length ? ' · חדרים: ' + j.rooms.map(r => esc(r.name || '')).filter(Boolean).join(', ') : ''}</div></div>
          <div class="muted" style="margin-top:8px">${esc(scaleNote)}</div>${j.notes ? `<div class="muted" style="margin-top:6px">📝 ${esc(j.notes)}</div>` : ''}
          <div class="muted" style="margin-top:8px">התמונה המקורית מוצגת חלש מתחת לקירות — משווים ומתקנים: לוחצים על קיר כדי לשנות סוג/עובי, ↶ מבטל. כשהכל נראה טוב — "🏠 תלת־ממד".</div>
          <button class="btn full" style="margin-top:10px" id="ap3d">🏠 לראות בתלת־ממד</button>`, (b2, c2) => { $('#ap3d', b2).onclick = () => { c2(); open3D(P.plan); }; });
      } catch (e) { out.innerHTML = `${errBox(e, '')}${typeof aiLogHtml === 'function' ? aiLogHtml() : ''}`; }
    };
    $('#apCam', b).onclick = async () => { const f = await pickFiles(false, true); run(f[0]); };
    $('#apGal', b).onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*,application/pdf'; i.onchange = () => run(i.files[0]); i.click(); };
  });
}

// ---------------- סרטוט רקע (תמונה / PDF) ----------------
function pickBackground() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*,application/pdf';
  i.onchange = async () => {
    const f = i.files[0]; if (!f) return;
    toast('טוען את הסרטוט…');
    try {
      let dataURL;
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) dataURL = await pdfToImage(f);
      else dataURL = await compressImage(f, 2400, 0.9);
      const im = await new Promise((res, rej) => { const x = new Image(); x.onload = () => res(x); x.onerror = rej; x.src = dataURL; });
      if (P.plan.bg?.img) await delImg(P.plan.bg.img);
      // הנחה התחלתית: רוחב התמונה = 12 מטר. אחר כך מכיילים.
      P.plan.bg = { img: await putImg(dataURL), w: im.width, h: im.height, scale: 1200 / im.width, x: 0, y: 0, opacity: 0.5 };
      changed(); P.fitted = null; rerender();
      setTimeout(() => { P.calib = { a: null }; setTool('calib'); toast('עכשיו מכיילים: נוגעים בשני קצוות של מידה ידועה בסרטוט.', 4500); }, 300);
    } catch (e) { toast('לא הצלחתי לפתוח את הקובץ: ' + e.message, 4000); }
  };
  i.click();
}
async function pdfToImage(file) {
  const pdfjs = await import('./vendor/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs', location.href).href;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const page = await doc.getPage(1);
  const v0 = page.getViewport({ scale: 1 }); const sc = Math.min(3, 2400 / Math.max(v0.width, v0.height));
  const vp = page.getViewport({ scale: sc });
  const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  return c.toDataURL('image/jpeg', 0.9);
}

// ---------------- תלת־ממד ----------------
// חומרים: ריצוף (מרקם מצויר או תמונה מהקטלוג) וצבע קירות — נשמרים בתוכנית
const FLOORS = {
  oak: { name: 'פרקט אלון', c: ['#c9a27a', '#b98f66', '#d4b08a'], kind: 'planks' },
  walnut: { name: 'פרקט אגוז', c: ['#7a5638', '#6a4a30', '#86603f'], kind: 'planks' },
  herring: { name: 'פרקט שברון', c: ['#c7a07a', '#b48c64', '#d2ae88'], kind: 'herring' },
  tileL: { name: 'אריח בהיר 60×60', c: ['#ece7e0', '#e4ded6'], kind: 'tile', size: 60 },
  tileG: { name: 'אריח אפור 80×80', c: ['#a7a39e', '#9d9993'], kind: 'tile', size: 80 },
  tileD: { name: 'אריח כהה 120×60', c: ['#4f4b47', '#45423e'], kind: 'tile', size: 120, h: 60 },
  marble: { name: 'שיש לבן', c: ['#f1efec', '#d8d3cd'], kind: 'marble' },
  concrete: { name: 'בטון מוחלק', c: ['#b9b5af', '#aca8a2'], kind: 'concrete' }
};
const PAINTS = [['#efeae3', 'לבן שבור'], ['#ffffff', 'לבן'], ['#e8dccb', 'שמנת'], ['#d9cbb6', 'בז׳'], ['#c9c3b8', 'אפור חם'], ['#a9b3ad', 'מרווה'], ['#9fb2c4', 'כחול אפרפר'], ['#d8b4a0', 'אפרסק'], ['#7d8c7a', 'זית'], ['#55606b', 'אפור כהה']];
function floorCanvas(key) {
  const f = FLOORS[key] || FLOORS.oak, c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  const rnd = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
  x.fillStyle = f.c[0]; x.fillRect(0, 0, 512, 512);
  if (f.kind === 'planks') { // קרשים 20×120 ס"מ (512px = 2 מ')
    const pw = 51, pl = 307; let i = 0;
    for (let col = 0; col < 11; col++) for (let off = -((col * 131) % pl); off < 512; off += pl) {
      x.fillStyle = f.c[(i++) % f.c.length]; x.fillRect(col * pw, off, pw - 1.5, pl - 1.5);
      x.globalAlpha = .08; for (let g = 0; g < 6; g++) { x.fillStyle = rnd(i * 7 + g) > .5 ? '#000' : '#fff'; x.fillRect(col * pw + rnd(i + g) * pw, off, 1.5, pl); } x.globalAlpha = 1;
    }
  } else if (f.kind === 'herring') { // שברון: עמודות של קרשים באלכסון, כל עמודה בכיוון הפוך
    const cw = 64, step = 32; let i = 0;
    for (let col = 0; col < 512 / cw; col++) {
      const x0 = col * cw, dir = col % 2 ? 1 : -1;
      for (let y = -cw; y < 512 + cw; y += step) {
        x.fillStyle = f.c[(i++ * 7 + col) % 3]; x.beginPath();
        const yl = y + (dir > 0 ? 0 : cw), yr = y + (dir > 0 ? cw : 0);
        x.moveTo(x0 + 0.8, yl + 0.8); x.lineTo(x0 + cw - 0.8, yr + 0.8); x.lineTo(x0 + cw - 0.8, yr + step - 0.8); x.lineTo(x0 + 0.8, yl + step - 0.8); x.closePath(); x.fill();
      }
    }
  } else if (f.kind === 'tile') {
    const tw = 512 * f.size / 200, th = 512 * (f.h || f.size) / 200; let i = 0;
    for (let yy = 0; yy < 512; yy += th) for (let xx = 0; xx < 512; xx += tw) { x.fillStyle = f.c[(i++) % f.c.length]; x.fillRect(xx + 1, yy + 1, tw - 2, th - 2); }
  } else if (f.kind === 'marble') {
    x.strokeStyle = f.c[1]; for (let i = 0; i < 14; i++) { x.lineWidth = .5 + rnd(i) * 2; x.globalAlpha = .5; x.beginPath(); let px = rnd(i * 3) * 512, py = 0; x.moveTo(px, py); while (py < 512) { px += (rnd(px + py) - .5) * 40; py += 20; x.lineTo(px, py); } x.stroke(); }
    x.globalAlpha = 1; x.strokeStyle = '#e6e1db'; x.lineWidth = 1; for (let k = 0; k <= 512; k += 256) { x.strokeRect(0, k, 512, 0); x.strokeRect(k, 0, 0, 512); }
  } else { for (let i = 0; i < 4000; i++) { x.fillStyle = rnd(i) > .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.06)'; x.fillRect(rnd(i * 2) * 512, rnd(i * 3) * 512, 3, 3); } }
  return c;
}

// ---------------- רהיטים אמיתיים בתלת־ממד (במקום קוביות) ----------------
// כל רהיט נבנה מחלקים: רגליים, כריות, משענות, ידיות. יחידות: מטרים. הגב של הרהיט בצד -z, החזית ב-+z.
const FMAT = {};
function fmat(THREE, key) {
  if (FMAT[key]) return FMAT[key];
  const P = {
    fabric: [0x8f8478, 0.95], fabric2: [0xa59a8c, 0.95], cushion: [0x9c9184, 0.95], linen: [0xece7df, 0.9], duvet: [0xd9cfc1, 0.9], pillow: [0xf4f1ec, 0.9],
    wood: [0x9b7653, 0.6], woodDark: [0x5c4330, 0.55], woodLight: [0xc8a77f, 0.6], white: [0xf2f0ec, 0.5], cabinet: [0xe9e4dc, 0.55],
    stone: [0xd8d4cd, 0.25], metal: [0x2b2b2b, 0.4], steel: [0xc9ccd0, 0.25], ceramic: [0xfbfbfa, 0.15], black: [0x111111, 0.3], screen: [0x0a0a0c, 0.15],
    glass: [0xbfd9e6, 0.05], leather: [0x6b4a33, 0.6]
  }[key] || [0x999999, 0.8];
  const m = new THREE.MeshStandardMaterial({ color: P[0], roughness: P[1], metalness: ['metal', 'steel'].includes(key) ? 0.7 : 0 });
  if (key === 'glass') { m.transparent = true; m.opacity = 0.28; }
  return (FMAT[key] = m);
}
// מודלים תלת־ממדיים אמיתיים (GLB) שמחליפים את הרהיט המצויר ברגע שנטענו. קרדיטים: media/models/CREDITS.md
const GLB_MODELS = { sofa3: 'sofa', armchair: 'chair', armchairR: 'chair', plant: 'plant' }, glbCache = {};
function loadGLB(THREE, key) {
  return glbCache[key] = glbCache[key] || (async () => {
    const { GLTFLoader } = await import('./vendor/GLTFLoader.js');
    const g = await new Promise((res, rej) => new GLTFLoader().load('media/models/' + key + '.glb?v=1', res, undefined, rej));
    const root = g.scene;
    // מנקים מה שלא רהיט: מקורות אור ואפקטים שמגיעים עם הקובץ (הם משנים את התאורה של כל הבית)
    const junk = []; root.traverse(o => { if (o.isLight || /firefly|^path\d|wings|light/i.test(o.name || '')) junk.push(o); }); junk.forEach(o => o.parent && o.parent.remove(o));
    // גוון ברירת מחדל ניטרלי (לקובץ יש כמה גוונים מוכנים)
    try { const vs = g.parser.json.extensions?.KHR_materials_variants?.variants || [], vi = vs.findIndex(v => /champagne|gray|grey/i.test(v.name));
      if (vi >= 0) { const jobs = []; root.traverse(o => { const mp = o.userData?.gltfExtensions?.KHR_materials_variants?.mappings?.find(m => m.variants.includes(vi)); if (o.isMesh && mp) jobs.push(g.parser.getDependency('material', mp.material).then(mt => { o.material = mt; })); }); await Promise.all(jobs); } } catch {}
    root.traverse(o => { if (o.isMesh) for (const mt of [].concat(o.material)) if (mt && mt.transmission) { mt.transmission = 0; mt.thickness = 0; mt.side = THREE.DoubleSide; } }); // בלי שקיפות "אמיתית" — כבדה לטלפון ומשנה את התאורה של כל הסצנה
    root.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(root), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    root.position.set(-c.x, -bb.min.y, -c.z); const wrap = new THREE.Group(); wrap.add(root); wrap.userData.size = sz; return wrap;
  })().catch(() => { glbCache[key] = null; return null; });
}
function makeFurn3D(THREE, f, d) {
  const G = new THREE.Group(), W = f.w / 100, D = f.d / 100, H = d.h / 100, M = (k) => fmat(THREE, k);
  const box = (w, h, dd, mat, x, y, z, ry = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), typeof mat === 'string' ? M(mat) : mat); o.position.set(x, y + h / 2, z); o.rotation.y = ry; G.add(o); return o; };
  const cyl = (rt, rb, h, mat, x, y, z, seg = 24) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof mat === 'string' ? M(mat) : mat); o.position.set(x, y + h / 2, z); G.add(o); return o; };
  const legs = (w, dd, h, mat = 'woodDark', r = 0.02, inset = 0.06) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(r, r * 0.8, h, mat, sx * (w / 2 - inset), 0, sz * (dd / 2 - inset), 10); };
  const handle = (x, y, z, h = 0.12) => box(0.012, h, 0.02, 'steel', x, y, z);
  const chair = (x, z, ry) => { // כיסא אוכל: מושב מרופד, משענת, 4 רגליים
    const c = new THREE.Group(); const add = (o) => (c.add(o), o);
    const mk = (w, h, dd, mat, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), M(mat)); o.position.set(px, py + h / 2, pz); return add(o); };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.45, 8), M('woodDark')); l.position.set(sx * 0.18, 0.225, sz * 0.18); add(l); }
    mk(0.44, 0.05, 0.44, 'fabric2', 0, 0.45, 0); mk(0.42, 0.42, 0.04, 'woodDark', 0, 0.5, -0.2);
    for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8), M('woodDark')); l.position.set(sx * 0.19, 0.71, -0.2); add(l); }
    c.position.set(x, 0, z); c.rotation.y = ry; G.add(c);
  };
  switch (f.type) {
    case 'sofa3': case 'armchair': case 'armchairR': {
      const arm = f.type === 'sofa3' ? 0.16 : 0.12, seatH = 0.42, legH = 0.08, n = f.type === 'sofa3' ? 3 : 1, fab = f.type === 'armchair' ? 'leather' : 'fabric';
      legs(W - 0.1, D - 0.1, legH, 'woodDark', 0.018, 0.03);
      box(W, seatH - legH - 0.1, D, fab, 0, legH, 0); // בסיס
      const sw = (W - 2 * arm) / n;
      for (let i = 0; i < n; i++) box(sw - 0.01, 0.12, D - 0.2, 'cushion', -W / 2 + arm + sw * (i + 0.5), seatH - 0.1, 0.07); // כריות ישיבה
      box(W, 0.45, 0.16, fab, 0, seatH - 0.1, -D / 2 + 0.08); // משענת
      for (let i = 0; i < n; i++) { const c = box(sw - 0.04, 0.38, 0.12, 'cushion', -W / 2 + arm + sw * (i + 0.5), seatH, -D / 2 + 0.2); c.rotation.x = -0.12; }
      for (const sx of [-1, 1]) box(arm, 0.3, D, fab, sx * (W / 2 - arm / 2), seatH - 0.1, 0); // ידיות
      if (f.type === 'sofa3') for (const sx of [-1, 1]) { const p = box(0.4, 0.32, 0.1, 'linen', sx * (W / 2 - arm - 0.25), seatH + 0.04, -D / 2 + 0.3); p.rotation.set(-0.2, sx * 0.25, sx * 0.1); }
      break; }
    case 'pouf': cyl(Math.min(W, D) / 2, Math.min(W, D) / 2, H - 0.04, 'fabric2', 0, 0.04, 0, 32); cyl(Math.min(W, D) / 2 - 0.01, Math.min(W, D) / 2 - 0.01, 0.04, 'woodDark', 0, 0, 0, 32); break;
    case 'coffee': box(W, 0.04, D, 'woodLight', 0, H - 0.04, 0); box(W - 0.06, 0.02, D - 0.06, 'woodLight', 0, 0.12, 0); legs(W, D, H - 0.04, 'metal', 0.012, 0.03); break;
    case 'tvunit': {
      box(W, H - 0.1, D, 'cabinet', 0, 0.1, 0); legs(W, D, 0.1, 'metal', 0.012, 0.05);
      const n = Math.max(2, Math.round(W / 0.6)); for (let i = 1; i < n; i++) box(0.006, H - 0.14, 0.004, 'woodLight', -W / 2 + (W / n) * i, 0.12, D / 2 + 0.001);
      for (let i = 0; i < n; i++) handle(-W / 2 + (W / n) * (i + 0.5), H - 0.2, D / 2 + 0.012, 0.1);
      box(W * 0.55, 0.02, 0.2, 'metal', 0, H, -D / 2 + 0.12); // מעמד
      const tvW = Math.min(1.45, W * 0.75); box(tvW, tvW * 0.57, 0.03, 'black', 0, H + 0.02, -D / 2 + 0.12); box(tvW - 0.02, tvW * 0.57 - 0.02, 0.002, 'screen', 0, H + 0.03, -D / 2 + 0.136);
      break; }
    case 'bed2': case 'bed1': {
      const fr = 0.3, mat = 0.22;
      legs(W, D, 0.12, 'woodDark', 0.025, 0.06);
      box(W, fr - 0.12, D, 'woodLight', 0, 0.12, 0); // מסגרת
      box(W - 0.04, mat, D - 0.06, 'linen', 0, fr, 0.02); // מזרן
      box(W - 0.02, 0.06, D * 0.68, 'duvet', 0, fr + mat - 0.02, D / 2 - D * 0.34 + 0.01); // שמיכה
      box(W + 0.02, 0.05, D * 0.68 - 0.02, 'duvet', 0, fr + mat - 0.1, D / 2 - D * 0.34 + 0.015);
      box(W + 0.06, 0.75, 0.08, 'fabric2', 0, fr - 0.1, -D / 2 - 0.02); // ראש מיטה
      const np = f.type === 'bed2' ? 2 : 1; for (let i = 0; i < np; i++) { const p = box(W / np - 0.12, 0.13, 0.38, 'pillow', -W / 2 + (W / np) * (i + 0.5), fr + mat, -D / 2 + 0.28); p.rotation.x = -0.15; }
      break; }
    case 'wardrobe': {
      box(W, H - 0.08, D, 'cabinet', 0, 0.08, 0); box(W - 0.04, 0.08, D - 0.04, 'woodDark', 0, 0, 0);
      const n = Math.max(2, Math.round(W / 0.5)); for (let i = 1; i < n; i++) box(0.005, H - 0.12, 0.004, 'woodLight', -W / 2 + (W / n) * i, 0.1, D / 2 + 0.001);
      for (let i = 0; i < n; i++) handle(-W / 2 + (W / n) * (i + 0.5) + (i % 2 ? -0.04 : 0.04), 1.0, D / 2 + 0.012, 0.3);
      break; }
    case 'dining6': case 'dining4sq': case 'dining4r': {
      const round = f.type === 'dining4r';
      if (round) { cyl(W / 2, W / 2, 0.04, 'woodLight', 0, H - 0.04, 0, 48); cyl(0.06, 0.08, H - 0.06, 'woodDark', 0, 0.02, 0, 16); cyl(0.3, 0.32, 0.03, 'woodDark', 0, 0, 0, 32); }
      else { box(W, 0.045, D, 'woodLight', 0, H - 0.045, 0); legs(W, D, H - 0.045, 'woodDark', 0.03, 0.08); }
      const pts = f.type === 'dining6' ? [-1, 0, 1].flatMap(i => [[i * W / 3, -D / 2 - 0.12, 0], [i * W / 3, D / 2 + 0.12, Math.PI]]) : [[0, -D / 2 - 0.12, 0], [0, D / 2 + 0.12, Math.PI], [-W / 2 - 0.12, 0, Math.PI / 2], [W / 2 + 0.12, 0, -Math.PI / 2]];
      for (const [x, z, ry] of pts) chair(x, z, ry + Math.PI); // הכיסא פונה לשולחן
      // כלי שולחן: אגרטל באמצע
      cyl(0.05, 0.04, 0.22, 'ceramic', 0, H, 0, 16);
      break; }
    case 'counter': case 'island': {
      const top = 0.04, kick = 0.1;
      box(W - 0.02, H - top - kick, D - 0.04, 'cabinet', 0, kick, f.type === 'island' ? 0 : 0.02); box(W - 0.06, kick, D - 0.1, 'black', 0, 0, 0);
      box(W, top, D + (f.type === 'island' ? 0.25 : 0.02), 'stone', 0, H - top, f.type === 'island' ? 0.1 : 0.01);
      const n = Math.max(2, Math.round(W / 0.6)); for (let i = 1; i < n; i++) box(0.005, H - top - kick - 0.02, 0.004, 'woodLight', -W / 2 + (W / n) * i, kick + 0.01, D / 2 + 0.001);
      for (let i = 0; i < n; i++) box(0.3, 0.012, 0.02, 'steel', -W / 2 + (W / n) * (i + 0.5), H - top - 0.08, D / 2 + 0.012);
      if (f.type === 'counter') { box(0.5, 0.01, 0.38, 'steel', W * 0.2, H, 0); cyl(0.012, 0.012, 0.28, 'steel', W * 0.2, H, -0.2, 8); box(0.02, 0.02, 0.18, 'steel', W * 0.2, H + 0.27, -0.12); }
      else for (const sx of [-1, 1]) { cyl(0.17, 0.17, 0.05, 'leather', sx * W * 0.25, 0.65, D / 2 + 0.3, 20); cyl(0.02, 0.02, 0.65, 'metal', sx * W * 0.25, 0, D / 2 + 0.3, 8); cyl(0.18, 0.2, 0.02, 'metal', sx * W * 0.25, 0, D / 2 + 0.3, 20); }
      break; }
    case 'fridge': box(W, H, D, 'steel', 0, 0, 0); box(W - 0.01, 0.006, 0.006, 'black', 0, H * 0.62, D / 2 + 0.002); for (const y of [H * 0.75, H * 0.35]) box(0.025, 0.35, 0.03, 'black', W / 2 - 0.08, y, D / 2 + 0.02); break;
    case 'sinkR': case 'sinkRect': {
      box(W + 0.1, 0.5, D, 'woodLight', 0, 0.3, 0); box(W + 0.1, 0.005, 0.004, 'woodDark', 0, 0.55, D / 2 + 0.001);
      if (f.type === 'sinkR') cyl(W / 2, W / 2.4, 0.14, 'ceramic', 0, 0.8, 0.02, 32); else box(W, 0.14, D - 0.05, 'ceramic', 0, 0.8, 0.02);
      cyl(0.015, 0.015, 0.25, 'steel', 0, 0.8, -D / 2 + 0.04, 10); box(0.025, 0.025, 0.14, 'steel', 0, 1.03, -D / 2 + 0.1);
      break; }
    case 'shower': box(W, 0.05, D, 'ceramic', 0, 0, 0); box(W, 2.0, 0.01, 'glass', 0, 0.05, D / 2); box(0.01, 2.0, D, 'glass', W / 2, 0.05, 0); cyl(0.11, 0.11, 0.02, 'steel', 0, 2.0, -D / 2 + 0.25, 24); cyl(0.01, 0.01, 0.35, 'steel', 0, 1.67, -D / 2 + 0.05, 8); break;
    case 'bath': {
      box(W, H, D, 'ceramic', 0, 0, 0); box(W - 0.12, 0.02, D - 0.12, new THREE.MeshStandardMaterial({ color: 0xe8ecef, roughness: 0.1 }), 0, H - 0.015, 0);
      cyl(0.015, 0.015, 0.15, 'steel', -W / 2 + 0.08, H, 0, 8); box(0.12, 0.02, 0.02, 'steel', -W / 2 + 0.12, H + 0.14, 0, Math.PI / 2);
      break; }
    case 'toilet': {
      box(W - 0.02, 0.38, 0.17, 'ceramic', 0, 0.38, -D / 2 + 0.09); // מיכל
      const bowl = cyl(0.19, 0.14, 0.4, 'ceramic', 0, 0, 0.06, 28); bowl.scale.z = 1.3;
      const seat = cyl(0.2, 0.2, 0.025, 'white', 0, 0.4, 0.06, 28); seat.scale.z = 1.3;
      break; }
    case 'plant': { const r = Math.min(W, D) / 2; cyl(r * 0.5, r * 0.38, H * 0.25, new THREE.MeshStandardMaterial({ color: 0xc9a27e, roughness: 0.8 }), 0, 0, 0);
      const lm = new THREE.MeshStandardMaterial({ color: 0x5c8a5a, roughness: 0.8 }); for (const [dx, dy, dz, rr] of [[0, 0.55, 0, 0.85], [0.3, 0.42, 0.2, 0.6], [-0.3, 0.45, -0.15, 0.6], [0.1, 0.7, -0.25, 0.55]]) { const o = new THREE.Mesh(new THREE.SphereGeometry(r * rr, 14, 10), lm); o.position.set(dx * r, H * dy + H * 0.2, dz * r); o.scale.y = 1.5; G.add(o); } break; }
    default: { const o = d.round ? cyl(W / 2, W / 2, H, new THREE.MeshStandardMaterial({ color: d.c3, roughness: 0.8 }), 0, 0, 0) : box(W, H, D, new THREE.MeshStandardMaterial({ color: d.c3, roughness: 0.8 }), 0, 0, 0); }
  }
  return G;
}
async function open3D(plan) {
  if (!plan.walls.length) return toast('קודם משרטטים קירות');
  plan.mat = plan.mat || { floor: 'oak', wall: '#efeae3' };
  const m = document.createElement('div'); m.className = 'modal'; m.style.alignItems = 'stretch';
  m.innerHTML = `<div style="position:relative;width:100%;height:100%;background:#e9e4dc;touch-action:none">
    <div id="c3" style="position:absolute;inset:0"></div>
    <div style="position:absolute;top:calc(10px + var(--safe-t));right:10px;left:10px;display:flex;gap:6px;flex-wrap:wrap;z-index:2">
      <button class="btn sm" id="x3">✕ סגירה</button>
      <button class="btn sec sm" id="mOrbit">🔄 מבט על</button><button class="btn sec sm" id="mWalk">🚶 הליכה</button><button class="btn sec sm" id="mCut">🧱 קירות מלאים</button><button class="btn sec sm" id="mCeil">💡 תקרה</button><button class="btn sec sm" id="mInf">⚡ תשתיות</button>
      <button class="btn sm" id="mAdd">➕ הוספה</button><button class="btn sec sm" id="mMat">🎨 חומרים</button><button class="btn sec sm" id="mTour">🎬 סרטון סיור</button><button class="btn sec sm" id="mRec">⏺️ הקלטה</button>
      ${plan.original ? '<button class="btn sec sm" id="mBA">לפני / אחרי</button>' : ''}</div>
    <div id="joy" style="position:absolute;bottom:calc(24px + var(--safe-b));left:24px;width:120px;height:120px;border-radius:50%;background:rgba(255,255,255,.35);border:2px solid rgba(255,255,255,.8);display:none;z-index:2;touch-action:none">
      <div id="joyK" style="position:absolute;left:35px;top:35px;width:50px;height:50px;border-radius:50%;background:rgba(80,60,40,.75)"></div></div>
    <div id="hint3" style="position:absolute;bottom:calc(28px + var(--safe-b));right:12px;max-width:52%;background:rgba(0,0,0,.55);color:#fff;padding:6px 10px;border-radius:10px;font-size:12px;display:none;z-index:2">עיגול שמאלי = ללכת · גרירה על המסך = להסתכל מסביב</div>
    <div id="ed3" style="position:absolute;bottom:calc(10px + var(--safe-b));left:10px;right:10px;display:none;z-index:3;background:rgba(255,255,255,.95);border-radius:14px;padding:8px;box-shadow:0 2px 10px #0004;color:var(--ink)"></div>
    <div id="placeHint" style="position:absolute;top:calc(100px + var(--safe-t));left:50%;transform:translateX(-50%);background:#a86b4a;color:#fff;padding:8px 14px;border-radius:20px;font-size:14px;display:none;z-index:3;white-space:nowrap"></div>
    <div id="recDot" style="position:absolute;top:calc(60px + var(--safe-t));left:12px;background:#c62828;color:#fff;padding:4px 10px;border-radius:12px;font-size:13px;display:none;z-index:2">● מקליט</div>
    <div id="ba3" class="lbl" style="position:absolute;top:calc(60px + var(--safe-t));right:10px;background:rgba(0,0,0,.6);color:#fff;padding:4px 10px;border-radius:8px;font-size:13px;display:none;z-index:2"></div>
    <div id="load3" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center"><div class="spinner"></div></div></div>`;
  document.body.appendChild(m);
  let THREE, OrbitControls, RoomEnvironment = null;
  try { THREE = await import('./vendor/three.module.min.js'); ({ OrbitControls } = await import('./vendor/OrbitControls.js')); try { ({ RoomEnvironment } = await import('./vendor/RoomEnvironment.js')); } catch {} }
  catch (e) { m.remove(); return toast('לא הצלחתי לטעון את מנוע התלת־ממד'); }
  $('#load3', m).remove();
  const box = $('#c3', m);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.78; // גווני תמונה "קולנועיים" — אור רך בלי שריפה
  // "בית בובות": במבט על הקירות חתוכים בגובה 1.1 מ' כדי לראות את הרהיטים; בהליכה — קירות מלאים
  const cutPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.1); let cutOn = true; const wallMats = [];
  const applyCut = () => wallMats.forEach(mm => { mm.clippingPlanes = cutOn && !walking ? [cutPlane] : []; mm.needsUpdate = true; });
  renderer.setSize(box.clientWidth, box.clientHeight); box.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  { const bg = document.createElement('canvas'); bg.width = 4; bg.height = 256; const bx = bg.getContext('2d'), gr = bx.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#dfe6ea'); gr.addColorStop(0.55, '#efebe4'); gr.addColorStop(1, '#d9d2c7'); bx.fillStyle = gr; bx.fillRect(0, 0, 4, 256);
    const bt = new THREE.CanvasTexture(bg); if (THREE.SRGBColorSpace) bt.colorSpace = THREE.SRGBColorSpace; scene.background = bt; }
  // תאורת סביבה רכה: כל החומרים מקבלים אור והשתקפויות עדינות מ"חדר סטודיו" וירטואלי
  let hasEnv = false; try { if (RoomEnvironment) { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture; hasEnv = true; } } catch {}
  const AMB = hasEnv ? [0.0, 0.0] : [0.25, 0.45]; // [מבט על, הליכה]
  const camera = new THREE.PerspectiveCamera(60, box.clientWidth / box.clientHeight, 0.05, 500);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8ad9f, hasEnv ? 0.12 : 1.0));
  const amb = new THREE.AmbientLight(0xffffff, AMB[0]); scene.add(amb);
  const lamp = new THREE.PointLight(0xfff1dc, 0, 12, 1); scene.add(lamp); // "מנורה" שהולכת עם המבקר — בפנים יש תקרה שחוסמת את השמש
  const sun = new THREE.DirectionalLight(0xfff1dc, hasEnv ? 2.0 : 1.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5; scene.add(sun); scene.add(sun.target);
  const group = new THREE.Group(); scene.add(group);
  let infG = null; const wallMeshes = [];
  let showing = plan, ceiling = null, walking = false, ceilOn = null; // ceilOn: null = אוטומטי (מוצגת בהליכה, מוסתרת במבט על)
  const ceilShow = () => { if (ceiling) ceiling.visible = ceilOn == null ? walking : ceilOn; };
  const H = (plan.height || 280) / 100;
  let walls2 = []; // לבדיקת התנגשות בהליכה
  const texCache = {};
  async function floorMaterial() {
    const k = plan.mat.floor; let tex;
    if (k?.startsWith?.('cat:')) {
      const it = (typeof S !== 'undefined' ? S.catalog : []).find(x => x.id === k.slice(4));
      const src = it ? (await getImg(it.img)) || it.th : null;
      if (src) { const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }); if (img) { tex = new THREE.Texture(img); tex.needsUpdate = true; tex.repeat.set(1, 1); tex.userData = { meters: 0.8 }; } }
    }
    if (!tex) { tex = texCache[k] || (texCache[k] = new THREE.CanvasTexture(floorCanvas(FLOORS[k] ? k : 'oak'))); tex.userData = { meters: 2 }; }
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const glossy = k === 'marble' || k === 'terrazzo' || k === 'concrete';
    return new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: glossy ? 0.15 : 0.6, roughness: k === 'marble' ? 0.18 : glossy ? 0.4 : 0.55, envMapIntensity: 0.9 });
  }
  // טיח: מרקם עדין לקירות במקום משטח "פלסטיק" חלק
  const plaster = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), d = x.createImageData(256, 256); let sd = 7;
    for (let i = 0; i < 256 * 256; i++) { sd = (sd * 16807) % 2147483647; const v = 150 + (sd % 70); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0);
    x.globalAlpha = 0.5; x.filter = 'blur(1.2px)'; x.drawImage(c, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 3); return t; })();
  const baseM = new THREE.MeshStandardMaterial({ color: 0xf7f5f1, roughness: 0.45 }), gypM = new THREE.MeshStandardMaterial({ color: 0xfbfaf8, roughness: 0.95 });
  const ledM = new THREE.MeshStandardMaterial({ color: 0xfff0d2, emissive: 0xffd9a0, emissiveIntensity: 1.6, roughness: 1 }), spotM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2dc, emissiveIntensity: 3, roughness: 1 }), rimM = new THREE.MeshStandardMaterial({ color: 0xe9e6e1, roughness: 0.5, metalness: 0.3 });
  let build = async function (pl) {
    wallMeshes.length = 0; while (group.children.length) { const c = group.children.pop(); c.geometry?.dispose(); }
    walls2 = [];
    const xs = pl.walls.flatMap(w => [w.x1, w.x2]), ys = pl.walls.flatMap(w => [w.y1, w.y2]);
    const minx = Math.min(...xs), maxx = Math.max(...xs), miny = Math.min(...ys), maxy = Math.max(...ys);
    const FW = (maxx - minx) / 100 + 0.3, FD = (maxy - miny) / 100 + 0.3;
    const fm = await floorMaterial(); const tm = fm.map.userData.meters; fm.map.repeat.set(FW / tm, FD / tm);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(FW, FD), fm); floor.receiveShadow = true;
    floor.rotation.x = -Math.PI / 2; floor.position.set((minx + maxx) / 200, 0, (miny + maxy) / 200); group.add(floor);
    ceiling = new THREE.Group(); group.add(ceiling); ceilShow();
    { const cp = new THREE.Mesh(new THREE.PlaneGeometry(FW, FD), new THREE.MeshStandardMaterial({ color: 0xfbfaf8, roughness: 1, side: THREE.DoubleSide }));
      cp.rotation.x = Math.PI / 2; cp.position.set((minx + maxx) / 200, H, (miny + maxy) / 200); cp.receiveShadow = true; ceiling.add(cp); }
    sun.position.set((minx + maxx) / 200 + 6, 12, (miny + maxy) / 200 + 4); sun.target.position.set((minx + maxx) / 200, 0, (miny + maxy) / 200);
    const ext = Math.max(FW, FD); Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, far: 60 }); sun.shadow.camera.updateProjectionMatrix();
    wallMats.length = 0;
    const glass = new THREE.MeshStandardMaterial({ color: 0x9ec9e8, transparent: true, opacity: 0.3, roughness: 0.05 });
    const frameM = new THREE.MeshStandardMaterial({ color: 0x5b4a3c, roughness: 0.6 }); wallMats.push(glass, frameM);
    for (const w of pl.walls) {
      const L = len(w) / 100, ang = Math.atan2(w.y2 - w.y1, w.x2 - w.x1), T = w.thick / 100;
      const custom = w.type === 'interior' || w.type === 'exterior' || w.type === 'unknown' || !w.type;
      const mat = new THREE.MeshStandardMaterial({ color: custom ? new THREE.Color(plan.mat.wall) : (WALL_TYPES[w.type] || WALL_TYPES.interior).c3, roughness: 0.92, bumpMap: plaster, bumpScale: 0.35, envMapIntensity: 0.5, side: THREE.DoubleSide }); wallMats.push(mat);
      const ops = pl.openings.filter(o => o.wallId === w.id).map(o => ({ a: (o.pos - o.width / 2) / 100, b: (o.pos + o.width / 2) / 100, bot: (o.kind === 'door' ? 0 : o.sill) / 100, top: ((o.kind === 'door' ? 0 : o.sill) + o.height) / 100, kind: o.kind, style: o.style })).sort((p, q) => p.a - q.a);
      walls2.push({ x1: w.x1 / 100, z1: w.y1 / 100, x2: w.x2 / 100, z2: w.y2 / 100, T, L, doors: ops.filter(o => o.kind === 'door') });
      const piece = (s0, s1, y0, y1, material = mat, thick = T) => {
        if (s1 - s0 < 0.005 || y1 - y0 < 0.005) return;
        const g = new THREE.BoxGeometry(s1 - s0, y1 - y0, thick); const mesh = new THREE.Mesh(g, material); mesh.userData.wid = w.id; wallMeshes.push(mesh);
        const mid = (s0 + s1) / 2; mesh.castShadow = material !== glass; mesh.receiveShadow = true;
        mesh.position.set(w.x1 / 100 + Math.cos(ang) * mid, (y0 + y1) / 2, w.y1 / 100 + Math.sin(ang) * mid);
        mesh.rotation.y = -ang; group.add(mesh);
      };
      // פנלים (שיפולים) לאורך הקיר — חוץ מפתחי הדלתות
      { let b0 = 0; for (const o of ops.filter(o => o.kind === 'door')) { piece(b0, o.a - 0.05, 0, 0.08, baseM, T + 0.024); b0 = o.b + 0.05; } piece(b0, L, 0, 0.08, baseM, T + 0.024); }
      // הנמכת גבס היקפית עם פס לד נסתר — לאורך כל קיר, משני צדדיו
      if (L > 0.8) { const cx = (w.x1 + w.x2) / 200, cz = (w.y1 + w.y2) / 200, BW = 0.34, BH = 0.1;
        const band = new THREE.Mesh(new THREE.BoxGeometry(L + BW * 2, BH, T + BW * 2), gypM); band.position.set(cx, H - BH / 2, cz); band.rotation.y = -ang; band.receiveShadow = true; ceiling.add(band);
        for (const sd of [-1, 1]) { const led = new THREE.Mesh(new THREE.BoxGeometry(L + BW * 2 - 0.04, 0.025, 0.012), ledM), off = sd * (T / 2 + BW + 0.007);
          led.position.set(cx - Math.sin(ang) * off, H - BH + 0.02, cz + Math.cos(ang) * off); led.rotation.y = -ang; ceiling.add(led); } }
      let s = 0;
      for (const o of ops) {
        piece(s, Math.max(s, o.a), 0, H);
        piece(o.a, o.b, Math.min(o.top, H), H);
        if (o.bot > 0) piece(o.a, o.b, 0, o.bot);
        if (o.kind === 'window') piece(o.a, o.b, o.bot, Math.min(o.top, H), glass, 0.02);
        // משקוף דק סביב הפתח
        const fT = T + 0.02, fw = 0.05;
        piece(o.a - fw, o.a, o.bot, Math.min(o.top, H), frameM, fT); piece(o.b, o.b + fw, o.bot, Math.min(o.top, H), frameM, fT);
        if (o.top < H) piece(o.a - fw, o.b + fw, o.top, Math.min(o.top + fw, H), frameM, fT);
        if (o.kind === 'door' && o.style !== 'open') { // כנף דלת פתוחה חלקית + ידית
          const hg = new THREE.Group(); hg.position.set(w.x1 / 100 + Math.cos(ang) * o.a, 0, w.y1 / 100 + Math.sin(ang) * o.a); hg.rotation.y = -ang - 1.15;
          const leafW = o.b - o.a, leafH = Math.min(o.top, H) - 0.01, leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.04), (() => { const lm = fmat(THREE, 'woodLight').clone(); wallMats.push(lm); return lm; })());
          leaf.position.set(leafW / 2, leafH / 2, 0); leaf.castShadow = true; hg.add(leaf);
          for (const sz of [-1, 1]) { const hd = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.02), fmat(THREE, 'steel')); hd.position.set(leafW - 0.1, 1.0, sz * 0.035); hg.add(hd); }
          group.add(hg);
        } else if (o.bot > 0) piece(o.a - 0.03, o.b + 0.03, o.bot - 0.03, o.bot, fmat(THREE, 'stone'), T + 0.06); // אדן חלון
        s = Math.max(s, o.b);
      }
      piece(s, L, 0, H);
    }
    // ספוטים שקועים בתקרה, ברשת — רק במקומות פנויים (לא מעל קיר ולא בתוך ההנמכה)
    { const pts = [], STEPM = 1.25; for (let x = minx / 100 + 0.7; x < maxx / 100 - 0.5; x += STEPM) for (let z = miny / 100 + 0.7; z < maxy / 100 - 0.5; z += STEPM) if (clearance(x, z) > 0.6) pts.push([x, z]);
      const sg = new THREE.CylinderGeometry(0.042, 0.042, 0.012, 20), rg = new THREE.CylinderGeometry(0.062, 0.062, 0.008, 24);
      for (const [x, z] of pts.slice(0, 160)) { const a = new THREE.Mesh(sg, spotM); a.position.set(x, H - 0.007, z); const r = new THREE.Mesh(rg, rimM); r.position.set(x, H - 0.003, z); ceiling.add(r, a); }
      // כמה מקורות אור אמיתיים, מפוזרים (לא יותר מ-5 — כדי שירוץ חלק גם בטלפון)
      const chosen = []; if (pts.length) { chosen.push(pts[Math.floor(pts.length / 2)]); while (chosen.length < Math.min(5, pts.length)) { let bp = null, bd = -1; for (const q of pts) { const d = Math.min(...chosen.map(c => Math.hypot(c[0] - q[0], c[1] - q[1]))); if (d > bd) { bd = d; bp = q; } } if (bd < 1.5) break; chosen.push(bp); } }
      for (const [x, z] of chosen) { const pl2 = new THREE.PointLight(0xffe2bd, 3.2, 8, 2); pl2.position.set(x, H - 0.25, z); ceiling.add(pl2); } }
    infG = infra3D(THREE, pl); infG.visible = !P.infraOff; group.add(infG);
    applyCut();
    return { cx: (minx + maxx) / 200, cz: (miny + maxy) / 200, size: Math.max(maxx - minx, maxy - miny) / 100, minx: minx / 100, maxx: maxx / 100, minz: miny / 100, maxz: maxy / 100 };
  }
  const furnGroups = new Map(); // id → קבוצה בתלת־ממד
  const spriteTex = {};
  async function catTexture(f) {
    const key = f.itemId + '#' + (f.part ?? ''); if (spriteTex[key]) return spriteTex[key];
    const it = (typeof S !== 'undefined' ? S.catalog : []).find(x => x.id === f.itemId); if (!it) return null;
    let cut = null; if (f.part != null && typeof itemParts === 'function') cut = (await itemParts(it))[f.part]?.url;
    if (!cut) cut = typeof itemCutout === 'function' ? await itemCutout(it) : ((await getImg(it.img)) || it.th); if (!cut) return null;
    const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = cut; }); if (!img) return null;
    const t = new THREE.Texture(img); t.needsUpdate = true; if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; t.userData = { ar: img.height / img.width };
    return (spriteTex[key] = t);
  }
  function placeGroup(g, f) { g.position.set(f.x / 100, (f.z || 0) / 100, f.y / 100); g.rotation.y = -(f.rot || 0) * Math.PI / 180; }
  async function addFurniture(pl) {
    furnGroups.clear();
    for (const f of (pl.furniture || [])) {
      const d = FURN[f.type]; if (!d) continue;
      const g = new THREE.Group(); g.userData.fid = f.id; furnGroups.set(f.id, g);
      if (f.type === 'catItem') {
        const tex = await catTexture(f);
        if (tex) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.08 })); const w = f.w / 100; sp.center.set(0.5, 0); sp.scale.set(w, w * tex.userData.ar, 1); sp.userData.fid = f.id; g.add(sp); }
        placeGroup(g, f); g.rotation.y = 0; group.add(g); continue;
      }
      const model = makeFurn3D(THREE, f, d);
      model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.fid = f.id; } });
      g.add(model);
      if (GLB_MODELS[f.type] && plan.mat.models !== false) loadGLB(THREE, GLB_MODELS[f.type]).then(src => { if (!src || !g.parent) return;
        const real = src.clone(true), sz = src.userData.size, k = f.type === 'plant' ? Math.min(f.w / 100 / sz.x, f.d / 100 / sz.z) * 1.0 : null;
        if (k) real.scale.setScalar(Math.max(k, (d.h / 100) / sz.y * 0.9)); else real.scale.set(f.w / 100 / sz.x, (d.h / 100) / sz.y, f.d / 100 / sz.z);
        real.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.fid = f.id; } });
        g.remove(model); g.add(real); });
      placeGroup(g, f); group.add(g);
    }
  }
  const build0 = build; build = async (pl) => { const r = await build0(pl); await addFurniture(pl); return r; };
  let info = await build(plan);
  const controls = new OrbitControls(camera, renderer.domElement);
  // ---- הליכה: ג'ויסטיק + גרירה להסתכלות + התנגשות בקירות (עוברים רק דרך דלתות) ----
  let yaw = 0, pitch = 0; const joy = { x: 0, y: 0 };
  const applyLook = () => { camera.rotation.order = 'YXZ'; camera.rotation.set(pitch, yaw, 0); };
  function blocked(px, pz) {
    const R = 0.22;
    for (const w of walls2) {
      const dx = w.x2 - w.x1, dz = w.z2 - w.z1, L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((px - w.x1) * dx + (pz - w.z1) * dz) / L2));
      const qx = w.x1 + dx * t, qz = w.z1 + dz * t, dist = Math.hypot(px - qx, pz - qz);
      if (dist < w.T / 2 + R) { const along = t * w.L; if (!w.doors.some(o => along > o.a + 0.08 && along < o.b - 0.08)) return true; }
    }
    return false;
  }
  function stepWalk(dt) {
    if (!walking || (!joy.x && !joy.y)) return;
    const sp = 1.4 * dt, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const mx = (fx * -joy.y + rx * joy.x) * sp, mz = (fz * -joy.y + rz * joy.x) * sp;
    const p = camera.position;
    if (!blocked(p.x + mx, p.z + mz)) { p.x += mx; p.z += mz; }
    else if (!blocked(p.x + mx, p.z)) p.x += mx;
    else if (!blocked(p.x, p.z + mz)) p.z += mz;
  }
  // גרירה על המסך = סיבוב הראש
  let look = null;
  renderer.domElement.addEventListener('pointerdown', e => { if (walking && !drag3) { look = { id: e.pointerId, x: e.clientX, y: e.clientY }; } });
  renderer.domElement.addEventListener('pointermove', e => { if (!look || e.pointerId !== look.id) return; yaw += (e.clientX - look.x) * 0.005; pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - look.y) * 0.004)); look.x = e.clientX; look.y = e.clientY; applyLook(); });
  const endLook = e => { if (look && e.pointerId === look.id) look = null; };
  renderer.domElement.addEventListener('pointerup', endLook); renderer.domElement.addEventListener('pointercancel', endLook);
  const J = $('#joy', m), K = $('#joyK', m);
  J.addEventListener('pointerdown', e => { e.stopPropagation(); J.setPointerCapture(e.pointerId); moveJ(e); });
  J.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') moveJ(e); });
  const endJ = () => { joy.x = joy.y = 0; K.style.left = K.style.top = '35px'; };
  J.addEventListener('pointerup', endJ); J.addEventListener('pointercancel', endJ);
  function moveJ(e) { const r = J.getBoundingClientRect(); let dx = (e.clientX - r.left - 60) / 45, dy = (e.clientY - r.top - 60) / 45; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } joy.x = dx; joy.y = dy; K.style.left = (35 + dx * 45) + 'px'; K.style.top = (35 + dy * 45) + 'px'; }
  // בטלפון לאורך המסך צר — מרחיבים את זווית הצילום כדי לראות את החדר ולא רק קיר
  const walkFov = () => Math.min(90, Math.max(70, 2 * Math.atan(Math.tan(38 * Math.PI / 180) / camera.aspect) * 180 / Math.PI));
  function clearance(x, z) { let d = 1e9; for (const w of walls2) { const dx = w.x2 - w.x1, dz = w.z2 - w.z1, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - w.x1) * dx + (z - w.z1) * dz) / L2)); d = Math.min(d, Math.hypot(x - w.x1 - dx * t, z - w.z1 - dz * t) - w.T / 2); } return d; }
  function startPoint() { // הנקודה הכי מרווחת בדירה, ופונים לכיוון הכי פתוח
    let best = [info.cx, info.cz], bc = -1;
    for (let x = info.minx + 0.3; x < info.maxx; x += 0.2) for (let z = info.minz + 0.3; z < info.maxz; z += 0.2) { const c = clearance(x, z); if (c > bc) { bc = c; best = [x, z]; } }
    let by = 0, bl = -1;
    for (let a = 0; a < 6.28; a += 0.2) { let l = 0; while (l < 15 && !blocked(best[0] - Math.sin(a) * l, best[1] - Math.cos(a) * l)) l += 0.1; if (l > bl) { bl = l; by = a; } }
    return [best[0], best[1], by];
  }
  function orbit() {
    walking = false; ceilOn = null; ceilShow(); controls.enabled = true; amb.intensity = AMB[0]; lamp.intensity = 0; camera.fov = 60; camera.updateProjectionMatrix();
    J.style.display = 'none'; $('#hint3', m).style.display = 'none';
    controls.minDistance = 0.5; controls.maxDistance = 200; controls.enablePan = true; controls.maxPolarAngle = Math.PI / 2.05;
    camera.position.set(info.cx + info.size * 0.6, info.size * 0.9 + 3, info.cz + info.size * 0.9);
    controls.target.set(info.cx, 0, info.cz); controls.update(); applyCut();
  }
  function walk() {
    walking = true; ceilOn = null; ceilShow(); controls.enabled = false;
    J.style.display = 'block'; $('#hint3', m).style.display = 'block'; setTimeout(() => { const h = $('#hint3', m); if (h) h.style.display = 'none'; }, 5000);
    amb.intensity = AMB[1]; lamp.intensity = hasEnv ? 0.9 : 1.2; camera.fov = walkFov(); camera.updateProjectionMatrix();
    const [x, z, y] = startPoint(); camera.position.set(x, 1.6, z); yaw = y; pitch = 0; applyLook(); applyCut();
  }
  orbit();
  $('#mOrbit', m).onclick = orbit; $('#mWalk', m).onclick = walk;
  $('#mInf', m).onclick = () => { P.infraOff = !P.infraOff; if (infG) infG.visible = !P.infraOff; toast(P.infraOff ? 'התשתיות מוסתרות' : (plan.infra || []).length ? 'התשתיות מוצגות (נראות גם דרך הקירות)' : 'עדיין לא סומנו תשתיות — מסמנים בשרטוט, בכלי "⚡ תשתיות"', 3500); };
  $('#mCeil', m).onclick = () => { ceilOn = !(ceilOn == null ? walking : ceilOn); ceilShow(); toast(ceilOn ? 'התקרה מוצגת' : 'התקרה מוסתרת'); };
  $('#mCut', m).onclick = () => { cutOn = !cutOn; applyCut(); $('#mCut', m).textContent = cutOn ? '🧱 קירות מלאים' : '✂️ קירות חתוכים'; };
  if ($('#mBA', m)) $('#mBA', m).onclick = async () => {
    showing = showing === plan ? plan.original : plan; info = await build(showing);
    const l = $('#ba3', m); l.style.display = ''; l.textContent = showing === plan ? 'אחרי (תכנון)' : 'לפני (מצב קיים)';
  };
  // ---- עריכה בתוך התלת־ממד: הוספה בנגיעה, בחירה, גרירה על הרצפה, סיבוב, גודל, מחיקה ----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let placing = null, sel3 = null, drag3 = null, tap0 = null;
  function wall3Panel(w) { // נגיעה בקיר בתלת־ממד: מה מותר לעשות בו, ואפשרות להסיר — עם אותן בדיקות וחלופות
    select3(null); const c = wallRemoveCheck(w), r = WR(w), tag = { red: '⛔ אסור להסיר', orange: '⚠️ הסרה רק עם איש מקצוע', green: '✓ מותר להסיר' }[c.level];
    ED.style.display = 'block'; ED.style.bottom = `calc(${walking ? 150 : 10}px + var(--safe-b))`;
    ED.innerHTML = `<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px"><b style="flex:1;font-size:14px">🧱 ${esc(r.name)} · ${Math.round(len(w))} ס"מ · עובי ${w.thick}</b><span style="font-size:12px;font-weight:700;color:${c.level === 'red' ? '#c0392b' : c.level === 'orange' ? '#b9770e' : '#2e8b57'}">${tag}</span></div>
      ${c.hits.length ? `<div class="muted" style="font-size:12px;margin-bottom:6px">עובר בקיר: ${[...new Set(c.hits.map(h => (INFRA[h.n.type] || INFRA.elec).icon + ' ' + (INFRA[h.n.type] || INFRA.elec).name))].join(' · ')}</div>` : ''}
      <div style="display:flex;gap:6px;justify-content:center"><button class="btn ${c.level === 'green' ? 'danger' : 'sec'} sm" id="w3del">${c.level === 'green' ? '🗑️ הסרת הקיר' : '💡 הסרה / חלופות'}</button><button class="btn sm" id="w3ok">✓</button></div>`;
    $('#w3ok', ED).onclick = () => { ED.style.display = 'none'; };
    $('#w3del', ED).onclick = () => removeWallFlow(w, async () => { ED.style.display = 'none'; changed(); info = await build(showing); });
  }
  function hitWall3(e) { setNdc(e); const hs = ray.intersectObjects(wallMeshes.filter(o => o.parent), false).filter(h => !(cutOn && !walking) || h.point.y <= 1.11); /* החלק החתוך של הקיר לא נראה — אז גם לא נבחר */ if (!hs.length) return null; return plan.walls.find(w => w.id === hs[0].object.userData.wid) || null; }
  const ED = $('#ed3', m), PH = $('#placeHint', m);
  const setNdc = (e) => { const r = renderer.domElement.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); };
  const furnOf = (id) => (plan.furniture || []).find(x => x.id === id);
  function hitFurn3(e) { setNdc(e); const hits = ray.intersectObjects([...furnGroups.values()], true); for (const h of hits) { let o = h.object; while (o && !o.userData.fid) o = o.parent; if (o) return { f: furnOf(o.userData.fid), point: h.point, obj: h.object }; } return null; }
  function floorPoint(e) { setNdc(e); const p = new THREE.Vector3(); return ray.ray.intersectPlane(floorPlane, p) ? p : null; }
  function select3(f) {
    sel3 = f; furnGroups.forEach((g, id) => g.traverse(o => { if (o.material && o.material.emissive) o.material.emissive.setHex(id === f?.id ? 0x553311 : 0); if (o.isSprite) o.material.color.setHex(id === f?.id ? 0xffe0c0 : 0xffffff); }));
    if (!f) { ED.style.display = 'none'; return; }
    const isCat = f.type === 'catItem';
    ED.style.display = 'block'; { const mp = m.querySelector('#matP'), mh = mp && mp.style.display === 'block' ? mp.offsetHeight : 0; ED.style.bottom = `calc(${(walking ? 150 : 10) + mh}px + var(--safe-b))`; }
    ED.innerHTML = `<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px"><b style="flex:1;font-size:14px">${esc(f.name || FURN[f.type].name)}</b><span class="muted" style="font-size:12px">גוררים אותו באצבע כדי להזיז</span></div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:center">
        ${isCat ? '' : '<button class="btn sec sm" data-e="r-15">⟲15°</button><button class="btn sec sm" data-e="r15">⟳15°</button><button class="btn sec sm" data-e="r90">⟳90°</button>'}
        <button class="btn sec sm" data-e="s-">➖ קטן</button><button class="btn sec sm" data-e="s+">➕ גדול</button>
        ${isCat ? '<button class="btn sec sm" data-e="z-">⬇️</button><button class="btn sec sm" data-e="z+">⬆️</button>' : ''}
        <button class="btn sec sm" data-e="dup">⧉</button><button class="btn danger sm" data-e="del" style="padding:7px 10px">🗑️</button><button class="btn sm" data-e="ok">✓</button></div>
      <div class="muted" style="font-size:12px;text-align:center;margin-top:4px">${isCat ? `גובה מהרצפה: ${Math.round(f.z || 0)} ס"מ · רוחב ${Math.round(f.w)} ס"מ` : `${Math.round(f.w)}×${Math.round(f.d)} ס"מ · ${Math.round(f.rot || 0)}°`}</div>`;
    ED.querySelectorAll('[data-e]').forEach(b => b.onclick = async () => {
      const a = b.dataset.e;
      if (a === 'ok') return select3(null);
      if (a === 'del') { plan.furniture = plan.furniture.filter(x => x !== f); changed(); select3(null); info = await build(showing); return; }
      if (a === 'dup') { const n = { ...f, id: 'f' + uid(), x: f.x + 30, y: f.y + 30 }; plan.furniture.push(n); changed(); info = await build(showing); return select3(n); }
      if (a[0] === 'r') f.rot = (((f.rot || 0) + +a.slice(1)) % 360 + 360) % 360;
      if (a === 's+' || a === 's-') { const k = a === 's+' ? 1.1 : 1 / 1.1; f.w = Math.round(f.w * k); f.d = Math.round(f.d * k); }
      if (a === 'z+' || a === 'z-') f.z = Math.max(0, (f.z || 0) + (a === 'z+' ? 5 : -5));
      changed(); info = await build(showing); select3(f);
    });
  }
  async function placeAt(e) {
    const hit = hitFurn3(e), fp = floorPoint(e); if (!fp && !hit) return;
    const P0 = hit ? hit.point : fp, def = FURN[placing.type];
    let z = 0; if (placing.type === 'catItem' && hit && hit.f.type !== 'catItem') z = Math.round(hit.point.y * 100); // על שולחן / מזנון
    plan.furniture = plan.furniture || [];
    let f;
    if (placing.parts) { // סט מפורק: כל פריט נפרד, מסודרים כמו בתמונה
      const W0 = placing.w * 2.2; for (const p of placing.parts) { f = { id: 'f' + uid(), type: 'catItem', x: Math.round(P0.x * 100 + (p.cx - .5) * W0), y: Math.round(P0.z * 100), rot: 0, w: Math.max(6, Math.round(p.w * W0)), d: 10, ...(placing.extra || {}), part: p.i, z }; plan.furniture.push(f); }
    } else { f = { id: 'f' + uid(), type: placing.type, x: Math.round(P0.x * 100), y: Math.round(P0.z * 100), rot: 0, w: placing.w || def.w, d: placing.d || def.d, ...(placing.extra || {}), z }; plan.furniture.push(f); }
    placing = null; PH.style.display = 'none'; changed();
    info = await build(showing); select3(f); toast(z ? `הונח על המשטח (${z} ס"מ)` : 'הונח');
  }
  $('#mAdd', m).onclick = () => {
    if (showing !== plan) return toast('במצב "לפני" אי אפשר להוסיף');
    const cat = (typeof S !== 'undefined' ? S.catalog : []).filter(x => !x.deleted && (x.img || x.th));
    const cats = [...new Set(Object.values(FURN).map(f => f.cat))].filter(c => c !== '__hidden');
    modal('➕ מה להוסיף?', `${cat.length ? `<h3>מהקטלוג שלך</h3><div class="muted">מוצר שנוגעים בו על שולחן — יונח על השולחן.</div><div class="thumbs">${cat.map(it => `<div class="t" data-ci="${it.id}" style="background:#fff"><img src="${it.th || ''}" style="object-fit:contain"><div style="position:absolute;bottom:0;left:0;right:0;background:linear-gradient(transparent,rgba(0,0,0,.65));color:#fff;font-size:10px;padding:10px 4px 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(it.name)}</div></div>`).join('')}</div>` : ''}
      ${cats.map(c => `<h3 style="margin-top:10px">${c}</h3><div class="chips">${Object.entries(FURN).filter(([, f]) => f.cat === c).map(([k, f]) => `<span class="chip" data-fk="${k}">${f.name}</span>`).join('')}</div>`).join('')}`, (b, close) => {
      const go = (pl, name) => { placing = pl; close(); select3(null); PH.textContent = `👆 נוגעים במקום שבו לשים: ${name}`; PH.style.display = 'block'; };
      b.querySelectorAll('[data-fk]').forEach(el => el.onclick = () => go({ type: el.dataset.fk }, FURN[el.dataset.fk].name));
      b.querySelectorAll('[data-ci]').forEach(el => el.onclick = async () => {
        const it = cat.find(x => x.id === el.dataset.ci), sub = it.sub || it.cat || '';
        const w = /פמוט|אגרטל|נר|פסל|קערה|מגש/.test(sub + it.name) ? 25 : /מנור|תאור/.test(sub + it.name) ? 45 : /כיס|כורס|שידה|ספה|שולחן/.test(sub + it.name) ? 90 : 40;
        const parts = typeof itemParts === 'function' ? await itemParts(it) : [];
        if (parts.length >= 2) { close(); const ch = await choosePartsDialog(it, parts); if (ch === undefined) return;
          if (ch) return go({ type: 'catItem', w, d: w, parts: ch.map(i => parts[i]), extra: { itemId: it.id, name: it.name } }, it.name); }
        go({ type: 'catItem', w, d: w, extra: { itemId: it.id, name: it.name } }, it.name);
      });
    });
  };
  // אירועי מגע על הקנבס (בנוסף לסיבוב המבט/המצלמה)
  renderer.domElement.addEventListener('pointerdown', e => {
    tap0 = { x: e.clientX, y: e.clientY, t: Date.now() };
    if (sel3 && !placing) { const h = hitFurn3(e); if (h && h.f === sel3) { drag3 = { id: e.pointerId }; controls.enabled = false; look = null; renderer.domElement.setPointerCapture(e.pointerId); } }
  }, true);
  renderer.domElement.addEventListener('pointermove', e => {
    if (!drag3 || e.pointerId !== drag3.id) return; e.stopImmediatePropagation();
    const p = floorPoint(e); if (!p) return; sel3.x = Math.round(p.x * 100); sel3.y = Math.round(p.z * 100);
    const g = furnGroups.get(sel3.id); if (g) placeGroup(g, sel3), sel3.type === 'catItem' && (g.rotation.y = 0);
  }, true);
  renderer.domElement.addEventListener('pointerup', async e => {
    if (drag3 && e.pointerId === drag3.id) { drag3 = null; controls.enabled = !walking; changed(); select3(sel3); return; }
    if (!tap0 || Math.hypot(e.clientX - tap0.x, e.clientY - tap0.y) > 8 || Date.now() - tap0.t > 450) return;
    if (placing) return placeAt(e);
    const h = hitFurn3(e); if (!h && showing === plan) { const w = hitWall3(e); if (w) return wall3Panel(w); }
    select3(h ? h.f : null);
  }, true);
  // ---- חומרים ----
  // 🎨 מגירת חומרים בתחתית — גוללים לצדדים ורואים את השינוי מיד בתלת־ממד (בלי חלון שמסתיר)
  let matTab = 'floor';
  const MP = document.createElement('div'); MP.id = 'matP';
  MP.style.cssText = 'position:absolute;left:0;right:0;bottom:0;z-index:4;background:rgba(255,253,250,.94);border-radius:16px 16px 0 0;box-shadow:0 -4px 16px #0003;padding:8px 8px calc(8px + var(--safe-b));display:none;color:var(--ink)';
  m.firstElementChild.appendChild(MP);
  const swFloor = (k) => { const c = floorCanvas(k), t = document.createElement('canvas'); t.width = t.height = 64; t.getContext('2d').drawImage(c, 0, 0, 256, 256, 0, 0, 64, 64); return t.toDataURL(); };
  function drawMat() {
    const cat = (typeof S !== 'undefined' ? S.catalog : []).filter(x => !x.deleted && ['ריצוף', 'חיפוי קירות', 'משטחים'].includes(x.cat));
    const item = (on, inner, attr, label) => `<div ${attr} style="flex:none;width:68px;text-align:center;cursor:pointer"><div style="width:60px;height:60px;margin:0 auto;border-radius:12px;overflow:hidden;border:3px solid ${on ? 'var(--accent)' : 'transparent'};box-shadow:0 1px 4px #0003">${inner}</div><div style="font-size:10.5px;line-height:1.15;margin-top:3px">${label}</div></div>`;
    MP.innerHTML = `<div style="display:flex;gap:6px;align-items:center;margin-bottom:6px">
        <button class="chip ${matTab === 'floor' ? 'on' : ''}" data-mt="floor">🟫 ריצוף</button><button class="chip ${matTab === 'wall' ? 'on' : ''}" data-mt="wall">🎨 צבע קירות</button>
        <span style="flex:1"></span><button class="btn sm" id="matX">✓ סגירה</button></div>
      <div style="display:flex;gap:8px;overflow-x:auto;padding:2px 2px 4px;-webkit-overflow-scrolling:touch">${matTab === 'floor'
        ? Object.entries(FLOORS).map(([k, f]) => item(plan.mat.floor === k, `<img src="${swFloor(k)}" style="width:100%;height:100%;display:block">`, `data-f="${k}"`, f.name)).join('')
          + cat.map(it => item(plan.mat.floor === 'cat:' + it.id, `<img src="${it.th || ''}" style="width:100%;height:100%;object-fit:cover;display:block">`, `data-cf="${it.id}"`, esc(it.name))).join('')
        : PAINTS.map(([c, n]) => item(plan.mat.wall === c, `<div style="width:100%;height:100%;background:${c}"></div>`, `data-w="${c}"`, n)).join('')
          + `<label style="flex:none;width:68px;text-align:center"><div style="width:60px;height:60px;margin:0 auto;border-radius:12px;overflow:hidden;box-shadow:0 1px 4px #0003;position:relative;background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red)"><input type="color" id="wc" value="${plan.mat.wall}" style="position:absolute;inset:0;opacity:0;width:100%;height:100%"></div><div style="font-size:10.5px;margin-top:3px">צבע אחר</div></label>`}</div>
      ${matTab === 'wall' ? '<div class="muted" style="font-size:11px">קירות נושאים וממ"ד נשארים בצבע הסימון שלהם.</div>' : !cat.length ? '<div class="muted" style="font-size:11px">מוצרי ריצוף מהקטלוג יופיעו כאן אוטומטית.</div>' : ''}`;
    const apply = async () => { changed(); info = await build(showing); drawMat(); };
    MP.querySelectorAll('[data-mt]').forEach(x => x.onclick = () => { matTab = x.dataset.mt; drawMat(); });
    MP.querySelectorAll('[data-f]').forEach(x => x.onclick = () => { plan.mat.floor = x.dataset.f; apply(); });
    MP.querySelectorAll('[data-cf]').forEach(x => x.onclick = () => { plan.mat.floor = 'cat:' + x.dataset.cf; apply(); });
    MP.querySelectorAll('[data-w]').forEach(x => x.onclick = () => { plan.mat.wall = x.dataset.w; apply(); });
    const wc = MP.querySelector('#wc'); if (wc) wc.oninput = () => { plan.mat.wall = wc.value; changed(); build(showing).then(r => info = r); };
    $('#matX', MP).onclick = () => toggleMat(false);
  }
  function toggleMat(on) {
    MP.style.display = on ? 'block' : 'none'; if (on) drawMat();
    J.style.bottom = on ? `calc(${MP.offsetHeight + 14}px + var(--safe-b))` : 'calc(24px + var(--safe-b))';
    $('#mMat', m).classList.toggle('sec', !on);
  }
  $('#mMat', m).onclick = () => toggleMat(MP.style.display === 'none');
  // ---- הקלטת וידאו של מה שעל המסך (חינם, בלי AI) ----
  let rec = null;
  function recMime() { for (const t of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']) if (window.MediaRecorder?.isTypeSupported?.(t)) return t; return ''; }
  function startRec() {
    if (!window.MediaRecorder || !renderer.domElement.captureStream) { toast('הדפדפן הזה לא תומך בהקלטת וידאו'); return false; }
    const mime = recMime(), chunks = [];
    rec = new MediaRecorder(renderer.domElement.captureStream(30), mime ? { mimeType: mime, videoBitsPerSecond: 6e6 } : undefined);
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const type = (rec.mimeType || mime || 'video/webm').split(';')[0], blob = new Blob(chunks, { type }); rec = null;
      $('#recDot', m).style.display = 'none'; $('#mRec', m).textContent = '⏺️ הקלטה';
      const ext = type.includes('mp4') ? 'mp4' : 'webm';
      modal('🎥 סרטון הסיור', '', b => videoPlayer(b, blob, `סיור-תלת-ממד.${ext}`));
    };
    rec.start(500); $('#recDot', m).style.display = 'block'; $('#mRec', m).textContent = '⏹️ עצירה';
    return true;
  }
  $('#mRec', m).onclick = () => { if (rec) rec.stop(); else if (startRec()) toast('מקליט — מסתובבים בבית ולוחצים "עצירה"'); };
  // ---- סיור אוטומטי מוקלט: מבט 360° מבפנים ואז "רחפן" מעל הדירה ----
  let tour = null;
  $('#mTour', m).onclick = () => {
    if (tour || rec) return;
    walk(); $('#hint3', m).style.display = 'none'; J.style.display = 'none';
    if (!startRec()) return;
    const [x0, z0] = [camera.position.x, camera.position.z], t0 = performance.now(), y0 = yaw;
    tour = (now) => {
      const t = (now - t0) / 1000;
      if (t < 9) { yaw = y0 + (t / 9) * Math.PI * 2; pitch = -0.05; camera.position.set(x0, 1.6, z0); applyLook(); }
      else if (t < 17) {
        if (walking) { walking = false; ceilOn = null; ceilShow(); amb.intensity = AMB[0]; lamp.intensity = 0; applyCut(); }
        const k = (t - 9) / 8, e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, a = y0 + Math.PI * 2 + e * Math.PI * 1.2;
        const R = info.size * (0.3 + e * 0.6), hgt = 1.6 + e * (info.size * 0.9 + 2);
        camera.position.set(info.cx + Math.sin(a) * R, hgt, info.cz + Math.cos(a) * R); camera.lookAt(info.cx, 0.5, info.cz);
      } else { tour = null; rec?.stop(); orbit(); }
    };
  };
  let alive = true, last = performance.now();
  const loop = (now) => { if (!alive) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; if (tour) tour(now); else stepWalk(dt); lamp.position.set(camera.position.x, Math.min(camera.position.y + 0.6, H - 0.1), camera.position.z); renderer.render(scene, camera); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  const onResize = () => { camera.aspect = box.clientWidth / box.clientHeight; if (walking) camera.fov = walkFov(); camera.updateProjectionMatrix(); renderer.setSize(box.clientWidth, box.clientHeight); };
  addEventListener('resize', onResize);
  $('#x3', m).onclick = () => { if (rec) { rec.onstop = null; rec.stop(); } alive = false; removeEventListener('resize', onResize); renderer.dispose(); m.remove(); };
}

// ---------------- ייצוא DXF (R12 — נפתח באוטוקאד, סקצ'אפ, רביט) ----------------
function buildDXF(plan) {
  const out = [];
  const add = (...a) => out.push(...a);
  const Y = (y) => -y; // DXF: ציר Y כלפי מעלה
  const layers = { FURNITURE: 30, WALL_INTERIOR: 8, WALL_EXTERIOR: 7, WALL_BEARING: 1, WALL_MAMAD: 1, WALL_UNVERIFIED: 2, DOORS: 4, WINDOWS: 5, DIMENSIONS: 3 };
  const wl = (t) => ({ interior: 'WALL_INTERIOR', exterior: 'WALL_EXTERIOR', bearing: 'WALL_BEARING', mamad: 'WALL_MAMAD', unknown: 'WALL_UNVERIFIED' }[t] || 'WALL_INTERIOR');
  const line = (L, x1, y1, x2, y2) => add('0', 'LINE', '8', L, '10', x1.toFixed(2), '20', Y(y1).toFixed(2), '30', '0', '11', x2.toFixed(2), '21', Y(y2).toFixed(2), '31', '0');
  const text = (L, x, y, h, s, rot = 0) => add('0', 'TEXT', '8', L, '10', x.toFixed(2), '20', Y(y).toFixed(2), '30', '0', '40', h.toFixed(2), '1', s, '50', rot.toFixed(2), '72', '1', '11', x.toFixed(2), '21', Y(y).toFixed(2), '31', '0');
  add('0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '5', '0', 'ENDSEC');
  add('0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', String(Object.keys(layers).length));
  for (const [n, c] of Object.entries(layers)) add('0', 'LAYER', '2', n, '70', '0', '62', String(c), '6', 'CONTINUOUS');
  add('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');
  for (const w of plan.walls) {
    const L = len(w), ops = plan.openings.filter(o => o.wallId === w.id).sort((a, b) => a.pos - b.pos);
    const u = along(w, 0), nx = -u.uy * w.thick / 2, ny = u.ux * w.thick / 2, layer = wl(w.type);
    // שני קווי הקיר, עם הפסקות בפתחים
    const segs = []; let s = 0;
    for (const o of ops) { segs.push([s, Math.max(s, o.pos - o.width / 2)]); s = o.pos + o.width / 2; }
    segs.push([s, L]);
    for (const [a, b] of segs) {
      if (b - a < 0.5) continue;
      const A = along(w, a), B = along(w, b);
      line(layer, A.x + nx, A.y + ny, B.x + nx, B.y + ny); line(layer, A.x - nx, A.y - ny, B.x - nx, B.y - ny);
      line(layer, A.x + nx, A.y + ny, A.x - nx, A.y - ny); line(layer, B.x + nx, B.y + ny, B.x - nx, B.y - ny);
    }
    for (const o of ops) {
      const A = along(w, o.pos - o.width / 2), B = along(w, o.pos + o.width / 2);
      if (o.kind === 'window') {
        line('WINDOWS', A.x + nx, A.y + ny, B.x + nx, B.y + ny); line('WINDOWS', A.x - nx, A.y - ny, B.x - nx, B.y - ny); line('WINDOWS', A.x, A.y, B.x, B.y);
      } else {
        const f = o.flip ? -1 : 1, px = -u.uy * f, py = u.ux * f;
        const hx = A.x + px * w.thick / 2, hy = A.y + py * w.thick / 2;
        line('DOORS', hx, hy, hx + px * o.width, hy + py * o.width);
        // קשת פתיחה
        const n360 = (v) => ((v % 360) + 360) % 360;
        const a1 = n360(Math.atan2(-py, px) * 180 / Math.PI), a2 = n360(Math.atan2(-u.uy, u.ux) * 180 / Math.PI);
        const [start, end] = Math.abs(n360(a1 + 90) - a2) < 1 ? [a1, a2] : [a2, a1];
        add('0', 'ARC', '8', 'DOORS', '10', hx.toFixed(2), '20', Y(hy).toFixed(2), '30', '0', '40', o.width.toFixed(2), '50', start.toFixed(2), '51', end.toFixed(2));
      }
    }
    if (L >= 20) {
      const m = along(w, L / 2), off = w.thick / 2 + 15; let ang = Math.atan2(-m.uy, m.ux) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
      text('DIMENSIONS', m.x - m.uy * off, m.y + m.ux * off, 10, String(fmt(L)), ang);
    }
  }
  for (const f of (plan.furniture || [])) {
    const d = FURN[f.type]; if (!d) continue;
    const a = (f.rot || 0) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
    const P2 = (lx, ly) => [f.x + lx * c - ly * sn, f.y + lx * sn + ly * c];
    if (d.round) add('0', 'CIRCLE', '8', 'FURNITURE', '10', f.x.toFixed(2), '20', Y(f.y).toFixed(2), '30', '0', '40', (f.w / 2).toFixed(2));
    else { const q = [P2(-f.w / 2, -f.d / 2), P2(f.w / 2, -f.d / 2), P2(f.w / 2, f.d / 2), P2(-f.w / 2, f.d / 2)]; for (let i = 0; i < 4; i++) line('FURNITURE', ...q[i], ...q[(i + 1) % 4]); }
    text('FURNITURE', f.x, f.y, 8, d.name, 0);
  }
  add('0', 'ENDSEC', '0', 'EOF');
  return out.join('\r\n');
}
async function exportDXF(p) {
  if (!p.plan?.walls.length) return toast('אין עדיין קירות לייצא');
  const blob = new Blob([buildDXF(p.plan)], { type: 'application/dxf' });
  const name = `${p.name}-תוכנית.dxf`;
  const file = new File([blob], name, { type: 'application/dxf' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('הקובץ נשמר. יחידות: ס"מ. שכבות לפי סוג קיר, דלתות, חלונות ומידות.', 4000);
}

// SVG להדפסה
function printSVG(plan) {
  if (!plan?.walls.length) return '';
  const xs = plan.walls.flatMap(w => [w.x1, w.x2]), ys = plan.walls.flatMap(w => [w.y1, w.y2]);
  const minx = Math.min(...xs) - 50, miny = Math.min(...ys) - 50, W = Math.max(...xs) - minx + 50, Hh = Math.max(...ys) - miny + 50;
  const save = { ...P.view }, saveSel = P.sel, savePlan = P.plan; P.view = { s: 1, tx: 0, ty: 0 }; P.sel = null; P.plan = plan;
  const inner = planSVG(plan, { forPrint: true });
  P.view = save; P.sel = saveSel; P.plan = savePlan;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minx} ${miny} ${W} ${Hh}" style="width:100%;max-height:600px">${DEFS}${inner}</svg>`;
}

// =====================================================================
// ⚡💧 תשתיות בתוכנית (חשמל, מים, ביוב, גז, מיזוג) — סימון, אזהרות לפני הריסה/פתח, וחלופות
// =====================================================================
const INFRA = {
  elec:  { name: 'קו חשמל', icon: '⚡', color: '#e0a100', who: 'חשמלאי מוסמך', y: 2.3 },
  water: { name: 'צנרת מים', icon: '💧', color: '#1e88e5', who: 'אינסטלטור', y: 0.35 },
  drain: { name: 'ביוב / ניקוז (קולטן)', icon: '🚽', color: '#6d4c41', who: 'אינסטלטור ומהנדס', y: 0.12 },
  gas:   { name: 'קו גז', icon: '🔥', color: '#e53935', who: 'טכנאי גז מורשה', y: 0.55 },
  ac:    { name: 'מיזוג / תעלה', icon: '❄️', color: '#00acc1', who: 'טכנאי מיזוג', y: 2.45 }
};
const infraRule = (type, act) => (PR().infra?.[type] || {})[act] || 'orange';
const planInfra = (pl) => (pl.infra = pl.infra || []);
const LV = { green: 0, orange: 1, red: 2 }, worst = (a, b) => LV[a] >= LV[b] ? a : b;

// החלק של קו התשתית שעובר בתוך גוף הקיר → טווח [a,b] בס"מ לאורך הקיר
function infraSpan(w, n) {
  const L = len(w); if (L < 1) return null; const ux = (w.x2 - w.x1) / L, uy = (w.y2 - w.y1) / L, hw = (w.thick || 10) / 2 + 8;
  const loc = (x, y) => [(x - w.x1) * ux + (y - w.y1) * uy, -(x - w.x1) * uy + (y - w.y1) * ux];
  let [t1, n1] = loc(n.x1, n.y1), [t2, n2] = loc(n.x2, n.y2), lo = 0, hi = 1;
  const clip = (p, q) => { if (Math.abs(p) < 1e-9) return q >= 0; const r = q / p; if (p < 0) { if (r > hi) return false; if (r > lo) lo = r; } else { if (r < lo) return false; if (r < hi) hi = r; } return true; };
  const dt = t2 - t1, dn = n2 - n1;
  if (!(clip(-dt, t1) && clip(dt, L - t1) && clip(-dn, n1 + hw) && clip(dn, hw - n1))) return null;
  let a = t1 + dt * lo, b = t1 + dt * hi; if (a > b) [a, b] = [b, a]; if (b - a < 20) { const c = (a + b) / 2; a = c - 10; b = c + 10; } // חצייה — רצועה קטנה
  return [Math.max(0, a), Math.min(L, b)];
}
function infraOnWall(w, pl = P.plan) { return planInfra(pl).map(n => ({ n, span: infraSpan(w, n) })).filter(h => h.span); }
// מה מונע / מגביל את הסרת הקיר: כלל הקיר עצמו + התשתיות שעוברות בו
function wallRemoveCheck(w) {
  const reasons = [], wr = deleteRule(w); let level = 'green';
  if (wr) { reasons.push({ level: wr.level, text: wr.msg, wall: true }); level = worst(level, wr.level); }
  const hits = infraOnWall(w);
  for (const h of hits) { const t = INFRA[h.n.type] || INFRA.elec, lv = infraRule(h.n.type, 'remove'); if (lv === 'green') continue; level = worst(level, lv);
    reasons.push({ level: lv, text: `${t.icon} ${t.name} עובר בקיר (${Math.round(h.span[1] - h.span[0])} ס"מ). ${lv === 'red' ? 'ספר הכללים אוסר להרוס קיר שהוא עובר בו.' : `אפשר רק אחרי העתקה על ידי ${t.who}.`}` }); }
  return { level, reasons, hits, wallLevel: wr ? wr.level : 'green' };
}
// הקטעים הפנויים מתשתית לאורך הקיר
function freeSpans(w, hits, pad = 15) {
  const L = len(w), busy = hits.map(h => [Math.max(0, h.span[0] - pad), Math.min(L, h.span[1] + pad)]).sort((a, b) => a[0] - b[0]), out = []; let s = 0;
  for (const [a, b] of busy) { if (a - s > 1) out.push([s, a]); s = Math.max(s, b); } if (L - s > 1) out.push([s, L]); return out;
}
function doRemoveWall(w) { P.plan.walls = P.plan.walls.filter(x => x !== w); P.plan.openings = P.plan.openings.filter(o => o.wallId !== w.id); }
// 🧱 הסרת קיר — עם בדיקת כללים, ואם יש מניעה: חלופות אוטומטיות לבחירה
function removeWallFlow(w, done) {
  const c = wallRemoveCheck(w);
  if (c.level === 'green') { doRemoveWall(w); return done(); }
  const L = len(w), free = freeSpans(w, c.hits).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])), big = free[0], bigW = big ? big[1] - big[0] : 0;
  const opn = openingRule(w, 'door'), canOpen = (!opn || opn.level !== 'red') && bigW >= 70, infraRed = c.hits.some(h => infraRule(h.n.type, 'remove') === 'red');
  const canPartial = c.wallLevel !== 'red' && c.hits.length && free.some(f => f[1] - f[0] >= 40);
  const canForce = c.level !== 'red';
  const WR_ = WR(w), alts = [];
  if (canPartial) alts.push({ k: 'partial', t: '✂️ הסרה חלקית', d: `מסירים רק את החלקים הפנויים (${free.filter(f => f[1] - f[0] >= 40).map(f => Math.round(f[1] - f[0]) + ' ס"מ').join(' + ')}) ומשאירים קטע קיר במקום שבו עוברת התשתית.` });
  if (canOpen) alts.push({ k: 'open', t: '🚪 פתח רחב במקום הריסה', d: `פותחים מעבר של עד ${Math.round(Math.min(bigW, 240))} ס"מ בחלק ${c.hits.length ? 'הפנוי מתשתית' : 'הקיר'}${opn ? ' (דורש אישור איש מקצוע)' : ''}. הקיר והקורה שמעליו נשארים.` });
  if (canForce) alts.push({ k: 'force', t: c.hits.length ? '🔧 להסיר ולהעתיק את התשתית' : '🔧 להסיר בכל זאת — באחריות איש מקצוע', d: `מסירים את כל הקיר. ${c.hits.length ? 'התשתית תסומן "להעתקה" — ' + [...new Set(c.hits.map(h => (INFRA[h.n.type] || INFRA.elec).who))].join(', ') + '.' : 'באחריות איש מקצוע.'}` });
  alts.push({ k: 'ai', t: '🤖 רעיונות נוספים מה-AI', d: 'ה-AI מציע חלופות תכנון לפי סוג הקיר והתשתיות (טקסט בלבד — לא משנה את התוכנית).' });
  modal(c.level === 'red' ? '⛔ אי אפשר להסיר את הקיר הזה' : '⚠️ לפני שמסירים את הקיר', `
    <div class="muted" style="margin-bottom:6px">${esc(WR_.name)} · ${Math.round(L)} ס"מ</div>
    ${c.reasons.map(r => `<div class="rule ${r.level}"><span class="dot ${r.level}"></span><div>${esc(r.text)}</div></div>`).join('')}
    <h3 style="margin:12px 0 6px">חלופות</h3>
    ${alts.map(a => `<button class="card" data-alt="${a.k}" style="display:block;width:100%;text-align:right;margin:0 0 8px;border:1px solid var(--line)"><b>${a.t}</b><div class="muted" style="font-size:13px">${esc(a.d)}</div></button>`).join('')}
    <div id="altAI"></div>
    <button class="btn sec full" id="altNo">ביטול — להשאיר את הקיר</button>`, (b, close) => {
    $('#altNo', b).onclick = close;
    b.querySelectorAll('[data-alt]').forEach(bt => bt.onclick = async () => {
      const k = bt.dataset.alt;
      if (k === 'force') { c.hits.forEach(h => h.n.moved = true); doRemoveWall(w); close(); toast('הקיר הוסר · התשתית סומנה "להעתקה"', 3500); return done(); }
      if (k === 'open') { const a0 = big[0] + (big[0] < 1 ? 0 : 10), a1 = big[1] - (big[1] > L - 1 ? 0 : 10), width = Math.round(Math.min(a1 - a0, 240)), pos = a1 - a0 > 240 ? (a0 + a1) / 2 : a0 + width / 2, d = OPENING_DEF.door; // צמוד לקצה הקיר כשאפשר — בלי להשאיר "עמודון" מיותר
        P.plan.openings.push({ id: 'o' + uid(), wallId: w.id, kind: 'door', pos, width, height: d.height, sill: 0, style: 'open' }); close(); toast(`נפתח מעבר של ${width} ס"מ`, 3500); return done(); }
      if (k === 'partial') { const keep = [], Lw = len(w), ux = (w.x2 - w.x1) / Lw, uy = (w.y2 - w.y1) / Lw; let s = 0;
        for (const f of free.filter(f => f[1] - f[0] >= 40).sort((a, b2) => a[0] - b2[0])) { if (f[0] - s > 1) keep.push([s, f[0]]); s = f[1]; } if (Lw - s > 1) keep.push([s, Lw]);
        const ops = P.plan.openings.filter(o => o.wallId === w.id); doRemoveWall(w);
        for (const [a, e] of keep) { const nw = { ...w, id: 'w' + uid(), x1: Math.round(w.x1 + ux * a), y1: Math.round(w.y1 + uy * a), x2: Math.round(w.x1 + ux * e), y2: Math.round(w.y1 + uy * e) }; P.plan.walls.push(nw);
          if (P.plan.original && isExisting(w)) P.plan.original.walls.push({ ...nw }); // הקטע שנשאר הוא עדיין קיר קיים — הכללים ממשיכים לחול עליו
          for (const o of ops) if (o.pos >= a && o.pos <= e) P.plan.openings.push({ ...o, id: 'o' + uid(), wallId: nw.id, pos: o.pos - a }); }
        close(); toast(`הוסרו החלקים הפנויים · נשארו ${keep.length} קטעי קיר עם התשתית`, 4000); return done(); }
      if (k === 'ai') { const out = $('#altAI', b);
        if (!(S.settings.apiKey || '').trim()) { out.innerHTML = '<div class="rule orange"><span class="dot orange"></span><div>לרעיונות מה-AI צריך מפתח AI בהגדרות.</div></div>'; return; }
        out.innerHTML = '<div class="spinner"></div>';
        try { const txt = await geminiText([{ text: `You are an Israeli interior architect. The designer wants to remove a wall but there are constraints. Suggest 3 short, practical design alternatives in Hebrew (numbered, 1-2 sentences each), that respect the constraints and still achieve an open feeling.
Wall: ${WR_.name}, length ${Math.round(L)}cm, thickness ${w.thick}cm.
Constraints:
${c.reasons.map(r => '- ' + r.text).join('\n')}
Rules book: ${planRuleLines().map(r => r.text).join(' | ')}` }], false);
          out.innerHTML = `<div class="rule green" style="margin-bottom:8px"><span class="dot green"></span><div style="white-space:pre-wrap">${esc(txt.trim())}</div></div>`; }
        catch (e) { out.innerHTML = errBox(e, 'margin-bottom:8px'); } }
    });
  });
}
// פתח חדש (דלת/חלון) מול תשתית בקיר
function infraOpenCheck(w, pos, width) {
  const hits = infraOnWall(w).filter(h => h.span[1] > pos - width / 2 && h.span[0] < pos + width / 2); let level = 'green'; const msg = [];
  for (const h of hits) { const lv = infraRule(h.n.type, 'open'), t = INFRA[h.n.type] || INFRA.elec; if (lv === 'green') continue; level = worst(level, lv); msg.push(`${t.icon} ${t.name}`); }
  if (level === 'green') return true;
  return checkRule({ level, msg: level === 'red' ? `בדיוק כאן עובר בקיר: ${msg.join(', ')}. ספר הכללים אוסר לפתוח כאן פתח — בוחרים מקום אחר בקיר.` : `בדיוק כאן עובר בקיר: ${msg.join(', ')}. פתח כאן מחייב העתקת התשתית על ידי איש מקצוע. להמשיך?` });
}

// ---------- שרטוט דו־ממדי ----------
function infraSVG(pl, s) {
  if (P.infraOff) return ''; let out = '';
  for (const n of planInfra(pl)) { const t = INFRA[n.type] || INFRA.elec, sel = P.sel?.kind === 'infra' && P.sel.id === n.id, mx = (n.x1 + n.x2) / 2, my = (n.y1 + n.y2) / 2, r = 9 / s;
    out += `<line x1="${n.x1}" y1="${n.y1}" x2="${n.x2}" y2="${n.y2}" stroke="${sel ? '#ff3d00' : t.color}" stroke-width="${(sel ? 4 : 2.5) / s}" stroke-dasharray="${n.moved ? `${2 / s} ${5 / s}` : `${8 / s} ${4 / s}`}" stroke-linecap="round" opacity="${n.moved ? 0.55 : 1}"/>
      <circle cx="${mx}" cy="${my}" r="${r}" fill="#fff" stroke="${t.color}" stroke-width="${1.5 / s}"/><text x="${mx}" y="${my + r * 0.38}" font-size="${r * 1.15}" text-anchor="middle">${t.icon}</text>`; }
  if (P.tool === 'infra' && P.infraA) out += `<circle cx="${P.infraA.x}" cy="${P.infraA.y}" r="${6 / s}" fill="${(INFRA[P.infraType] || INFRA.elec).color}"/>`;
  return out;
}
const infraSnap = (pt) => { const st = AID().step; let p = { x: Math.round(pt.x / st) * st, y: Math.round(pt.y / st) * st }; const h = hitWall(pt); // נצמד לציר הקיר כשנוגעים עליו
  if (h) { const w = h.w, L = len(w) || 1; p = { x: Math.round(w.x1 + (w.x2 - w.x1) * h.pos / L), y: Math.round(w.y1 + (w.y2 - w.y1) * h.pos / L) }; } return p; };
function hitInfra(pt) { const r = 14 / P.view.s; let best = null, bd = r;
  for (const n of planInfra(P.plan)) { const ex = n.x2 - n.x1, ey = n.y2 - n.y1, L2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((pt.x - n.x1) * ex + (pt.y - n.y1) * ey) / L2)), d = Math.hypot(pt.x - (n.x1 + t * ex), pt.y - (n.y1 + t * ey)); if (d < bd) { bd = d; best = n; } } return best; }
function infraTap(pt) { // מחזיר true אם הנגיעה טופלה
  if (P.showOriginal) return false;
  if (P.tool === 'infra') { const p = infraSnap(pt);
    if (!P.infraA) { P.infraA = p; draw(); return true; }
    if (Math.hypot(p.x - P.infraA.x, p.y - P.infraA.y) < 5) { P.infraA = null; draw(); return true; }
    planInfra(P.plan).push({ id: 'n' + uid(), type: P.infraType || 'elec', x1: P.infraA.x, y1: P.infraA.y, x2: p.x, y2: p.y }); P.infraA = p; changed(); draw(); return true; } // ממשיכים בשרשרת מהנקודה האחרונה
  if (P.tool === 'select' && !P.infraOff) { const n = hitInfra(pt); if (n) { P.sel = { kind: 'infra', id: n.id }; draw(); renderProps(); return true; } }
  return false;
}
function infraBar(bar) { // הסרגל הצף: בחירת סוג בזמן סימון, או עריכת קו שנבחר
  if (P.tool === 'infra' && !P.showOriginal) { P.infraType = P.infraType || 'elec';
    bar.style.display = 'flex'; bar.innerHTML = `<div class="muted" style="width:100%;text-align:center;font-size:12px">נוגעים בנקודת התחלה ואז בנקודת סיום · נגיעה על קיר נצמדת אליו</div>
      ${Object.entries(INFRA).map(([k, t]) => `<button class="chip ${P.infraType === k ? 'on' : ''}" data-it="${k}" style="padding:5px 9px;font-size:12px">${t.icon} ${t.name.split(' /')[0]}</button>`).join('')}
      <button class="btn sec sm" id="inNew">⏹ קו חדש</button><button class="btn sm" id="inOk">✓ סיום</button>`;
    bar.querySelectorAll('[data-it]').forEach(b => b.onclick = () => { P.infraType = b.dataset.it; P.infraA = null; renderFBar(); draw(); });
    $('#inNew', bar).onclick = () => { P.infraA = null; draw(); }; $('#inOk', bar).onclick = () => { P.infraA = null; setTool('select'); renderProps(); };
    return true; }
  if (P.sel?.kind === 'infra') { const n = planInfra(P.plan).find(x => x.id === P.sel.id); if (!n) return false; const t = INFRA[n.type] || INFRA.elec;
    bar.style.display = 'flex'; bar.innerHTML = `<b style="font-size:13px">${t.icon} ${t.name} · ${Math.round(Math.hypot(n.x2 - n.x1, n.y2 - n.y1))} ס"מ${n.moved ? ' · להעתקה' : ''}</b>
      <select id="inT" style="padding:5px;width:auto">${Object.entries(INFRA).map(([k, x]) => `<option value="${k}" ${n.type === k ? 'selected' : ''}>${x.icon} ${x.name}</option>`).join('')}</select>
      <button class="btn danger sm" id="inDel">🗑️</button><button class="btn sm" id="inX">✓</button>`;
    $('#inT', bar).onchange = e => { n.type = e.target.value; changed(); draw(); renderFBar(); };
    $('#inDel', bar).onclick = () => { P.plan.infra = P.plan.infra.filter(x => x !== n); P.sel = null; changed(); draw(); renderProps(); };
    $('#inX', bar).onclick = () => { P.sel = null; draw(); renderProps(); };
    return true; }
  return false;
}
// ---------- תלת־ממד: התשתיות כצינורות צבעוניים שנראים גם דרך הקירות ----------
function infra3D(THREE, pl) {
  const g = new THREE.Group();
  for (const n of planInfra(pl)) { const t = INFRA[n.type] || INFRA.elec, L = Math.hypot(n.x2 - n.x1, n.y2 - n.y1) / 100; if (L < 0.02) continue;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, L, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(t.color), depthTest: false, transparent: true, opacity: n.moved ? 0.35 : 0.9 }));
    m.rotation.z = Math.PI / 2; const h = new THREE.Group(); h.add(m); h.position.set((n.x1 + n.x2) / 200, t.y, (n.y1 + n.y2) / 200); h.rotation.y = -Math.atan2(n.y2 - n.y1, n.x2 - n.x1); m.renderOrder = 5; g.add(h); }
  return g;
}

// ---------- 🤖 זיהוי סימונים מהתוכנית שהועלתה: סוגי קירות + תשתיות ----------
async function aiPlanMarks() {
  const bg = P.plan.bg; if (!bg) return toast('קודם מעלים תוכנית (סרטוט רקע)');
  if (!(S.settings.apiKey || '').trim()) return toast('לזיהוי הסימונים צריך מפתח AI בהגדרות. אפשר לסמן ידנית בכלי "⚡ תשתיות".', 4500);
  if (!P.plan.walls.length) return toast('קודם צריך קירות בתוכנית');
  const src = await getImg(bg.img); if (!src) return toast('תמונת התוכנית לא נמצאה');
  const toImg = (x, y) => [Math.round((x - (bg.x || 0)) / bg.scale / bg.w * 1000), Math.round((y - (bg.y || 0)) / bg.scale / bg.h * 1000)];
  const fromImg = (x, y) => ({ x: Math.round((bg.x || 0) + x / 1000 * bg.w * bg.scale), y: Math.round((bg.y || 0) + y / 1000 * bg.h * bg.scale) });
  const walls = P.plan.walls.map((w, i) => ({ id: i, a: toImg(w.x1, w.y1), b: toImg(w.x2, w.y2), thick: w.thick }));
  const prompt = `This is an Israeli architectural floor plan. Coordinates are normalized 0-1000 (x from left, y from top of the image).
I already detected these walls (id, endpoints a/b): ${JSON.stringify(walls)}
Using ONLY what is actually drawn or written on the plan (hatching, legend, text labels such as ממ"ד, עמוד, קיר נושא/קונסטרוקטיבי, symbols):
1. Classify each wall: "exterior" | "interior" | "bearing" (structural / concrete / column line) | "mamad" (safe room walls) | "unknown" when the plan does not tell.
2. List infrastructure lines that are marked on the plan: electricity ("elec": panel, conduits, lines), water ("water"), sewage/drain/stack ("drain": קולטן, ביוב, ניקוז), gas ("gas"), AC ducts ("ac"). Each as a straight segment in the same coordinates.
Never invent anything that is not marked. Return ONLY JSON: {"walls":[{"id":0,"type":"..."}],"infra":[{"type":"elec","x1":0,"y1":0,"x2":0,"y2":0,"label":"what you saw"}],"notes":"one Hebrew sentence about what was readable"}`;
  toast('🤖 קורא את הסימונים בתוכנית…', 6000);
  try { const h = src.split(','), txt = await geminiText([{ text: prompt }, { inline_data: { mime_type: h[0].match(/data:(.*?);/)?.[1] || 'image/jpeg', data: h[1] } }], true, null, { timeout: 150000 });
    const j = JSON.parse((txt.match(/\{[\s\S]*\}/) || ['{}'])[0]); let nw = 0, ni = 0;
    for (const r of j.walls || []) { const w = P.plan.walls[r.id]; if (w && WALL_TYPES[r.type] && r.type !== w.type && r.type !== 'unknown') { w.type = r.type; nw++; const o = P.plan.original?.walls.find(x => x.id === w.id); if (o) o.type = r.type; } }
    for (const r of j.infra || []) { if (!INFRA[r.type]) continue; const a = fromImg(r.x1, r.y1), b = fromImg(r.x2, r.y2); planInfra(P.plan).push({ id: 'n' + uid(), type: r.type, x1: a.x, y1: a.y, x2: b.x, y2: b.y, ai: true }); ni++; }
    changed(); draw();
    modal('🤖 זיהוי סימונים', `<div class="rule green"><span class="dot green"></span><div>עודכן סוג של ${nw} קירות · סומנו ${ni} קווי תשתית</div></div>
      ${j.notes ? `<div class="muted" style="margin-top:8px">${esc(j.notes)}</div>` : ''}
      <div class="rule orange" style="margin-top:8px"><span class="dot orange"></span><div><b>חובה לעבור ולאמת מול התוכנית.</b> ה-AI יכול לטעות או לפספס. לוחצים על קיר או על קו כדי לתקן, ומה שחסר מסמנים בכלי "⚡ תשתיות".</div></div>`);
  } catch (e) { modal('🤖 זיהוי סימונים', errBox(e, '')); }
}

// ---------- 💡 חלופות תכנון: כותבים מה רוצים — המערכת מציעה, בודקת מול הכללים, ואפשר להחיל ----------
function planFacts() {
  return P.plan.walls.map((w, i) => { const c = wallRemoveCheck(w), o = openingRule(w, 'door'); return { id: i, type: WR(w).name, len: Math.round(len(w)), a: [Math.round(w.x1), Math.round(w.y1)], b: [Math.round(w.x2), Math.round(w.y2)],
    remove: c.level === 'red' ? 'forbidden' : c.level === 'orange' ? 'needs_professional' : 'allowed', open: !o ? 'allowed' : o.level === 'red' ? 'forbidden' : 'needs_professional', infra: c.hits.map(h => h.n.type) }; });
}
function altAIDialog() {
  if (P.showOriginal) return toast('במצב "לפני" אי אפשר לערוך');
  if (!P.plan.walls.length) return toast('קודם צריך תוכנית');
  modal('✍️ חלופות בטקסט חופשי (AI)', `<div class="muted">כותבים מה רוצים להשיג. המערכת מציעה חלופות, בודקת כל אחת מול ספר הכללים והתשתיות — ובוחרים אם להחיל.</div>
    <label>מה רוצים?</label><textarea id="alG" rows="3" placeholder="למשל: לפתוח את המטבח לסלון ולהגדיל את חדר הרחצה"></textarea>
    <button class="btn full" id="alGo" style="margin-top:8px">💡 הצע חלופות</button><div id="alOut"></div>`, (b, close) => {
    $('#alGo', b).onclick = async () => { const goal = $('#alG', b).value.trim(), out = $('#alOut', b); if (!goal) return toast('כותבים מה רוצים להשיג');
      if (!(S.settings.apiKey || '').trim()) { out.innerHTML = '<div class="rule orange" style="margin-top:8px"><span class="dot orange"></span><div>להצעת חלופות אוטומטית צריך מפתח AI בהגדרות. בלי מפתח: לוחצים על קיר ← 🗑️ — והמערכת תציג את החלופות לאותו קיר.</div></div>'; return; }
      out.innerHTML = '<div class="spinner"></div>'; const facts = planFacts();
      try { const txt = await geminiText([{ text: `You are an Israeli interior architect working on an existing apartment plan (units: cm).
Walls (id, type, length, endpoints, whether removal/opening is allowed by the rules book, infrastructure inside): ${JSON.stringify(facts)}
Furniture: ${JSON.stringify((P.plan.furniture || []).map(f => ({ type: FURN[f.type]?.name, x: Math.round(f.x), y: Math.round(f.y) })))}
Designer's goal: "${goal}"
Propose up to 3 different alternatives. Prefer actions that are "allowed"; never remove a wall whose removal is "forbidden" (suggest an opening or another solution instead).
Return ONLY JSON: {"alts":[{"title":"short Hebrew title","desc":"2 Hebrew sentences: what changes and why it is good","remove":[wall ids to remove completely],"open":[{"wall":id,"width":cm}]}]}` }], true, null, { timeout: 90000 });
        const j = JSON.parse((txt.match(/\{[\s\S]*\}/) || ['{}'])[0]), alts = (j.alts || []).slice(0, 3); if (!alts.length) throw new Error('לא התקבלו חלופות');
        const judge = (a) => { const rows = []; let worstL = 'green';
          for (const id of a.remove || []) { const w = P.plan.walls[id]; if (!w) continue; const c = wallRemoveCheck(w); worstL = worst(worstL, c.level); rows.push({ level: c.level, text: `הסרת ${WR(w).name} (${Math.round(len(w))} ס"מ)` + (c.reasons.length ? ' — ' + c.reasons.map(r => r.text).join(' ') : ' — מותר') }); }
          for (const o of a.open || []) { const w = P.plan.walls[o.wall]; if (!w) continue; const r = openingRule(w, 'door'), lv = r ? r.level : 'green'; worstL = worst(worstL, lv); rows.push({ level: lv, text: `פתח ${Math.round(o.width || 100)} ס"מ ב${WR(w).name}` + (r ? ' — ' + r.msg : ' — מותר') }); }
          return { rows, level: worstL }; };
        out.innerHTML = alts.map((a, i) => { const jd = judge(a); return `<div class="card" style="margin-top:10px;border:1px solid var(--line)"><b>${i + 1}. ${esc(a.title || 'חלופה')}</b><div class="muted" style="margin:4px 0">${esc(a.desc || '')}</div>
          ${jd.rows.map(r => `<div class="rule ${r.level}" style="padding:6px 10px"><span class="dot ${r.level}"></span><div style="font-size:13px">${esc(r.text)}</div></div>`).join('') || '<div class="muted">בלי שינוי קירות</div>'}
          <button class="btn ${jd.level === 'red' ? 'sec' : ''} full" data-ap="${i}" style="margin-top:6px">${jd.level === 'red' ? 'להחיל רק את מה שמותר' : jd.level === 'orange' ? 'להחיל (באחריות איש מקצוע)' : 'להחיל את החלופה'}</button></div>`; }).join('') + '<div class="muted" style="margin-top:8px;font-size:12px">אפשר לבטל ב-↶. ואפשר תמיד ליצור חלופה משלך — לשרטט ולשנות ידנית.</div>';
        out.querySelectorAll('[data-ap]').forEach(bt => bt.onclick = () => { const a = alts[+bt.dataset.ap]; let done = 0, skipped = 0;
          const rm = (a.remove || []).map(id => P.plan.walls[id]).filter(Boolean), op = (a.open || []).map(o => ({ w: P.plan.walls[o.wall], width: o.width })).filter(o => o.w);
          for (const o of op) { const r = openingRule(o.w, 'door'); if (r && r.level === 'red') { skipped++; continue; } const hits = infraOnWall(o.w), fr = freeSpans(o.w, hits).sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0]; if (!fr || fr[1] - fr[0] < 70) { skipped++; continue; }
            const width = Math.min(o.width || 100, fr[1] - fr[0] - 20); P.plan.openings.push({ id: 'o' + uid(), wallId: o.w.id, kind: 'door', pos: (fr[0] + fr[1]) / 2, width, height: OPENING_DEF.door.height, sill: 0, style: 'open' }); done++; }
          for (const w of rm) { const c = wallRemoveCheck(w); if (c.level === 'red') { skipped++; continue; } c.hits.forEach(h => h.n.moved = true); doRemoveWall(w); done++; }
          changed(); draw(); renderProps(); close(); toast(`הוחלו ${done} שינויים${skipped ? ` · ${skipped} דולגו כי ספר הכללים אוסר` : ''} · ↶ מבטל`, 5000); });
      } catch (e) { out.innerHTML = errBox(e, 'margin-top:8px'); }
    };
  });
}

// =====================================================================
// 🏷️ חדרים בתוכנית + 💡 חלופות לפי מטרה — בלי AI: הכול מחושב מהקירות, מהתשתיות ומספר הכללים
// =====================================================================
const planRooms = (pl) => (pl.rooms = pl.rooms || []);
const roomCat = (id) => ROOM_CATS.find(c => c.id === id) || ROOM_CATS[ROOM_CATS.length - 1];
let _rg = null;
function roomGrid(pl) { // רשת תאים: איפה יש קיר. נשמרת בזיכרון כל עוד הקירות לא השתנו
  const key = pl.walls.map(w => [w.x1, w.y1, w.x2, w.y2, w.thick].join(',')).join(';'); if (_rg && _rg.key === key) return _rg;
  const xs = pl.walls.flatMap(w => [w.x1, w.x2]), ys = pl.walls.flatMap(w => [w.y1, w.y2]); if (!xs.length) return _rg = { key, W: 0, H: 0 };
  const minx = Math.min(...xs), miny = Math.min(...ys), SZ = Math.max(Math.max(...xs) - minx, Math.max(...ys) - miny, 100), cs = Math.max(5, Math.ceil(SZ / 300)), padc = 4;
  const ox = minx - padc * cs, oy = miny - padc * cs, W = Math.ceil((Math.max(...xs) - minx) / cs) + padc * 2 + 1, H = Math.ceil((Math.max(...ys) - miny) / cs) + padc * 2 + 1, blk = new Uint8Array(W * H);
  for (const w of pl.walls) { const L = len(w) || 1, ux = (w.x2 - w.x1) / L, uy = (w.y2 - w.y1) / L, hw = Math.max((w.thick || 10) / 2, cs * 0.75);
    for (let t = -hw; t <= L + hw; t += cs / 2) for (let n = -hw; n <= hw; n += cs / 2) { const cx = Math.floor((w.x1 + ux * t - uy * n - ox) / cs), cy = Math.floor((w.y1 + uy * t + ux * n - oy) / cs); if (cx >= 0 && cy >= 0 && cx < W && cy < H) blk[cy * W + cx] = 1; } }
  return _rg = { key, cs, ox, oy, W, H, blk, reg: new Map() };
}
function roomRegion(pl, pt) { // כל השטח הפתוח שמחובר לנקודה, עד הקירות
  const G = roomGrid(pl); if (!G.W) return null; const k0 = Math.round(pt.x) + ',' + Math.round(pt.y); if (G.reg.has(k0)) return G.reg.get(k0);
  const { cs, ox, oy, W, H, blk } = G; let sx = Math.floor((pt.x - ox) / cs), sy = Math.floor((pt.y - oy) / cs);
  if (sx < 0 || sy < 0 || sx >= W || sy >= H) return null;
  if (blk[sy * W + sx]) { let f = null; for (let r = 1; r < 6 && !f; r++) for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const x = sx + dx, y = sy + dy; if (x >= 0 && y >= 0 && x < W && y < H && !blk[y * W + x]) { f = [x, y]; break; } } if (!f) return null; [sx, sy] = f; }
  const mask = new Uint8Array(W * H), st = [sy * W + sx]; mask[st[0]] = 1; let n = 0, open = false, x0 = W, x1 = 0, y0 = H, y1 = 0;
  while (st.length) { const i = st.pop(), x = i % W, y = (i - x) / W; n++; if (x === 0 || y === 0 || x === W - 1 || y === H - 1) open = true; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    for (const j of [i - 1, i + 1, i - W, i + W]) { if (j < 0 || j >= W * H || mask[j] || blk[j]) continue; const jx = j % W; if (Math.abs(jx - x) > 1) continue; mask[j] = 1; st.push(j); } }
  let edge = 0; for (let i = 0; i < W * H; i++) if (mask[i] && (blk[i - 1] || blk[i + 1] || blk[i - W] || blk[i + W])) edge++; // תאי השפה נחתכים בערך בחצי על ידי הקיר — מתקנים את השטח
  const R = { mask, n, open, area: (n + edge * 0.5) * cs * cs / 1e4, G, bbox: { x0: ox + x0 * cs, y0: oy + y0 * cs, x1: ox + (x1 + 1) * cs, y1: oy + (y1 + 1) * cs } }; G.reg.set(k0, R); return R;
}
const inRegion = (R, x, y) => { const G = R.G, cx = Math.floor((x - G.ox) / G.cs), cy = Math.floor((y - G.oy) / G.cs); return cx >= 0 && cy >= 0 && cx < G.W && cy < G.H && !!R.mask[cy * G.W + cx]; };
// לכל קיר: באיזה צד שלו נמצא החדר, ובאיזה קטע. side: +1 / -1 (לפי הנורמל), span בס"מ
function regionWalls(pl, R) {
  const out = [], cs = R.G.cs;
  for (const w of pl.walls) { const L = len(w); if (L < cs) continue; const ux = (w.x2 - w.x1) / L, uy = (w.y2 - w.y1) / L, off = (w.thick || 10) / 2 + cs * 1.6;
    for (const sd of [1, -1]) { let a = null, b = null, cnt = 0, tot = 0; for (let t = cs; t <= L - cs / 2; t += cs) { tot++; if (inRegion(R, w.x1 + ux * t - uy * off * sd, w.y1 + uy * t + ux * off * sd)) { cnt++; if (a == null) a = t; b = t; } }
      if (cnt >= 2 && cnt * cs >= Math.min(40, L * 0.5)) out.push({ w, side: sd, a: Math.max(0, a - cs), b: Math.min(L, b + cs), cover: cnt / (tot || 1) }); } }
  return out;
}
const roomReg = (r) => roomRegion(P.plan, r);
const roomTitle = (r) => `${roomCat(r.type).icon} ${r.name || roomCat(r.type).name}`;
function roomsSVG(pl, s) {
  let out = ''; for (const r of planRooms(pl)) { const R = roomRegion(pl, r), fs = Math.max(11 / s, 14);
    out += `<g style="pointer-events:none"><text x="${r.x}" y="${r.y}" font-size="${fs}" font-weight="700" text-anchor="middle" fill="#7a5a44">${esc(r.name || roomCat(r.type).name)}</text>
      <text x="${r.x}" y="${r.y + fs * 1.15}" font-size="${fs * 0.8}" text-anchor="middle" fill="#9a8a7c">${R ? (R.open ? 'לא סגור' : R.area.toFixed(1) + ' מ"ר') : ''}</text></g>`; }
  return out;
}
function hitRoom(pt) { const r = 26 / P.view.s; return planRooms(P.plan).find(x => Math.hypot(pt.x - x.x, pt.y - x.y) < Math.max(r, 20)); }
function roomLabelDialog(pt, r) {
  const R = roomRegion(P.plan, r || pt);
  modal(r ? '🏷️ עריכת חדר' : '🏷️ איזה חדר זה?', `${R && R.open ? '<div class="rule orange"><span class="dot orange"></span><div>השטח הזה לא סגור בקירות מכל הצדדים — אפשר לסמן, אבל חלק מהבדיקות לא יעבדו עד שסוגרים את הקירות (🪄 יישור קסם יכול לעזור).</div></div>' : R ? `<div class="muted">שטח: ${R.area.toFixed(1)} מ"ר</div>` : ''}
    <div class="chips" id="rcT" style="margin-top:8px">${ROOM_CATS.map(c => `<span class="chip ${r?.type === c.id ? 'on' : ''}" data-c="${c.id}">${c.icon} ${c.name}</span>`).join('')}</div>
    <label>שם (לא חובה)</label><input id="rcN" value="${esc(r?.name || '')}" placeholder="למשל: חדר שינה הורים">
    <button class="btn full" id="ok" style="margin-top:10px">שמירה</button>${r ? '<button class="btn danger full" id="del" style="margin-top:8px">מחיקת הסימון</button>' : ''}`, (b, close) => {
    let type = r?.type || '';
    b.querySelectorAll('[data-c]').forEach(c => c.onclick = () => { type = c.dataset.c; b.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === c)); });
    $('#ok', b).onclick = () => { if (!type) return toast('בוחרים סוג חדר'); const name = $('#rcN', b).value.trim();
      if (r) Object.assign(r, { type, name }); else planRooms(P.plan).push({ id: 'r' + uid(), type, name, x: Math.round(pt.x), y: Math.round(pt.y) }); changed(); draw(); close(); };
    if (r) $('#del', b).onclick = () => { P.plan.rooms = P.plan.rooms.filter(x => x !== r); changed(); draw(); close(); };
  });
}
// ➕ חדר לפי מידות: מקלידים אורך / רוחב / גובה — ומקבלים חדר מוכן לעיצוב מאפס
function roomByDimsDialog() {
  if (P.showOriginal) return toast('במצב "לפני" אי אפשר לערוך');
  modal('➕ חדר לפי מידות', `<div class="muted">מקלידים את מידות החדר (מידות פנים, בס"מ) — נוצרים ארבעה קירות וסימון חדר. אחר כך מוסיפים דלת, חלון ורהיטים.</div>
    <div class="chips" id="rdT" style="margin-top:8px">${ROOM_CATS.map((c, i) => `<span class="chip ${i === 0 ? 'on' : ''}" data-c="${c.id}">${c.icon} ${c.name}</span>`).join('')}</div>
    <div class="grid2"><div><label>אורך (ס"מ)</label><input id="rdL" type="number" inputmode="numeric" placeholder="450"></div><div><label>רוחב (ס"מ)</label><input id="rdW" type="number" inputmode="numeric" placeholder="350"></div>
      <div><label>גובה תקרה (ס"מ)</label><input id="rdH" type="number" inputmode="numeric" value="${P.plan.height || 270}"></div>
      <div><label>עובי קירות</label><select id="rdK">${thickStd().map(t => `<option ${t === 10 ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
    <label>שם (לא חובה)</label><input id="rdN" placeholder="למשל: הסלון של משפחת כהן">
    <button class="btn full" id="ok" style="margin-top:12px">יצירת החדר</button>`, (b, close) => {
    let type = ROOM_CATS[0].id; b.querySelectorAll('[data-c]').forEach(c => c.onclick = () => { type = c.dataset.c; b.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === c)); });
    $('#ok', b).onclick = () => { const L = +$('#rdL', b).value, Wd = +$('#rdW', b).value, Hh = +$('#rdH', b).value || 270, T = +$('#rdK', b).value || 10;
      if (!(L >= 80 && Wd >= 80)) return toast('מקלידים אורך ורוחב (לפחות 80 ס"מ)');
      const xs = P.plan.walls.flatMap(w => [w.x1, w.x2]), ys = P.plan.walls.flatMap(w => [w.y1, w.y2]), x0 = xs.length ? Math.max(...xs) + 150 : 0, y0 = ys.length ? Math.min(...ys) : 0;
      const a = x0 - T / 2, c2 = y0 - T / 2, e = x0 + L + T / 2, f = y0 + Wd + T / 2, type0 = $('#wtype')?.value || 'interior'; // הקירות יושבים על ציר — המידה שהוקלדה היא המידה הפנימית
      for (const [x1, y1, x2, y2] of [[a, c2, e, c2], [e, c2, e, f], [e, f, a, f], [a, f, a, c2]]) P.plan.walls.push({ id: 'w' + uid(), x1, y1, x2, y2, thick: T, type: type0 });
      if (!xs.length || !P.plan.height) P.plan.height = Hh; else if (Hh !== P.plan.height) toast(`גובה התקרה של כל התוכנית נשאר ${P.plan.height} ס"מ (אפשר לשנות בפרטי התוכנית)`, 4000);
      planRooms(P.plan).push({ id: 'r' + uid(), type, name: $('#rdN', b).value.trim(), x: Math.round(x0 + L / 2), y: Math.round(y0 + Wd / 2) });
      changed(); P.fitted = null; close(); setTool('select'); rerender();
      modal('✓ החדר נוצר', `<div class="rule green"><span class="dot green"></span><div>${L}×${Wd} ס"מ · ${(L * Wd / 1e4).toFixed(1)} מ"ר · גובה ${P.plan.height} ס"מ</div></div>
        <div class="muted" style="margin-top:8px">עכשיו: 🚪 דלת ו-🪟 חלון (נוגעים על הקיר), ואז רהיטים. לכל רהיט אפשר להקליד מידות מדויקות אחרי שמניחים אותו.</div>
        <div class="grid2" style="margin-top:10px"><button class="btn" id="a1">🛋️ להוסיף ריהוט</button><button class="btn sec" id="a2">🏠 תלת־ממד</button></div>
        <button class="btn sec full" id="a3" style="margin-top:8px">💡 איפה כדאי לשים…? (הצעות לפי הכללים)</button>`, (b2, c3) => { $('#a1', b2).onclick = () => { c3(); furnPicker(); }; $('#a2', b2).onclick = () => { c3(); open3D(P.plan); }; $('#a3', b2).onclick = () => { c3(); altDialog(); }; });
    };
  });
}
function roomBar(bar) {
  if (P.tool !== 'room' || P.showOriginal) return false;
  bar.style.display = 'flex'; bar.innerHTML = `<div class="muted" style="width:100%;text-align:center;font-size:12px">נוגעים בתוך חדר כדי לסמן איזה חדר זה · נגיעה על שם קיים — עריכה</div>
    <button class="btn sec sm" id="rmNew">➕ חדר לפי מידות</button><button class="btn sm" id="rmOk">✓ סיום</button>`;
  $('#rmNew', bar).onclick = roomByDimsDialog; $('#rmOk', bar).onclick = () => { setTool('select'); renderProps(); };
  return true;
}
function roomTap(pt) { if (P.showOriginal) return false; const r = hitRoom(pt);
  if (P.tool === 'room') { roomLabelDialog(pt, r); return true; }
  if (P.tool === 'select' && r && !hitFurn(pt) && !hitWall(pt)) { roomLabelDialog(pt, r); return true; } return false; }

// ---------- מנוע הצבה: איפה רהיט נכנס בחדר לפי המרווחים בספר הכללים ----------
const WALL_FURN = new Set(['bed2', 'bed1', 'wardrobe', 'sofa3', 'tvunit', 'counter', 'fridge', 'sinkR', 'sinkRect', 'shower', 'bath', 'toilet']);
const fAABB = (f) => { const sw = Math.round((f.rot || 0) / 90) % 2 !== 0, w = sw ? f.d : f.w, d = sw ? f.w : f.d; return [f.x - w / 2, f.y - d / 2, f.x + w / 2, f.y + d / 2]; };
function findSpots(R, type, o = {}) {
  const pl = P.plan, d = FURN[type], rule = FURN_RULES[type] || {}, k = o.relax || 1, need = { all: (rule.all || 0) * k, front: (rule.front || (WALL_FURN.has(type) ? 55 : 0)) * k, side: (rule.side || 0) * k };
  const others = (pl.furniture || []).filter(g => g.type !== 'catItem').map(fAABB), doors = pl.openings.filter(op => op.kind === 'door').map(op => { const w = pl.walls.find(x => x.id === op.wallId); if (!w) return null; const L = len(w) || 1; return { x: w.x1 + (w.x2 - w.x1) * op.pos / L, y: w.y1 + (w.y2 - w.y1) * op.pos / L, r: op.width / 2 + 75 }; }).filter(Boolean);
  const step = Math.max(10, R.G.cs), res = [], bb = R.bbox;
  for (const rot of [0, 90, 180, 270]) { const sw = rot % 180 !== 0, fw = sw ? d.d : d.w, fd = sw ? d.w : d.d;
    for (let x = bb.x0 + fw / 2; x <= bb.x1 - fw / 2; x += step) for (let y = bb.y0 + fd / 2; y <= bb.y1 - fd / 2; y += step) {
      let ok = true; for (const [px, py] of [[0, 0], [-.48, -.48], [.48, -.48], [.48, .48], [-.48, .48], [0, -.48], [0, .48], [-.48, 0], [.48, 0]]) if (!inRegion(R, x + px * fw, y + py * fd)) { ok = false; break; } if (!ok) continue;
      const A = [x - fw / 2, y - fd / 2, x + fw / 2, y + fd / 2]; if (others.some(B => A[0] < B[2] + 5 && A[2] > B[0] - 5 && A[1] < B[3] + 5 && A[3] > B[1] - 5)) continue;
      if (doors.some(dr => Math.hypot(dr.x - x, dr.y - y) < dr.r + Math.min(fw, fd) / 2)) continue;
      const f = { type, x, y, w: d.w, d: d.d, rot }, cl = clearances(f, pl);
      if (WALL_FURN.has(type)) { if (cl.back > 8) continue; if (cl.front < need.front) continue;
        if (need.side) { if (rule.anySide ? Math.max(cl.left, cl.right) < need.side : (cl.left < need.side || cl.right < need.side)) continue; } }
      else if (need.all && Math.min(cl.back, cl.front, cl.left, cl.right) < need.all) continue;
      else if (!need.all && Math.min(cl.back, cl.front, cl.left, cl.right) < 30) continue;
      const lr = Math.abs(Math.min(cl.left, 400) - Math.min(cl.right, 400)), score = (o.score ? o.score(f) : 0) - (o.near ? Math.hypot(x - o.near.x, y - o.near.y) * 0.25 : 0) + (WALL_FURN.has(type) ? Math.min(cl.front, 300) * 0.5 - lr * 0.6 : -lr - Math.abs(Math.min(cl.front, 400) - Math.min(cl.back, 400)));
      res.push({ f, cl, score }); } }
  res.sort((a, b) => b.score - a.score); const pick = [];
  for (const r of res) { if (pick.every(p => Math.hypot(p.f.x - r.f.x, p.f.y - r.f.y) > 90 || p.f.rot !== r.f.rot && Math.hypot(p.f.x - r.f.x, p.f.y - r.f.y) > 40)) pick.push(r); if (pick.length >= 3) break; }
  return pick;
}
const SMALLER = { dining6: ['dining4sq', 'dining4r'], bed2: ['bed1'], sofa3: ['armchairR', 'armchair'], bath: ['shower'], island: ['counter'], sinkRect: ['sinkR'] };
const nearInfra = (x, y, types) => { let best = Infinity; for (const n of planInfra(P.plan)) { if (!types.includes(n.type)) continue; const ex = n.x2 - n.x1, ey = n.y2 - n.y1, L2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - n.x1) * ex + (y - n.y1) * ey) / L2)); best = Math.min(best, Math.hypot(x - (n.x1 + t * ex), y - (n.y1 + t * ey))); } return best; };
const PLUMB_OF = { toilet: ['drain', 'toilet'], shower: ['drain', 'shower'], bath: ['drain', 'bath'], sinkR: ['water', 'sink'], sinkRect: ['water', 'sink'] };

// ---------- 💡 חלופות לפי מטרה ----------
function altDialog() {
  if (P.showOriginal) return toast('במצב "לפני" אי אפשר לערוך');
  if (!P.plan.walls.length) return toast('קודם צריך תוכנית — משרטטים, מעלים, או "➕ חדר לפי מידות" בכלי 🏷️ חדרים');
  const rooms = planRooms(P.plan);
  modal('💡 חלופות — מה רוצים לעשות?', `<div id="gl"></div>`, (b, close) => {
    const box = $('#gl', b), back = () => `<button class="btn sec sm" id="glB" style="margin-bottom:8px">‹ חזרה</button>`, bindBack = () => { const x = $('#glB', box); if (x) x.onclick = home; };
    const rsel = (id, skip) => `<select id="${id}">${rooms.filter(r => r !== skip).map(r => `<option value="${r.id}">${esc(roomTitle(r))}</option>`).join('')}</select>`;
    const rule = (lv, t) => `<div class="rule ${lv}" style="margin-top:6px"><span class="dot ${lv}"></span><div>${t}</div></div>`;
    const apply = (fn) => { fn(); changed(); draw(); renderProps(); };
    const placeBtn = (sp, i) => `<button class="btn ${i ? 'sec' : ''} full" data-sp="${i}" style="margin-top:6px">📍 להניח — אפשרות ${i + 1} (מלפנים ${sp.cl.front === Infinity ? '—' : Math.round(sp.cl.front)} ס"מ${WALL_FURN.has(sp.f.type) ? '' : `, מהצדדים ${Math.round(Math.min(sp.cl.left, sp.cl.right))}`})</button>`;
    const bindPlace = (spots, after) => box.querySelectorAll('[data-sp]').forEach(bt => bt.onclick = () => { const sp = spots[+bt.dataset.sp], f = { id: 'f' + uid(), ...sp.f }; apply(() => { P.plan.furniture = P.plan.furniture || []; P.plan.furniture.push(f); P.sel = { kind: 'furn', id: f.id }; }); close(); toast(`${FURN[f.type].name} הונח · אפשר לגרור, לסובב או לבטל ב-↶`, 4000); after && after(f); });
    function home() {
      box.innerHTML = `<div class="muted" style="margin-bottom:8px">בוחרים מטרה — המערכת בודקת מול הקירות, התשתיות וספר הכללים ומציעה מה אפשר. מיידי, בלי AI.</div>
        ${rooms.length ? '' : rule('orange', 'כדי שהמערכת תדע מה זה "המטבח" ומה זה "הסלון" — קודם מסמנים את החדרים (פעם אחת). <button class="btn sm" id="glRooms" style="margin-top:6px">🏷️ לסמן חדרים</button>')}
        ${[['open', '🔓 לפתוח בין שני חדרים', 'למשל מטבח לסלון — הסרת קיר, הסרה חלקית או פתח'], ['grow', '📐 להגדיל חדר', 'איזה קיר מותר להזיז, ולאן'], ['furn', '🛋️ להכניס רהיט', 'אי למטבח, מיטה זוגית, פינת אוכל… האם יש מקום ואיפה'], ['bath', '🚿 שינוי בחדר רחצה / שירותים', 'אסלה, כיור, מקלחון — מול קווי המים והביוב'], ['ai', '✍️ לכתוב במילים שלי (AI)', 'טקסט חופשי — דורש מפתח AI']].map(([k, t, d]) =>
          `<button class="card" data-g="${k}" style="display:block;width:100%;text-align:right;margin:0 0 8px;border:1px solid var(--line)" ${!rooms.length && k !== 'ai' ? 'disabled' : ''}><b>${t}</b><div class="muted" style="font-size:13px">${d}</div></button>`).join('')}`;
      const gr = $('#glRooms', box); if (gr) gr.onclick = () => { close(); setTool('room'); renderProps(); toast('נוגעים בתוך כל חדר ובוחרים מה הוא', 4000); };
      box.querySelectorAll('[data-g]').forEach(bt => bt.onclick = () => ({ open: gOpen, grow: gGrow, furn: gFurn, bath: gBath, ai: () => { close(); altAIDialog(); } })[bt.dataset.g]());
    }
    function gOpen() {
      if (rooms.length < 2) { box.innerHTML = back() + rule('orange', 'צריך לפחות שני חדרים מסומנים.'); return bindBack(); }
      box.innerHTML = back() + `<label>חדר ראשון</label>${rsel('gA')}<label>חדר שני</label>${rsel('gB')}<button class="btn full" id="go" style="margin-top:10px">בדיקה</button><div id="gr"></div>`; bindBack(); $('#gB', box).selectedIndex = 1;
      $('#go', box).onclick = () => { const A = rooms.find(r => r.id === $('#gA', box).value), B = rooms.find(r => r.id === $('#gB', box).value), out = $('#gr', box); if (A === B) return toast('בוחרים שני חדרים שונים');
        const RA = roomReg(A), RB = roomReg(B); if (!RA || !RB) { out.innerHTML = rule('orange', 'לא הצלחתי לזהות את שטח אחד החדרים.'); return; }
        if (inRegion(RA, B.x, B.y)) { out.innerHTML = rule('green', `${esc(roomTitle(A))} ו${esc(roomTitle(B))} כבר פתוחים זה לזה — אין ביניהם קיר.`); return; }
        const wa = regionWalls(P.plan, RA), wb = regionWalls(P.plan, RB), shared = [];
        for (const x of wa) for (const y of wb) if (x.w === y.w && x.side !== y.side) { const a = Math.max(x.a, y.a), e = Math.min(x.b, y.b); if (e - a >= 40) shared.push({ w: x.w, a, b: e }); }
        if (!shared.length) { out.innerHTML = rule('orange', 'אין קיר משותף בין שני החדרים האלה — הם לא צמודים, ולכן אי אפשר לפתוח ביניהם ישירות.'); return; }
        out.innerHTML = shared.map((s, i) => { const L = len(s.w), whole = (s.b - s.a) > L * 0.85, c = wallRemoveCheck(s.w), hits = c.hits.filter(h => h.span[1] > s.a && h.span[0] < s.b);
          let lv = c.wallLevel; for (const h of hits) lv = worst(lv, infraRule(h.n.type, 'remove'));
          return `<div class="card" style="margin-top:10px;border:1px solid var(--line)"><b>${esc(WR(s.w).name)} · קטע משותף ${Math.round(s.b - s.a)} ס"מ${whole ? '' : ` (מתוך קיר של ${Math.round(L)})`}</b>
            ${rule(lv, lv === 'green' ? 'מותר להסיר — אין מניעה בספר הכללים ואין תשתית מסומנת בקטע הזה.' : (c.reasons.filter(r => r.wall).map(r => esc(r.text)).concat(hits.map(h => `${(INFRA[h.n.type] || INFRA.elec).icon} ${(INFRA[h.n.type] || INFRA.elec).name} עובר בקטע הזה`)).join('<br>')))}
            <button class="btn full" data-sh="${i}" style="margin-top:8px">${lv === 'green' ? '🗑️ להסיר את הקטע המשותף' : '💡 לראות חלופות לקטע הזה'}</button></div>`; }).join('');
        out.querySelectorAll('[data-sh]').forEach(bt => bt.onclick = () => { const s = shared[+bt.dataset.sh], L = len(s.w); close();
          let target = s.w; if ((s.b - s.a) <= L * 0.85) { const parts = splitWall(s.w, [s.a, s.b]); target = parts.find(p => Math.abs(p.a - s.a) < 1)?.w || s.w; } // הקיר ממשיך מעבר לחדרים — מטפלים רק בקטע המשותף
          removeWallFlow(target, () => { changed(); draw(); renderProps(); toast('בוצע · ↶ מבטל', 3000); }); }); };
    }
    function gGrow() {
      box.innerHTML = back() + `<label>איזה חדר להגדיל?</label>${rsel('gA')}<button class="btn full" id="go" style="margin-top:10px">בדיקה</button><div id="gr"></div>`; bindBack();
      $('#go', box).onclick = () => { const A = rooms.find(r => r.id === $('#gA', box).value), RA = roomReg(A), out = $('#gr', box); if (!RA || RA.open) { out.innerHTML = rule('orange', 'החדר הזה לא סגור בקירות — אי אפשר לחשב.'); return; }
        const ws = regionWalls(P.plan, RA).filter(x => x.cover > 0.3), rows = ws.map(x => { const w = x.w, L = len(w), nx = -(w.y2 - w.y1) / L * -x.side, ny = (w.x2 - w.x1) / L * -x.side; // הנורמל שפונה החוצה מהחדר
          const mx = (w.x1 + w.x2) / 2 + nx * ((w.thick || 10) / 2 + RA.G.cs * 2), my = (w.y1 + w.y2) / 2 + ny * ((w.thick || 10) / 2 + RA.G.cs * 2), Rn = roomRegion(P.plan, { x: mx, y: my });
          const nb = Rn && !Rn.open ? rooms.find(r => r !== A && inRegion(Rn, r.x, r.y)) : null, outside = !Rn || Rn.open;
          const cr = changeRule(w), hits = infraOnWall(w); let lv = cr ? cr.level : 'green'; const why = []; if (cr) why.push(esc(cr.msg));
          for (const h of hits) { lv = worst(lv, infraRule(h.n.type, 'remove')); why.push(`${(INFRA[h.n.type] || INFRA.elec).icon} ${(INFRA[h.n.type] || INFRA.elec).name} עובר בקיר — הזזה מחייבת העתקה`); }
          if (outside) { lv = 'red'; why.unshift('הקיר פונה אל מחוץ לדירה — אי אפשר להגדיל לכיוון הזה.'); }
          return { ...x, nx, ny, nb, lv, why, L, shared: x.cover < 0.85 || (x.b - x.a) < L * 0.85 }; }).sort((p, q) => LV[p.lv] - LV[q.lv]);
        out.innerHTML = `<div class="muted" style="margin-top:8px">${esc(roomTitle(A))} · ${RA.area.toFixed(1)} מ"ר · ${rows.length} קירות</div>` + rows.map((r, i) => `<div class="card" style="margin-top:8px;border:1px solid var(--line)"><b>${esc(WR(r.w).name)} · ${Math.round(r.L)} ס"מ${r.nb ? ' · מעבר לו: ' + esc(roomTitle(r.nb)) : ''}</b>
          ${rule(r.lv, r.lv === 'green' ? 'מותר להזיז.' : r.why.join('<br>'))}
          ${r.lv === 'red' ? '' : `${r.shared ? '<div class="muted" style="font-size:12px;margin-top:4px">שימו לב: הקיר ארוך מהחדר — כולו יזוז, גם בחדרים הסמוכים.</div>' : ''}<div class="row" style="gap:6px;margin-top:8px;align-items:center"><span>להזיז החוצה ב־</span><input type="number" inputmode="numeric" data-mv="${i}" value="50" style="width:76px;text-align:center"><span>ס"מ</span><button class="btn sm" data-go="${i}" style="margin-inline-start:auto">להזיז</button></div>`}</div>`).join('');
        out.querySelectorAll('[data-go]').forEach(bt => bt.onclick = () => { const r = rows[+bt.dataset.go], dcm = Math.max(5, +out.querySelector(`[data-mv="${bt.dataset.go}"]`).value || 0);
          if (r.lv === 'orange' && !confirm('⚠️ ' + r.why.join('\n').replace(/<[^>]+>/g, '') + '\n\nלהזיז בכל זאת (באחריות איש מקצוע)?')) return;
          const a0 = RA.area; apply(() => { const w = r.w, dx = Math.round(r.nx * dcm), dy = Math.round(r.ny * dcm), links = [...linkedEnds(w, 1), ...linkedEnds(w, 2)], Lw = len(w) || 1, tee = [];
            // קירות שנשענים על הקיר הזה (חיבור T) — מתארכים או מתקצרים יחד איתו, כדי שהחדרים יישארו סגורים
            for (const o of P.plan.walls) if (o !== w) for (const e of [1, 2]) { if (links.some(([lo, le]) => lo === o && le === e)) continue; const x = o['x' + e], y = o['y' + e], t = Math.max(0, Math.min(1, ((x - w.x1) * (w.x2 - w.x1) + (y - w.y1) * (w.y2 - w.y1)) / (Lw * Lw))); if (Math.hypot(x - (w.x1 + t * (w.x2 - w.x1)), y - (w.y1 + t * (w.y2 - w.y1))) <= (w.thick || 10) / 2 + 6) tee.push([o, e]); }
            moveWallBy(w, dx, dy, [...links, ...tee]); clampOpenings(w); });
          const R2 = roomReg(A); close(); toast(`הקיר הוזז ${dcm} ס"מ · ${roomTitle(A)}: ${a0.toFixed(1)} ← ${R2 ? R2.area.toFixed(1) : '?'} מ"ר${r.nb ? ' · ' + roomTitle(r.nb) + ' קטן בהתאם' : ''} · ↶ מבטל`, 6000); }); };
    }
    function spotsReport(A, type, out, extra) {
      const RA = roomReg(A); if (!RA || RA.open) { out.innerHTML = rule('orange', 'החדר הזה לא סגור בקירות — אי אפשר לחשב.'); return; }
      const d = FURN[type], ru = FURN_RULES[type], sc = extra?.score; let spots = findSpots(RA, type, { score: sc, near: A }), html = '';
      if (spots.length) html = rule('green', `<b>${d.name} (${d.w}×${d.d}) נכנס ב${esc(roomTitle(A))}</b>${ru ? '<br>' + esc(ru.msg) : ''}`) + spots.map((sp, i) => (extra?.note ? extra.note(sp) : '') + placeBtn(sp, i)).join('');
      else { const tight = findSpots(RA, type, { relax: 0.8, score: sc, near: A });
        if (tight.length) { spots = tight; html = rule('orange', `<b>${d.name} נכנס רק בדוחק</b> — עם מרווחים קטנים ב־20% ממה שספר הכללים דורש.${ru ? '<br>' + esc(ru.msg) : ''}`) + spots.map((sp, i) => placeBtn(sp, i)).join(''); }
        else { html = rule('red', `<b>אין מקום ל${d.name} (${d.w}×${d.d}) ב${esc(roomTitle(A))}</b> לפי המרווחים בספר הכללים.${ru ? '<br>' + esc(ru.msg) : ''}`);
          const alt = (SMALLER[type] || []).map(t => ({ t, s: findSpots(RA, t, {}) })).filter(x => x.s.length);
          html += alt.length ? rule('green', 'מה כן נכנס: ' + alt.map(x => `<button class="btn sec sm" data-alt2="${x.t}" style="margin:3px">${FURN[x.t].name}</button>`).join('')) : rule('orange', 'אפשרויות: להזיז רהיט קיים, או להגדיל את החדר (חזרה ← "📐 להגדיל חדר").'); } }
      out.innerHTML = html; bindPlace(spots);
      out.querySelectorAll('[data-alt2]').forEach(bt => bt.onclick = () => spotsReport(A, bt.dataset.alt2, out, extra));
    }
    function gFurn() {
      const types = ['island', 'dining6', 'dining4sq', 'dining4r', 'bed2', 'bed1', 'wardrobe', 'sofa3', 'tvunit', 'counter', 'fridge'].filter(t => FURN[t]);
      box.innerHTML = back() + `<label>באיזה חדר?</label>${rsel('gA')}<label>מה להכניס?</label><select id="gT">${types.map(t => `<option value="${t}">${FURN[t].name} (${FURN[t].w}×${FURN[t].d})</option>`).join('')}</select><button class="btn full" id="go" style="margin-top:10px">בדיקה</button><div id="gr"></div>`; bindBack();
      $('#go', box).onclick = () => spotsReport(rooms.find(r => r.id === $('#gA', box).value), $('#gT', box).value, $('#gr', box));
    }
    function gBath() {
      const pm = PR().plumb || {}, wet = rooms.filter(r => ['bathroom', 'toilet'].includes(r.type)), list = wet.length ? wet : rooms;
      box.innerHTML = back() + `<label>באיזה חדר?</label><select id="gA">${list.map(r => `<option value="${r.id}">${esc(roomTitle(r))}</option>`).join('')}</select>
        <label>מה רוצים?</label><select id="gT"><option value="toilet">להוסיף / להזיז אסלה</option><option value="sinkRect">להוסיף / להזיז כיור</option><option value="shower">מקלחון</option><option value="bath">אמבטיה</option><option value="swap">מקלחון במקום האמבטיה הקיימת</option></select>
        <button class="btn full" id="go" style="margin-top:10px">בדיקה</button><div id="gr"></div>`; bindBack();
      $('#go', box).onclick = () => { const A = rooms.find(r => r.id === $('#gA', box).value), out = $('#gr', box), RA = roomReg(A); let type = $('#gT', box).value;
        if (!RA) { out.innerHTML = rule('orange', 'לא הצלחתי לזהות את שטח החדר.'); return; }
        if (type === 'swap') { const bt = (P.plan.furniture || []).find(f => f.type === 'bath' && inRegion(RA, f.x, f.y)); if (!bt) { out.innerHTML = rule('orange', 'לא מצאתי אמבטיה בחדר הזה. אפשר לבחור "מקלחון" כדי לבדוק איפה הוא נכנס.'); return; }
          const sh = FURN.shower, a = (bt.rot || 0) * Math.PI / 180, off = bt.w / 2 - sh.w / 2, nf = { id: 'f' + uid(), type: 'shower', w: sh.w, d: sh.d, rot: bt.rot || 0, x: Math.round(bt.x - Math.cos(a) * off), y: Math.round(bt.y - Math.sin(a) * off) };
          out.innerHTML = rule('green', `<b>אפשר.</b> המקלחון (${sh.w}×${sh.d}) יושב על מקום האמבטיה ומשתמש באותו ניקוז — בלי להזיז צנרת. מתפנים ${bt.w - sh.w} ס"מ לאורך הקיר.`) + `<button class="btn full" id="sw" style="margin-top:8px">להחליף אמבטיה במקלחון</button>`;
          $('#sw', out).onclick = () => { apply(() => { P.plan.furniture = P.plan.furniture.filter(f => f !== bt); P.plan.furniture.push(nf); P.sel = { kind: 'furn', id: nf.id }; }); close(); toast('האמבטיה הוחלפה במקלחון · ↶ מבטל', 3500); }; return; }
        const [inf, key] = PLUMB_OF[type], max = pm[key] || 150, has = planInfra(P.plan).some(n => n.type === inf), nm = (INFRA[inf] || {}).name;
        spotsReport(A, type, out, { score: (f) => has ? -nearInfra(f.x, f.y, [inf]) * 1.5 : 0,
          note: (sp) => { if (!has) return ''; const dd = Math.round(nearInfra(sp.f.x, sp.f.y, [inf])); return rule(dd <= max ? 'green' : 'orange', dd <= max ? `במרחק ${dd} ס"מ מ${nm} — בטווח (עד ${max} ס"מ).` : `במרחק ${dd} ס"מ מ${nm} — מעבר ל־${max} ס"מ שבספר הכללים. דורש אינסטלטור (שיפועים / הגבהת רצפה).`); } });
        if (!has) out.insertAdjacentHTML('afterbegin', rule('orange', `בתוכנית לא סומן ${nm}. הבדיקה כרגע רק לפי מקום ומרווחים — כדי לבדוק גם מרחק מהצנרת, מסמנים אותה בכלי "⚡ תשתיות".`)); };
    }
    home();
  });
}
// חיתוך קיר לקטעים בנקודות cuts (ס"מ לאורכו). מחזיר [{w,a,b}]; פתחים ו"מצב קיים" נשמרים
function splitWall(w, cuts) {
  const L = len(w), ux = (w.x2 - w.x1) / L, uy = (w.y2 - w.y1) / L, pts = [0, ...cuts.filter(c => c > 5 && c < L - 5).sort((a, b) => a - b), L], ops = P.plan.openings.filter(o => o.wallId === w.id), out = [], ex = isExisting(w);
  if (pts.length < 3) return [{ w, a: 0, b: L }];
  P.plan.walls = P.plan.walls.filter(x => x !== w); P.plan.openings = P.plan.openings.filter(o => o.wallId !== w.id);
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], nw = { ...w, id: 'w' + uid(), x1: Math.round(w.x1 + ux * a), y1: Math.round(w.y1 + uy * a), x2: Math.round(w.x1 + ux * b), y2: Math.round(w.y1 + uy * b) };
    P.plan.walls.push(nw); if (ex) P.plan.original.walls.push({ ...nw }); out.push({ w: nw, a, b });
    for (const o of ops) if (o.pos >= a && o.pos < b) P.plan.openings.push({ ...o, wallId: nw.id, pos: o.pos - a }); }
  return out;
}

window.__plan.rooms = { roomRegion, regionWalls, findSpots, altDialog, roomTap, roomByDimsDialog };
window.__plan.infra = { removeWallFlow, wallRemoveCheck, infraTap };
window.Plan = { open, printSVG, buildDXF, WALL_TYPES };
})();
