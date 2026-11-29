// =====================================================================
// 🧪 הכנה לבודקות: "יש לי הערה", מסך ניהול ההערות, פרויקט דוגמה, הדרכה, שגיאות AI בעברית פשוטה
// =====================================================================
const isTester = () => !!S.settings.tester;

// ---------- שגיאות AI: מה קרה + מה לעשות ----------
function aiFriendly(e) {
  const m = String(e?.message || e || '');
  const T = [
    [/מפתח ה-AI לא תקין|API key|צריך להכניס מפתח|קודם מדביקים מפתח/i, 'מפתח ה-AI לא תקין או חסר', 'נכנסים להגדרות ← "מפתח AI", מדביקים אותו מחדש ולוחצים "בדיקת חיבור".', 'settings'],
    [/חיוב|billing|limit:\s*0|אין מכסה חינמית|זמינים רק במפתח/i, 'ההדמיות דורשות חשבון גוגל עם חיוב פעיל', 'זה לא תלוי בך. מעדכנים את בעל/ת האפליקציה (כפתור "יש לי הערה"), ובינתיים אפשר להמשיך לעבוד בשאר המסכים.'],
    [/עמוסים|429|overloaded|UNAVAILABLE|50\d/i, 'השרתים של גוגל עמוסים כרגע', 'מחכים דקה ולוחצים שוב. אם זה חוזר — בוחרים רמת איכות אחרת (⚡ בסיסי / ⭐ רגיל).'],
    [/לא ענה בזמן|timeout|timed out/i, 'זה לקח יותר מדי זמן', 'בודקים שהאינטרנט יציב (עדיף Wi-Fi) ומנסים שוב.'],
    [/אין חיבור|Failed to fetch|NetworkError|Load failed/i, 'אין חיבור לאינטרנט', 'בודקים Wi-Fi או גלישה, ומנסים שוב. מה שעשית עד עכשיו נשמר.'],
    [/לא התקבלה תמונה|SAFETY|PROHIBITED|RECITATION|blocked/i, 'המערכת לא הצליחה ליצור תמונה מהבקשה הזו', 'מנסחים את ההנחיה קצת אחרת, או מצלמים שוב את החדר בלי אנשים בתמונה, ומנסים שוב.'],
    [/לא נמצא|not found|404/i, 'מודל ה-AI שנבחר לא זמין', 'בהגדרות מרוקנים את השדה "מודל מותאם אישית" ומנסים שוב.', 'settings'],
    [/הרשאה|403|permission/i, 'למפתח ה-AI אין הרשאה לפעולה הזו', 'מעדכנים את בעל/ת האפליקציה (כפתור "יש לי הערה").']
  ];
  const hit = T.find(t => t[0].test(m));
  return hit ? { what: hit[1], tip: hit[2], act: hit[3], raw: m } : { what: 'משהו השתבש', tip: 'מנסים שוב. אם זה חוזר — לוחצים "יש לי הערה" וכותבים מה ניסית לעשות.', raw: m };
}
function errBox(e, style) {
  const f = aiFriendly(e);
  return `<div class="rule red" style="${style || 'margin-top:12px'}"><span class="dot red"></span><div><b>${esc(f.what)}</b><br>💡 ${esc(f.tip)}
    <div class="muted" style="font-size:12px;margin-top:4px">הניסיון הזה לא נספר בהדמיות שלך.</div>
    ${f.act === 'settings' ? `<button class="btn sec sm" style="margin-top:6px" onclick="document.querySelectorAll('.modal').forEach(m=>m.remove());document.querySelector('#tabs [data-tab=settings]').click()">⚙️ להגדרות</button>` : ''}
    <details style="margin-top:6px;font-size:11px;color:#8a8178"><summary>פרטים טכניים</summary><div dir="auto">${esc(f.raw)}</div></details></div></div>`;
}
// מונה הדמיות: נספרת רק הדמיה שהצליחה
const today = () => new Date().toISOString().slice(0, 10);
function countRender() { const u = S.usage = S.usage || {}; if (u.day !== today()) { u.day = today(); u.n = 0; } u.n++; u.total = (u.total || 0) + 1; save(); }
const rendersToday = () => (S.usage?.day === today() ? S.usage.n : 0);

