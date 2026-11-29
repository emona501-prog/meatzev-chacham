// =====================================================================
// 💰 הצעת מחיר ורשימת קניות — סיכום אוטומטי של מוצרי הקטלוג בכל חדר ובכל הפרויקט
// =====================================================================
const QG = '_g'; // "כללי" — מוצרים מאוסף הפרויקט שלא שובצו בחדר
function Q(p) {
  const q = p.quote = p.quote || {};
  q.ov = q.ov || {}; q.add = q.add || []; q.custom = q.custom || []; q.price = q.price || {};
  q.disc = q.disc || { t: 'pct', v: 0 }; q.fee = q.fee || { t: 'sum', v: 0 };
  if (q.notes == null) q.notes = 'המחירים כוללים מע"מ. ההצעה בתוקף ל-14 יום. המחירים לפי מחירוני הספקים ועשויים להשתנות.';
  if (!q.num) q.num = new Date().getFullYear() + '-' + String(Date.now()).slice(-5);
  return q;
}
const parsePrice = (s) => { const m = String(s ?? '').replace(/[,\s]/g, '').match(/\d+(?:\.\d+)?/); return m ? +m[0] : 0; };
const nis = (n) => '₪' + (Math.round(n * 100) / 100).toLocaleString('he-IL', { maximumFractionDigits: 2 });
const BIZ = () => (S.settings.biz = S.settings.biz || { name: '', tag: 'עיצוב פנים והום סטיילינג', phone: '', email: '', logo: '' });

// כל השורות של ההצעה. bySupplier=true → רשימת קניות מקובצת לפי ספק
function quoteData(p, bySupplier) {
  const q = Q(p), cat = (id) => S.catalog.find(x => x.id === id && !x.deleted);
  const secs = [], seen = new Set();
  const mkRow = (s, it) => { const k = s + '|' + it.id, o = q.ov[k] || {}; const price = q.price[it.id] != null ? +q.price[it.id] : parsePrice(it.price), qty = o.qty != null ? +o.qty : 1;
    return { key: k, sec: s, it, name: it.name, supplier: it.supplier || '', model: it.model || '', link: it.link || '', qty, price, total: qty * price, hide: !!o.hide }; };
  const secRows = (s, ids) => { const out = [], had = new Set(); for (const id of ids) { if (had.has(id)) continue; had.add(id); const it = cat(id); if (it) out.push(mkRow(s, it)); }
    for (const c of q.custom.filter(c => c.sec === s)) out.push({ key: 'c|' + c.id, sec: s, custom: c, name: c.name, supplier: c.supplier || '', model: c.model || '', link: '', qty: +c.qty || 1, price: +c.price || 0, total: (+c.qty || 1) * (+c.price || 0), hide: false });
    return out; };
  for (const r of p.rooms) {
    const ids = [...r.designs.flatMap(d => d.items || []), ...q.add.filter(a => a.sec === r.id).map(a => a.id)]; ids.forEach(i => seen.add(i));
    secs.push({ key: r.id, title: r.name, icon: catOf(r.cat).icon, rows: secRows(r.id, ids) });
  }
  const gIds = [...(p.picks || []).filter(i => !seen.has(i)), ...q.add.filter(a => a.sec === QG).map(a => a.id)];
  secs.push({ key: QG, title: p.rooms.length ? 'כללי — אוסף הפרויקט' : 'מוצרי הפרויקט', icon: '🧺', rows: secRows(QG, gIds) });
  for (const s of secs) { s.hidden = s.rows.filter(r => r.hide); s.rows = s.rows.filter(r => !r.hide); s.sum = s.rows.reduce((a, r) => a + r.total, 0); }
  let sections = secs;
  if (bySupplier) { // אותו מוצר מכמה חדרים מתאחד לשורה אחת עם כמות מצטברת
    const m = new Map();
    for (const s of secs) for (const r of s.rows) { const sup = r.supplier || 'ללא ספק'; if (!m.has(sup)) m.set(sup, new Map()); const g = m.get(sup), id = r.it ? r.it.id : r.key;
      if (g.has(id)) { const e = g.get(id); e.qty += r.qty; e.total += r.total; e.rooms.push(s.title); } else g.set(id, { ...r, rooms: [s.title] }); }
    sections = [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'he')).map(([sup, g]) => { const rows = [...g.values()]; return { key: sup, title: sup, icon: '🏷️', rows, hidden: [], sum: rows.reduce((a, r) => a + r.total, 0) }; });
  }
  const sub = secs.reduce((a, s) => a + s.sum, 0);
  const disc = Math.min(sub, q.disc.t === 'pct' ? sub * (+q.disc.v || 0) / 100 : (+q.disc.v || 0));
  const after = sub - disc, fee = q.fee.t === 'pct' ? after * (+q.fee.v || 0) / 100 : (+q.fee.v || 0);
  const missing = secs.reduce((a, s) => a + s.rows.filter(r => !r.price).length, 0), count = secs.reduce((a, s) => a + s.rows.length, 0);
  return { sections, sub, disc, after, fee, total: after + fee, missing, count, q };
}