// ---------- 💬 יש לי הערה ----------
function screenName() {
  const parts = [];
  const tabs = { projects: 'פרויקטים', catalog: 'קטלוג', rules: 'כללים', settings: 'הגדרות' }; parts.push(tabs[V.tab] || V.tab);
  if (V.tab === 'projects') { const p = proj(); if (p) parts.push('פרויקט: ' + p.name); if (V.planOpen) parts.push('תוכנית הבית'); else if (V.roomId && room()) parts.push('חדר: ' + room().name + ' (' + V.roomTab + ')'); else if (V.quoteOpen) parts.push('הצעת מחיר'); }
  if (document.getElementById('tryv')) parts.push('לנסות אצלי'); if (document.getElementById('fbook')) parts.push('דפדוף בקטלוג'); if (document.body.classList.contains('planfs')) parts.push('מסך מלא');
  const m = [...document.querySelectorAll('.modal .top h3')].pop(); if (m) parts.push('חלון: ' + m.textContent.trim());
  return parts.join(' › ');
}
let h2cP = null;
const loadH2C = () => h2cP = h2cP || new Promise((res, rej) => { if (window.html2canvas) return res(); const s = document.createElement('script'); s.src = 'vendor/html2canvas.min.js'; s.onload = res; s.onerror = () => { h2cP = null; rej(new Error('h2c')); }; document.head.appendChild(s); });
async function grabScreen() {
  try {
    await loadH2C();
    const sc = Math.min(1, 620 / innerWidth);
    const c = await Promise.race([
      html2canvas(document.body, { x: scrollX, y: scrollY, width: innerWidth, height: innerHeight, windowWidth: innerWidth, windowHeight: innerHeight, scale: sc, useCORS: true, logging: false, backgroundColor: '#f6f2ec', ignoreElements: (el) => el.id === 'fbBtn' || el.classList?.contains('toast') }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 7000))]);
    // קנבסים חיים (תלת־ממד, מצלמה) — מדביקים מעל כדי שייראו בצילום
    const x = c.getContext('2d'); document.querySelectorAll('canvas').forEach(cv => { try { const r = cv.getBoundingClientRect(); if (r.width > 40 && r.bottom > 0 && r.top < innerHeight) x.drawImage(cv, r.left * sc, r.top * sc, r.width * sc, r.height * sc); } catch {} });
    return c.toDataURL('image/jpeg', 0.6);
  } catch { return ''; }
}
function fbButton() {
  let b = document.getElementById('fbBtn');
  if (!isTester()) { if (b) b.remove(); return; }
  if (b) return;
  b = document.createElement('button'); b.id = 'fbBtn'; b.innerHTML = '💬 יש לי הערה'; document.body.appendChild(b);
  b.onclick = async () => { if (b.disabled) return; b.disabled = true; const screen = screenName(); b.innerHTML = '📸 מצלם…'; const shot = await grabScreen(); b.innerHTML = '💬 יש לי הערה'; b.disabled = false; feedbackDialog(screen, shot); };
}
function feedbackDialog(screen, shot) {
  const st = S.settings;
  modal('💬 יש לי הערה', `<div class="muted">מה ראית? מה ציפית שיקרה? כל הערה עוזרת — גם קטנה.</div>
    <label>השם שלך</label><input id="fn" value="${esc(st.testerName || '')}" placeholder="כדי שנדע ממי ההערה">
    <label>ההערה</label><textarea id="ft" rows="4" placeholder="למשל: לחצתי על 'שמירה' ולא קרה כלום"></textarea>
    <div id="fs" style="margin-top:8px"></div>
    <div class="muted" style="font-size:12px;margin-top:4px">📍 ${esc(screen)}</div>
    <button class="btn full" id="ok" style="margin-top:10px">שליחה</button>`, (b, close) => {
    const drawShot = () => { $('#fs', b).innerHTML = shot ? `<div style="position:relative;display:inline-block"><img src="${shot}" style="height:150px;border-radius:10px;border:1px solid var(--line)"><button id="fx" style="position:absolute;top:4px;left:4px;border:0;border-radius:50%;width:24px;height:24px;background:rgba(0,0,0,.6);color:#fff">✕</button></div><div class="muted" style="font-size:12px">צילום המסך יצורף להערה</div>` : `<button class="btn sec sm" id="fa">📎 לצרף צילום מסך / תמונה</button>`;
      const fx = $('#fx', b); if (fx) fx.onclick = () => { shot = ''; drawShot(); };
      const fa = $('#fa', b); if (fa) fa.onclick = async () => { const f = await pickFiles(false); if (f && f[0]) { shot = await compressImage(f[0], 900, 0.6); drawShot(); } }; };
    drawShot(); setTimeout(() => $(st.testerName ? '#ft' : '#fn', b).focus(), 100);
    $('#ok', b).onclick = async () => {
      const name = $('#fn', b).value.trim(), text = $('#ft', b).value.trim();
      if (!name) return toast('צריך שם'); if (!text) return toast('כותבים בכמה מילים מה ההערה');
      st.testerName = name;
      const fb = { id: uid(), name, text, screen, shot, ver: APP_VERSION, ua: navigator.userAgent.slice(0, 160), created: Date.now() };
      (S.fbQueue = S.fbQueue || []).push(fb); save(); close();
      const left = await flushFeedback();
      if (!left) toast('תודה! ההערה נשלחה 🙏', 3500);
      else if (Sync.ok()) toast('ההערה נשמרה ותישלח לבד כשיהיה חיבור', 4500);
      else { toast('אין חיבור למאגר — פותח וואטסאפ לשליחה', 4000); S.fbQueue = S.fbQueue.filter(x => x.id !== fb.id); save(); setTimeout(() => { location.href = 'https://wa.me/972546137202?text=' + encodeURIComponent(`הערה על מעצב חכם (${APP_VERSION})\nמאת: ${name}\nמסך: ${screen}\n\n${text}`); }, 900); }
    };
  });
}
const fsStr = (v) => ({ stringValue: String(v ?? '') });
async function flushFeedback() {
  const q = S.fbQueue || []; if (!q.length) return 0; if (!Sync.ok()) return q.length;
  for (const fb of [...q]) {
    try { await Sync.req('/feedback/' + fb.id, { method: 'PATCH', body: JSON.stringify({ fields: { name: fsStr(fb.name), text: fsStr(fb.text), screen: fsStr(fb.screen), shot: fsStr(fb.shot), ver: fsStr(fb.ver), ua: fsStr(fb.ua), created: { integerValue: String(fb.created) }, done: { booleanValue: false } } }) });
      S.fbQueue = S.fbQueue.filter(x => x.id !== fb.id); save(); } catch { break; }
  }
  return (S.fbQueue || []).length;
}

// ---------- 🛠️ מסך ניהול: הערות הבודקות ----------
function feedbackAdmin() {
  modal('🛠️ ניהול — הערות הבודקות', `<div id="fbA"><div class="spinner"></div></div>`, async (b) => {
    const box = $('#fbA', b); let showDone = false, list = [];
    if (!Sync.ok()) { box.innerHTML = '<div class="rule orange"><span class="dot orange"></span><div>ההערות נשמרות במאגר המשותף. מתחברים למאגר בהגדרות, ואז שולחים לבודקות את הקישור מכאן.</div></div>'; return; }
    const link = location.origin + location.pathname + '?join=' + encodeURIComponent(Sync.inviteCode()) + '&t=1';
    const load = async () => { const out = []; let tok = '';
      do { const r = await Sync.req('/feedback?pageSize=100' + (tok ? '&pageToken=' + encodeURIComponent(tok) : '')); (r?.documents || []).forEach(d => { const f = d.fields || {}; out.push({ id: d.name.split('/').pop(), name: f.name?.stringValue || '', text: f.text?.stringValue || '', screen: f.screen?.stringValue || '', shot: f.shot?.stringValue || '', ver: f.ver?.stringValue || '', ua: f.ua?.stringValue || '', created: +(f.created?.integerValue || 0), done: !!f.done?.booleanValue }); }); tok = r?.nextPageToken || ''; } while (tok);
      return out.sort((a, c) => c.created - a.created); };
    const dev = (ua) => /iPhone|iPad/.test(ua) ? 'אייפון' : /Android/.test(ua) ? 'אנדרואיד' : 'מחשב';
    const draw = () => { const L = list.filter(f => showDone || !f.done), open = list.filter(f => !f.done).length;
      box.innerHTML = `<div class="card" style="background:#fff"><b>🔗 קישור לבודקות</b><div class="muted" style="font-size:12px">מצרף למאגר, מדליק את כפתור "יש לי הערה" ומדלג על סרטוני הפתיחה.</div>
          <div class="grid2" style="margin-top:6px"><button class="btn sec sm" id="lkC">📋 העתקה</button><button class="btn sm" id="lkW" style="background:#25d366">שליחה בוואטסאפ</button></div></div>
        <div class="row" style="margin:8px 0"><b class="grow">${open} פתוחות · ${list.length} סה"כ</b><label style="display:flex;gap:6px;align-items:center;margin:0"><input type="checkbox" id="sd" style="width:auto;margin:0" ${showDone ? 'checked' : ''}> גם מטופלות</label></div>
        ${L.map(f => `<div class="card" data-f="${f.id}" style="${f.done ? 'opacity:.6' : ''}"><div class="row"><b class="grow">${esc(f.name || 'ללא שם')}</b><span class="muted" style="font-size:12px">${new Date(f.created).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })}</span></div>
            <div class="muted" style="font-size:12px">📍 ${esc(f.screen)} · ${dev(f.ua)} · גרסה ${esc(f.ver)}</div>
            <div style="margin:6px 0;white-space:pre-wrap">${esc(f.text)}</div>
            ${f.shot ? `<img src="${f.shot}" data-z style="height:130px;border-radius:8px;border:1px solid var(--line);cursor:zoom-in">` : ''}
            <div class="row" style="gap:6px;margin-top:8px"><button class="btn sec sm" data-d>${f.done ? '↩ לפתוח מחדש' : '✓ טופל'}</button><button class="btn sec sm" data-x>🗑️ מחיקה</button></div></div>`).join('') || '<div class="empty"><b>📭</b>אין הערות פתוחות.</div>'}`;
      $('#sd', box).onchange = e => { showDone = e.target.checked; draw(); };
      $('#lkC', box).onclick = async () => { try { await navigator.clipboard.writeText(link); toast('הקישור הועתק'); } catch { prompt('העתיקו את הקישור:', link); } };
      $('#lkW', box).onclick = () => { location.href = 'https://wa.me/?text=' + encodeURIComponent('היי! אשמח שתבדקי את האפליקציה "מעצב חכם" 🙏\nנכנסים מהקישור, ובכל מסך יש כפתור "💬 יש לי הערה" — כל הערה עוזרת.\n\n' + link); };
      box.querySelectorAll('[data-f]').forEach(el => { const f = list.find(x => x.id === el.dataset.f);
        const z = el.querySelector('[data-z]'); if (z) z.onclick = () => zoomView(f.shot);
        el.querySelector('[data-d]').onclick = async () => { try { await Sync.req('/feedback/' + f.id + '?updateMask.fieldPaths=done', { method: 'PATCH', body: JSON.stringify({ fields: { done: { booleanValue: !f.done } } }) }); f.done = !f.done; draw(); } catch (e) { toast(e.message); } };
        el.querySelector('[data-x]').onclick = async () => { if (!confirm('למחוק את ההערה?')) return; try { await Sync.req('/feedback/' + f.id, { method: 'DELETE' }); list = list.filter(x => x !== f); draw(); } catch (e) { toast(e.message); } }; });
    };
    try { list = await load(); draw(); } catch (e) { box.innerHTML = `<div class="rule red"><span class="dot red"></span><div>לא הצלחתי לטעון את ההערות: ${esc(e.message)}</div></div>`; }
  });
}