function renderQuote(app) {
  const p = proj(), q = Q(p), D = quoteData(p), ro = false;
  setHeader('הצעת מחיר', true);
  const rowH = (r) => `<div class="qrow" data-k="${esc(r.key)}">
      ${r.it ? `<img data-qth="${r.it.id}">` : '<div class="qph">✎</div>'}
      <div class="grow" style="min-width:0"><b style="font-size:14px">${esc(r.name)}</b>
        <div class="muted" style="font-size:12px">${[r.supplier && 'ספק: ' + esc(r.supplier), r.model && 'דגם: ' + esc(r.model)].filter(Boolean).join(' · ') || '<span style="color:#c98a2b">חסר ספק / דגם</span>'}</div>
        <div class="row" style="gap:6px;margin-top:6px;align-items:center;flex-wrap:wrap">
          <div class="qqty"><button data-q="-1">−</button><input type="number" inputmode="decimal" data-qty value="${r.qty}"><button data-q="1">+</button></div>
          <span class="muted">×</span><input type="number" inputmode="decimal" data-price value="${r.price || ''}" placeholder="מחיר" style="width:88px;text-align:center;padding:7px 4px;${r.price ? '' : 'border-color:#d68910;background:#fff8ec'}">
          <b style="margin-inline-start:auto">${r.price ? nis(r.total) : '—'}</b></div></div>
      <button class="qx" data-x title="הסרה מההצעה">✕</button></div>`;
  app.innerHTML = `
    <div class="card"><div class="row"><div class="grow"><b>💰 הצעת מחיר — ${esc(p.name)}</b>
      <div class="muted">${[p.client, p.address].filter(Boolean).map(esc).join(' · ') || 'אפשר להוסיף שם לקוח בעריכת הפרויקט'} · מס׳ ${esc(q.num)}</div></div>
      <button class="btn sec sm" id="qBiz">🏷️ מיתוג</button></div>
      <div class="muted" style="margin-top:6px;font-size:12px">הרשימה נבנית לבד: כל מוצר מהקטלוג ששולב בהדמיה של חדר, ועוד מוצרי אוסף הפרויקט. כמות ומחיר אפשר לשנות כאן — זה לא משנה את הקטלוג.</div>
      ${D.missing ? `<div class="rule orange" style="margin-top:8px"><span class="dot orange"></span><div>ל-${D.missing} פריטים חסר מחיר — הם מסומנים בכתום ולא נכנסים לסכום.</div></div>` : ''}</div>
    ${D.sections.map(s => `<div class="card" data-sec="${esc(s.key)}"><div class="row"><h3 class="grow" style="margin:0">${s.icon} ${esc(s.title)}</h3><b>${nis(s.sum)}</b></div>
      ${s.rows.map(rowH).join('') || '<div class="muted" style="margin:8px 0">אין פריטים. מוסיפים מהקטלוג, או משלבים מוצרים בהדמיה של החדר.</div>'}
      <div class="row" style="gap:6px;margin-top:8px"><button class="btn sec sm" data-addc>+ מהקטלוג</button><button class="btn sec sm" data-addf>+ שורה חופשית</button>
        ${s.hidden.length ? `<button class="btn sec sm" data-unhide>↩ החזרת ${s.hidden.length} שהוסרו</button>` : ''}</div></div>`).join('')}
    <div class="card"><h3 style="margin-top:0">סיכום</h3>
      <div class="qsum"><span>סה"כ מוצרים (${D.count} שורות)</span><b>${nis(D.sub)}</b></div>
      <div class="qsum"><span>הנחה</span><span class="row" style="gap:4px"><input id="qDv" type="number" inputmode="decimal" value="${q.disc.v || ''}" placeholder="0" style="width:72px;text-align:center;padding:7px 4px"><select id="qDt" style="width:62px;padding:7px 2px"><option value="pct" ${q.disc.t === 'pct' ? 'selected' : ''}>%</option><option value="sum" ${q.disc.t === 'sum' ? 'selected' : ''}>₪</option></select></span><b style="color:#2e8b57">${D.disc ? '−' + nis(D.disc) : '—'}</b></div>
      <div class="qsum"><span>שכר טרחת מעצבת</span><span class="row" style="gap:4px"><input id="qFv" type="number" inputmode="decimal" value="${q.fee.v || ''}" placeholder="0" style="width:72px;text-align:center;padding:7px 4px"><select id="qFt" style="width:62px;padding:7px 2px"><option value="sum" ${q.fee.t === 'sum' ? 'selected' : ''}>₪</option><option value="pct" ${q.fee.t === 'pct' ? 'selected' : ''}>%</option></select></span><b>${D.fee ? nis(D.fee) : '—'}</b></div>
      <div class="qsum" style="border-top:2px solid var(--ink);margin-top:6px;padding-top:10px;font-size:18px"><b>סה"כ לתשלום</b><b style="color:var(--accent)">${nis(D.total)}</b></div>
      <label style="margin-top:10px">הערות ותנאים (יופיעו בתחתית ההצעה)</label><textarea id="qNotes" rows="3">${esc(q.notes)}</textarea></div>
    <div class="card"><button class="btn full" id="qPdf">📄 הצעת מחיר ללקוח — PDF</button>
      <button class="btn full" id="qWa" style="margin-top:8px;background:#25d366">🟢 שליחת ההצעה בוואטסאפ</button>
      <div class="grid2" style="margin-top:8px"><button class="btn sec" id="qShop">🛒 רשימת קניות PDF</button><button class="btn sec" id="qShopTxt">📋 רשימת קניות כטקסט</button></div>
      <div class="muted" style="font-size:12px;margin-top:6px">רשימת הקניות מסודרת לפי ספק, עם כמות מצטברת מכל החדרים — בשבילך, להזמנה.</div></div>`;
  app.querySelectorAll('[data-qth]').forEach(async im => { const it = S.catalog.find(x => x.id === im.dataset.qth); if (it) im.src = it.th || await getImg(it.img) || await Sync.fetchImg(it.img) || ''; });
  const touch = () => { p.updated = Date.now(); save(); }, re = () => { touch(); stay({}); };
  app.querySelectorAll('.qrow').forEach(el => {
    const k = el.dataset.k, cu = k.startsWith('c|') ? q.custom.find(c => c.id === k.slice(2)) : null, id = k.split('|')[1];
    const setQty = (v) => { v = Math.max(0, Math.round(v * 100) / 100); if (cu) cu.qty = v; else (q.ov[k] = q.ov[k] || {}).qty = v; re(); };
    el.querySelector('[data-qty]').onchange = e => setQty(+e.target.value || 0);
    el.querySelectorAll('[data-q]').forEach(b => b.onclick = () => setQty((+el.querySelector('[data-qty]').value || 0) + +b.dataset.q));
    el.querySelector('[data-price]').onchange = e => { const v = e.target.value === '' ? null : Math.max(0, +e.target.value || 0); if (cu) cu.price = v || 0; else if (v == null) delete q.price[id]; else q.price[id] = v; re(); };
    el.querySelector('[data-x]').onclick = () => { if (cu) q.custom = q.custom.filter(c => c !== cu); else { (q.ov[k] = q.ov[k] || {}).hide = true; q.add = q.add.filter(a => a.sec + '|' + a.id !== k); } re(); };
    if (cu) el.querySelector('.grow b').onclick = () => quoteCustomRow(p, cu.sec, cu, re);
  });
  app.querySelectorAll('[data-sec]').forEach(c => { const sk = c.dataset.sec;
    c.querySelector('[data-addc]').onclick = () => quotePickCatalog(p, sk, re);
    c.querySelector('[data-addf]').onclick = () => quoteCustomRow(p, sk, null, re);
    const uh = c.querySelector('[data-unhide]'); if (uh) uh.onclick = () => { for (const k in q.ov) if (k.startsWith(sk + '|')) delete q.ov[k].hide; re(); };
  });
  $('#qDv').onchange = e => { q.disc.v = Math.max(0, +e.target.value || 0); re(); }; $('#qDt').onchange = e => { q.disc.t = e.target.value; re(); };
  $('#qFv').onchange = e => { q.fee.v = Math.max(0, +e.target.value || 0); re(); }; $('#qFt').onchange = e => { q.fee.t = e.target.value; re(); };
  $('#qNotes').onchange = e => { q.notes = e.target.value; touch(); };
  $('#qBiz').onclick = () => quoteBizDialog();
  $('#qPdf').onclick = () => quoteExport(p, false, 'open');
  $('#qWa').onclick = () => quoteExport(p, false, 'wa');
  $('#qShop').onclick = () => quoteExport(p, true, 'open');
  $('#qShopTxt').onclick = () => { const t = quoteText(p, true); modal('🛒 רשימת קניות', `<textarea rows="14" readonly style="font-size:13px">${esc(t)}</textarea><div class="grid2" style="margin-top:8px"><button class="btn sec" id="cp">📋 העתקה</button><button class="btn" id="wa" style="background:#25d366">וואטסאפ</button></div>`, (b) => {
    $('#cp', b).onclick = () => navigator.clipboard?.writeText(t).then(() => toast('הועתק')); $('#wa', b).onclick = () => { location.href = 'https://wa.me/?text=' + encodeURIComponent(t); }; }); };
}