// ---------- 🎓 פרויקט דוגמה ----------
const DEMO_ITEMS = [
  { id: 'demo_sofa', f: 'demo-sofa.jpg', name: 'ספה תלת־מושבית ירוק מרווה', cat: 'ריהוט', supplier: 'ספק לדוגמה', model: 'SF-300', dims: '220×90×80 ס"מ', color: 'ירוק מרווה', price: '4,900 ₪' },
  { id: 'demo_rug', f: 'demo-rug.jpg', name: 'שטיח צמר בהיר 200×300', cat: 'טקסטיל', supplier: 'ספק לדוגמה', model: 'RG-2030', dims: '200×300 ס"מ', color: 'שמנת', price: '1,850 ₪' },
  { id: 'demo_lamp', f: 'demo-lamp.jpg', name: 'מנורת עמידה עם אהיל', cat: 'תאורה', supplier: 'תאורה לדוגמה', model: 'FL-160', dims: 'גובה 160 ס"מ', color: 'שחור / אהיל שמנת', price: '690 ₪' },
  { id: 'demo_vase', f: 'demo-vase.jpg', name: 'אגרטל קרמיקה מחורץ', cat: 'אביזרים ודקורציה', supplier: 'תאורה לדוגמה', model: 'VS-25', dims: 'גובה 25 ס"מ', color: 'לבן מט', price: '189 ₪' }
];
const urlData = async (u) => { const bl = await (await fetch(u)).blob(); return await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(bl); }); };
async function seedDemo(manual) {
  if (S.projects.some(p => p.demo)) { if (manual) { toast('פרויקט הדוגמה כבר קיים'); go({ tab: 'projects', projectId: S.projects.find(p => p.demo).id, roomId: null, planOpen: false, quoteOpen: false }); } return; }
  try {
    const cats = R().catCats;
    for (const d of DEMO_ITEMS) { if (S.catalog.some(x => x.id === d.id)) continue; const data = await urlData('media/' + d.f); const { f, ...rest } = d;
      S.catalog.push({ ...rest, cat: cats.includes(d.cat) ? d.cat : (cats[0] || 'אחר'), sub: '', link: '', note: 'פריט לדוגמה', img: await putImg(data), th: data, demo: true, synced: true, cutTried: true, updated: Date.now() }); }
    const before = await putImg(await urlData('media/demo-before.jpg')), after = await putImg(await urlData('media/demo-after.jpg')), ids = DEMO_ITEMS.map(d => d.id), now = Date.now();
    S.projects.push({ id: 'demo_' + uid(), demo: true, name: '🎓 פרויקט לדוגמה', client: 'משפחת ישראלי', address: 'רחוב הדוגמה 1', picks: ids, created: now, updated: now,
      quote: { disc: { t: 'pct', v: 5 }, fee: { t: 'sum', v: 1500 }, ov: {}, add: [], custom: [], price: {} },
      rooms: [{ id: 'demo_r' + uid(), cat: 'living', name: 'סלון', L: 520, W: 380, H: 270, photos: [before], checks: {}, notes: 'דוגמה: כך נראה חדר עם תמונה, הדמיה ומוצרים מהקטלוג.', elements: [], created: now,
        designs: [{ id: uid(), base: before, result: after, style: (R().styles || [])[0] || '', items: ids, instructions: 'ספה ירוקה מול החלון, שטיח בהיר, מנורת עמידה ליד הספה.', note: 'הדמיה לדוגמה (איור)', created: now }] }] });
    S.settings.demoSeeded = true; save(); render(); if (manual) toast('פרויקט הדוגמה נוסף');
  } catch (e) { if (manual) toast('לא הצלחתי להוסיף את פרויקט הדוגמה (צריך חיבור לאינטרנט)'); }
}
async function removeDemoItems() { // כשמוחקים את פרויקט הדוגמה — גם פריטי הדוגמה יוצאים מהקטלוג
  const ids = new Set(S.catalog.filter(x => x.demo).map(x => x.id)); if (!ids.size) return;
  for (const it of S.catalog.filter(x => x.demo)) await delImg(it.img);
  S.catalog = S.catalog.filter(x => !x.demo); S.projects.forEach(p => { p.picks = (p.picks || []).filter(i => !ids.has(i)); }); save();
}