function quotePickCatalog(p, sec, done) {
  const q = Q(p), list = collapseGroups(S.catalog.filter(x => !x.deleted && !x.pending)), picked = new Set();
  modal('הוספת מוצרים מהקטלוג', `<input id="qs" type="search" placeholder="🔍 חיפוש לפי שם / ספק / דגם">
    <div id="ql" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px;max-height:52vh;overflow:auto"></div>
    <button class="btn full" id="ok" style="margin-top:10px">הוספה</button>`, (b, close) => {
    const draw = () => { const s = $('#qs', b).value.trim().toLowerCase(), L = list.filter(x => !s || [x.name, x.supplier, x.model, x.cat, x.sub].join(' ').toLowerCase().includes(s)).slice(0, 90);
      $('#ql', b).innerHTML = L.map(x => `<button class="card" data-id="${x.id}" style="padding:4px;margin:0;border:2px solid ${picked.has(x.id) ? 'var(--accent)' : 'var(--line)'}"><img data-th="${x.id}" style="width:100%;aspect-ratio:1;object-fit:contain;background:#fff;border-radius:8px"><div style="font-size:11px;line-height:1.2">${esc(x.name)}</div>${x.price ? `<div class="muted" style="font-size:10px">${esc(x.price)}</div>` : ''}</button>`).join('') || '<div class="muted">לא נמצאו מוצרים</div>';
      b.querySelectorAll('[data-th]').forEach(async im => { const x = S.catalog.find(y => y.id === im.dataset.th); im.src = x?.th || await getImg(x?.img) || ''; });
      b.querySelectorAll('[data-id]').forEach(bt => bt.onclick = () => { const id = bt.dataset.id; picked.has(id) ? picked.delete(id) : picked.add(id); bt.style.borderColor = picked.has(id) ? 'var(--accent)' : 'var(--line)'; $('#ok', b).textContent = picked.size ? `הוספת ${picked.size} מוצרים` : 'הוספה'; }); };
    $('#qs', b).oninput = draw; draw();
    $('#ok', b).onclick = () => { for (const id of picked) { const k = sec + '|' + id; if (q.ov[k]) delete q.ov[k].hide; if (!q.add.some(a => a.sec === sec && a.id === id)) q.add.push({ sec, id }); } close(); done(); };
  });
}
function quoteCustomRow(p, sec, c, done) {
  const q = Q(p);
  modal(c ? 'עריכת שורה' : 'שורה חופשית', `<div class="muted">לדברים שאינם בקטלוג: הובלה, התקנה, נגר, שעות ייעוץ…</div>
    <label>תיאור</label><input id="cn" value="${esc(c?.name || '')}" placeholder="למשל: הובלה והרכבה">
    <div class="grid2"><div><label>ספק</label><input id="cs" value="${esc(c?.supplier || '')}"></div><div><label>דגם / מק"ט</label><input id="cm" value="${esc(c?.model || '')}"></div>
      <div><label>כמות</label><input id="cq" type="number" inputmode="decimal" value="${c?.qty || 1}"></div><div><label>מחיר ליחידה (₪)</label><input id="cp" type="number" inputmode="decimal" value="${c?.price || ''}"></div></div>
    <button class="btn full" id="ok" style="margin-top:12px">שמירה</button>`, (b, close) => {
    $('#ok', b).onclick = () => { const name = $('#cn', b).value.trim(); if (!name) return toast('צריך תיאור');
      const d = { name, supplier: $('#cs', b).value.trim(), model: $('#cm', b).value.trim(), qty: +$('#cq', b).value || 1, price: +$('#cp', b).value || 0 };
      if (c) Object.assign(c, d); else q.custom.push({ id: uid(), sec, ...d }); close(); done(); };
  });
}
function quoteBizDialog() {
  const z = BIZ();
  modal('🏷️ מיתוג ההצעה', `<div class="muted">הפרטים והלוגו מופיעים בראש כל הצעת מחיר ובתחתית כל עמוד.</div>
    <div class="row" style="gap:10px;margin-top:8px;align-items:center"><img id="bl" src="${z.logo || 'media/logo.png'}" style="width:64px;height:64px;border-radius:50%;object-fit:cover;border:1px solid var(--line)"><button class="btn sec sm" id="bu">החלפת לוגו</button>${z.logo ? '<button class="btn sec sm" id="bd">לוגו ברירת מחדל</button>' : ''}</div>
    <label>שם העסק / המעצבת</label><input id="bn" value="${esc(z.name)}" placeholder="למשל: אודל — עיצוב פנים">
    <label>שורת תיאור</label><input id="bt" value="${esc(z.tag)}">
    <div class="grid2"><div><label>טלפון</label><input id="bp" value="${esc(z.phone)}" inputmode="tel" dir="ltr"></div><div><label>אימייל</label><input id="be" value="${esc(z.email)}" inputmode="email" dir="ltr"></div></div>
    <button class="btn full" id="ok" style="margin-top:12px">שמירה</button>`, (b, close) => {
    $('#bu', b).onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = async () => { const f = i.files[0]; if (!f) return; const im = await loadImg(URL.createObjectURL(f)), c = document.createElement('canvas'), s = Math.min(1, 360 / Math.max(im.width, im.height)); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); z.logo = c.toDataURL('image/png'); $('#bl', b).src = z.logo; }; i.click(); };
    const bd = $('#bd', b); if (bd) bd.onclick = () => { z.logo = ''; $('#bl', b).src = 'media/logo.png'; };
    $('#ok', b).onclick = () => { z.name = $('#bn', b).value.trim(); z.tag = $('#bt', b).value.trim(); z.phone = $('#bp', b).value.trim(); z.email = $('#be', b).value.trim(); save(); close(); toast('המיתוג נשמר'); };
  });
}