// ---------- 👋 הדרכה בכניסה הראשונה ----------
function showTour(manual) {
  if (document.getElementById('tour')) return;
  const slides = [
    ['👋', 'ברוכה הבאה למעצב חכם', 'כאן מעצבים חדרים על תמונות אמיתיות, עם מוצרים אמיתיים — ומגישים ללקוחה הדמיה והצעת מחיר.'],
    ['⚡', 'עיצוב מהיר', 'במסך הראשי: מצלמים חדר, בוחרים סגנון ומקבלים הדמיה. בלי להגדיר כלום. אפשר לשמור לפרויקט אחר כך.'],
    ['📁', 'פרויקט, קטלוג והצעת מחיר', 'לכל לקוחה פותחים פרויקט. מוסיפים מוצרים לקטלוג, משלבים אותם בהדמיה — והצעת המחיר נבנית לבד. הכנו לך "פרויקט לדוגמה" להציץ בו.'],
    isTester() ? ['💬', 'יש לך הערה?', 'בכל מסך יש כפתור "יש לי הערה". לחיצה מצלמת את המסך — רק כותבים מה ראית ושולחים. תודה שאת עוזרת לנו!'] : ['🛠️', 'רוצה יותר?', 'תוכנית הבית, תלת־ממד וספר הכללים מחכים מאחורי "מצב מתקדם" בתחתית המסך הראשי. את ההדרכה הזו אפשר לראות שוב בכפתור "?" למעלה.']
  ];
  let i = 0; const d = document.createElement('div'); d.id = 'tour'; document.body.appendChild(d);
  const end = () => { S.settings.tourDone = true; save(); d.remove(); };
  const draw = () => { const s = slides[i], last = i === slides.length - 1;
    d.innerHTML = `<button class="tskip">דילוג ✕</button><div class="tbody"><div class="tic">${s[0]}</div><h2>${s[1]}</h2><p>${s[2]}</p></div>
      <div class="tdots">${slides.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="row" style="gap:8px;width:100%;max-width:420px">${i ? '<button class="btn sec" id="tPrev">‹ הקודם</button>' : ''}<button class="btn grow" id="tNext" style="font-size:17px;padding:14px">${last ? 'מתחילים ✓' : 'הבא ›'}</button></div>`;
    d.querySelector('.tskip').onclick = end; d.querySelector('#tNext').onclick = () => { if (last) end(); else { i++; draw(); } };
    const pv = d.querySelector('#tPrev'); if (pv) pv.onclick = () => { i--; draw(); }; };
  draw();
}

// ---------- הפעלה ----------
async function testerInit() {
  fbButton(); flushFeedback();
  if (!S.settings.demoSeeded && !S.projects.length) await seedDemo(false); else if (!S.settings.demoSeeded) { S.settings.demoSeeded = true; save(); }
  if (!S.settings.tourDone) { const wait = () => document.getElementById('splash') ? setTimeout(wait, 400) : showTour(false); wait(); }
}