// טקסט לוואטסאפ: סיכום ללקוח, או רשימת קניות לפי ספק
function quoteText(p, shop) {
  const D = quoteData(p, shop), z = BIZ(), L = [];
  if (shop) { L.push(`🛒 רשימת קניות — ${p.name}`, '');
    for (const s of D.sections) { if (!s.rows.length) continue; L.push(`*${s.title}* — ${nis(s.sum)}`);
      for (const r of s.rows) { L.push(`• ${r.name}${r.model ? ' | דגם ' + r.model : ''} | כמות ${r.qty}${r.price ? ' | ' + nis(r.price) + ' ליח׳' : ''}`); if (r.link) L.push('  ' + r.link); } L.push(''); }
    L.push(`סה"כ מוצרים: ${nis(D.sub)}`);
  } else { L.push(`שלום${p.client ? ' ' + p.client : ''},`, `מצורפת הצעת מחיר לפרויקט "${p.name}".`, '');
    for (const s of D.sections) if (s.rows.length) L.push(`${s.title}: ${nis(s.sum)}`);
    L.push(''); if (D.disc) L.push(`הנחה: −${nis(D.disc)}`); if (D.fee) L.push(`שכר טרחת מעצבת: ${nis(D.fee)}`);
    L.push(`*סה"כ: ${nis(D.total)}*`); if (z.name) L.push('', z.name + (z.phone ? ' · ' + z.phone : '')); }
  return L.join('\n');
}

// ---------- PDF: מציירים עמודי A4 על קנבס (עברית מלאה) ועוטפים ל-PDF אמיתי ----------
async function quotePdf(p, shop) {
  const D = quoteData(p, shop), q = D.q, z = BIZ();
  const W = 1240, H = 1754, M = 70, AC = '#b5734e', INK = '#2b2622', MUT = '#8a8178', LINE = '#e3dbd1', FONT = '"Heebo","Assistant","Rubik","Arial Hebrew","Noto Sans Hebrew",Arial,sans-serif';
  const pages = []; let c, x, y;
  const f = (px, w) => { x.font = `${w || 400} ${px}px ${FONT}`; };
  const txt = (s, X, Y, o = {}) => { f(o.size || 22, o.w); x.fillStyle = o.color || INK; x.textAlign = o.align || 'right'; x.direction = o.ltr ? 'ltr' : 'rtl'; x.fillText(String(s), X, Y); };
  const wrap = (s, maxW, px, w, maxLines = 3) => { f(px, w); const words = String(s || '').split(/\s+/).filter(Boolean), out = []; let cur = '';
    for (let wd of words) { while (x.measureText(wd).width > maxW && wd.length > 1) { let n = wd.length; while (n > 1 && x.measureText(wd.slice(0, n)).width > maxW) n--; if (cur) { out.push(cur); cur = ''; } out.push(wd.slice(0, n)); wd = wd.slice(n); }
      const t = cur ? cur + ' ' + wd : wd; if (x.measureText(t).width <= maxW) cur = t; else { out.push(cur); cur = wd; } }
    if (cur) out.push(cur); if (out.length > maxLines) { out.length = maxLines; out[maxLines - 1] = out[maxLines - 1].replace(/.{0,2}$/, '…'); } return out; };
  const newPage = () => { c = document.createElement('canvas'); c.width = W; c.height = H; x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic'; pages.push(c); x.fillStyle = AC; x.fillRect(0, 0, W, 14); y = M + 10; };
  const need = (h) => { if (y + h > H - 110) { newPage(); return true; } return false; };
  let logo = null; try { logo = await loadImg(z.logo || 'media/logo.png'); } catch {}
  const thumbs = {}; for (const s of D.sections) for (const r of s.rows) if (r.it && !thumbs[r.it.id]) { try { const d = r.it.th || await getImg(r.it.img) || await Sync.fetchImg(r.it.img); if (d) thumbs[r.it.id] = await loadImg(d); } catch {} }
  // עמודות (מימין לשמאל): # · תמונה · פריט · ספק · דגם · כמות · מחיר · סה"כ
  const R = W - M, col = { n: R, img: R - 44, name: R - 134, sup: R - 134 - 305, model: R - 134 - 305 - 165, qty: M + 335, price: M + 280, total: M };
  const nameW = 290, supW = 150, modelW = 120;
  newPage();
  // כותרת ממותגת
  if (logo) { const s = 120; x.save(); x.beginPath(); x.arc(R - s / 2, y + s / 2, s / 2, 0, Math.PI * 2); x.clip(); const k = Math.max(s / logo.width, s / logo.height); x.drawImage(logo, R - s / 2 - logo.width * k / 2, y + s / 2 - logo.height * k / 2, logo.width * k, logo.height * k); x.restore(); }
  const hx = R - (logo ? 140 : 0);
  txt(z.name || 'מעצב חכם', hx, y + 46, { size: 36, w: 700 }); if (z.tag) txt(z.tag, hx, y + 80, { size: 21, color: MUT });
  const contact = [z.phone, z.email].filter(Boolean).join('   ·   '); if (contact) txt(contact, hx, y + 110, { size: 19, color: MUT, ltr: true });
  txt(shop ? 'רשימת קניות' : 'הצעת מחיר', M, y + 50, { size: 44, w: 800, color: AC, align: 'left' });
  txt(`תאריך: ${fmtDate(Date.now())}`, M, y + 84, { size: 20, color: MUT, align: 'left' }); if (!shop) txt(`מס׳ הצעה: ${q.num}`, M, y + 112, { size: 20, color: MUT, align: 'left' });
  y += 150; x.fillStyle = LINE; x.fillRect(M, y, W - 2 * M, 2); y += 40;
  txt(shop ? 'פרויקט' : 'לכבוד', R, y, { size: 19, color: MUT }); y += 34;
  txt(shop ? p.name : (p.client || p.name), R, y, { size: 28, w: 700 }); y += 32;
  const subl = [shop ? p.client : (p.client ? 'פרויקט: ' + p.name : ''), p.address].filter(Boolean).join('  ·  '); if (subl) { txt(subl, R, y, { size: 21, color: MUT }); y += 30; }
  y += 22;
  const head = () => { x.fillStyle = '#f6f1ea'; x.fillRect(M, y, W - 2 * M, 44); const Y = y + 30, o = { size: 18, w: 700, color: MUT };
    txt('#', col.n - 8, Y, o); txt('פריט', col.name, Y, o); txt('ספק', col.sup, Y, o); txt('דגם / מק"ט', col.model, Y, o); txt('כמות', col.qty, Y, { ...o, align: 'center' }); txt('מחיר ליח׳', col.price - 60, Y, { ...o, align: 'center' }); txt('סה"כ', col.total + 8, Y, { ...o, align: 'left' }); y += 44; };
  let n = 0;
  for (const s of D.sections) { if (!s.rows.length) continue;
    need(190); x.fillStyle = AC; x.fillRect(R - 6, y, 6, 34); txt(s.title, R - 18, y + 27, { size: 27, w: 700 }); y += 48; head();
    for (const r of s.rows) {
      const ln = wrap(r.name, nameW, 21, 600), ls = wrap(r.supplier || '—', supW, 19, 400, 2), lm = wrap(r.model || '—', modelW, 19, 400, 2), extra = shop && r.rooms ? wrap(r.rooms.join(', '), nameW, 16, 400, 1) : [];
      const h = Math.max(92, 24 + Math.max(ln.length * 27 + extra.length * 22, ls.length * 25, lm.length * 25) + 14);
      if (need(h + 4)) { txt(s.title + ' — המשך', R, y + 20, { size: 19, color: MUT }); y += 34; head(); }
      const top = y + 34; txt(++n, col.n - 8, top, { size: 19, color: MUT });
      const im = r.it && thumbs[r.it.id], bx = col.img - 76, by = y + 8; x.fillStyle = '#faf7f3'; x.fillRect(bx, by, 76, 76);
      if (im) { const k = Math.min(72 / im.width, 72 / im.height); x.drawImage(im, bx + 38 - im.width * k / 2, by + 38 - im.height * k / 2, im.width * k, im.height * k); }
      ln.forEach((t, i) => txt(t, col.name, top + i * 27, { size: 21, w: 600 })); extra.forEach((t, i) => txt(t, col.name, top + ln.length * 27 + i * 22 - 3, { size: 16, color: MUT }));
      ls.forEach((t, i) => txt(t, col.sup, top + i * 25, { size: 19 })); lm.forEach((t, i) => txt(t, col.model, top + i * 25, { size: 19 }));
      txt(r.qty, col.qty, top, { size: 21, align: 'center' }); txt(r.price ? nis(r.price) : '—', col.price - 60, top, { size: 20, align: 'center', ltr: true }); txt(r.price ? nis(r.total) : '—', col.total + 8, top, { size: 21, w: 700, align: 'left', ltr: true });
      y += h; x.fillStyle = LINE; x.fillRect(M, y, W - 2 * M, 1); y += 3;
    }
    y += 10; txt(`סה"כ ${s.title}`, M + 250, y + 22, { size: 21, w: 600, color: MUT }); txt(nis(s.sum), M + 8, y + 22, { size: 23, w: 700, align: 'left', ltr: true }); y += 56;
  }
  // סיכום
  const lines = [[shop ? 'סה"כ לרכישה' : 'סה"כ מוצרים', nis(D.sub)]];
  if (!shop) { if (D.disc) lines.push([`הנחה${q.disc.t === 'pct' ? ` (${q.disc.v}%)` : ''}`, '−' + nis(D.disc), '#2e8b57']); if (D.fee) lines.push([`שכר טרחת מעצבת${q.fee.t === 'pct' ? ` (${q.fee.v}%)` : ''}`, nis(D.fee)]); }
  const bw = 560, bh = lines.length * 42 + (shop ? 24 : 96); need(bh + 30);
  x.fillStyle = '#faf6f0'; x.fillRect(M, y, bw, bh); x.strokeStyle = LINE; x.strokeRect(M + .5, y + .5, bw - 1, bh - 1); let sy = y + 40;
  for (const [a, b, col2] of lines) { txt(a, M + bw - 24, sy, { size: 22 }); txt(b, M + 24, sy, { size: 22, w: 600, align: 'left', color: col2, ltr: true }); sy += 42; }
  if (!shop) { x.fillStyle = AC; x.fillRect(M, sy - 14, bw, 70); txt('סה"כ לתשלום', M + bw - 24, sy + 32, { size: 27, w: 700, color: '#fff' }); txt(nis(D.total), M + 24, sy + 33, { size: 31, w: 800, color: '#fff', align: 'left', ltr: true }); }
  if (!shop && D.missing) txt(`* ${D.missing} פריטים ללא מחיר — לא נכללו בסכום`, R, y + 30, { size: 18, color: '#c0392b' });
  y += bh + 40;
  if (!shop && q.notes.trim()) { const nl = q.notes.split('\n').flatMap(t => wrap(t, W - 2 * M, 20, 400, 6)); need(nl.length * 30 + 60); txt('הערות ותנאים', R, y, { size: 21, w: 700 }); y += 34; nl.forEach(t => { txt(t, R, y, { size: 20, color: '#55504a' }); y += 30; }); y += 20; }
  if (!shop) { need(110); y += 50; x.fillStyle = INK; x.fillRect(R - 320, y, 320, 1.5); x.fillRect(M, y, 320, 1.5); txt('חתימת הלקוח', R, y + 30, { size: 19, color: MUT }); txt('תאריך', M + 320, y + 30, { size: 19, color: MUT }); }
  pages.forEach((pg, i) => { x = pg.getContext('2d'); x.fillStyle = LINE; x.fillRect(M, H - 84, W - 2 * M, 1); txt([z.name || 'מעצב חכם', z.phone].filter(Boolean).join('  ·  '), R, H - 50, { size: 18, color: MUT }); txt(`עמוד ${i + 1} מתוך ${pages.length}`, M, H - 50, { size: 18, color: MUT, align: 'left' }); });
  return pdfFromCanvases(pages);
}
// PDF מינימלי: כל עמוד הוא תמונת JPEG בגודל A4
function pdfFromCanvases(pages) {
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const push = (d) => { const u = typeof d === 'string' ? enc.encode(d) : d; parts.push(u); len += u.length; };
  const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); body(); push('\nendobj\n'); };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'.replace(/[\x80-\xff]/g, '?'));
  const N = pages.length, PW = 595.28, PH = 841.89;
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => push(`<< /Type /Pages /Count ${N} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`));
  pages.forEach((c, i) => { const a = 3 + i * 3, bin = atob(c.toDataURL('image/jpeg', 0.9).split(',')[1]), jpg = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) jpg[k] = bin.charCodeAt(k);
    const cs = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
    obj(a, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 ${a + 2} 0 R >> >> /Contents ${a + 1} 0 R >>`));
    obj(a + 1, () => push(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
    obj(a + 2, () => { push(`<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); push(jpg); push('\nendstream'); }); });
  const xref = len, cnt = 3 + N * 3;
  push(`xref\n0 ${cnt}\n0000000000 65535 f \n` + Array.from({ length: cnt - 1 }, (_, i) => String(offs[i + 1]).padStart(10, '0') + ' 00000 n \n').join(''));
  push(`trailer\n<< /Size ${cnt} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
async function quoteExport(p, shop, mode) {
  const D = quoteData(p, shop); if (!D.count) return toast('אין עדיין פריטים בהצעה');
  toast('מכין PDF…');
  let blob; try { blob = await quotePdf(p, shop); } catch (e) { return toast('לא הצלחתי להכין את ה-PDF: ' + e.message); }
  const name = `${shop ? 'רשימת קניות' : 'הצעת מחיר'} - ${p.name}.pdf`.replace(/[\\/:*?"<>|]/g, ' '), file = new File([blob], name, { type: 'application/pdf' }), text = quoteText(p, shop);
  const dl = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); };
  const canFile = !!navigator.canShare?.({ files: [file] });
  // השיתוף חייב לקרות ישר מתוך לחיצה (באייפון במיוחד) — לכן ה-PDF מוכן מראש והכפתורים רק שולחים אותו
  modal(shop ? '🛒 רשימת קניות' : '📄 הצעת מחיר', `<div class="muted">ה-PDF מוכן (${Math.round(blob.size / 1024)} ק"ב).</div>
    <button class="btn full" id="s" style="margin-top:10px;background:#25d366;font-size:17px;padding:14px">🟢 ${canFile ? 'שליחה בוואטסאפ' : 'וואטסאפ — הודעת סיכום'}</button>
    ${canFile ? '' : '<div class="muted" style="font-size:12px;margin-top:4px">בדפדפן הזה אי אפשר לצרף קובץ אוטומטית: מורידים את ה-PDF ומצרפים אותו בוואטסאפ.</div>'}
    <div class="grid2" style="margin-top:8px"><button class="btn sec" id="v">👁️ פתיחה</button><button class="btn sec" id="d">⬇️ הורדה</button></div>`, (b, close) => {
    $('#v', b).onclick = () => window.open(URL.createObjectURL(blob), '_blank'); $('#d', b).onclick = dl;
    $('#s', b).onclick = async () => { if (canFile) { try { await navigator.share({ files: [file], text, title: name }); close(); return; } catch (e) { if (e.name === 'AbortError') return; } dl(); }
      location.href = 'https://wa.me/?text=' + encodeURIComponent(text); };
  });
}
