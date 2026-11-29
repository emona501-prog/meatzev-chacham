// =====================================================================
// ⚡ עיצוב מהיר — מצלמים חדר, בוחרים סגנון, מקבלים הדמיה. בלי פרויקט ובלי מידות.
// 🛠️ מצב מתקדם — תוכנית, תלת־ממד, כללים ו-DXF מוצגים רק כשהוא פעיל
// =====================================================================
const isAdv = () => S.settings.advanced != null ? !!S.settings.advanced : S.projects.some(p => p.plan?.walls?.length);
function setAdv(v) { S.settings.advanced = !!v; save(); applyAdv(); }
function applyAdv() { const t = document.querySelector('#tabs [data-tab="rules"]'); if (t) t.style.display = isAdv() ? '' : 'none'; document.body.classList.toggle('simple', !isAdv()); }
const QK = () => (S.quick = S.quick || []);

function quickHomeHTML() {
  const qs = QK();
  return `<div class="card" style="text-align:center;padding:18px 14px;background:linear-gradient(160deg,#fff,#f7efe6)">
      <div style="font-size:20px;font-weight:800">⚡ עיצוב מהיר</div>
      <div class="muted" style="margin:4px 0 12px">מצלמים חדר, בוחרים סגנון — ומקבלים הדמיה. בלי פרויקט ובלי מידות.</div>
      <button class="btn full" id="qkCam" style="font-size:18px;padding:16px">📷 לצלם חדר</button>
      <button class="btn sec full" id="qkGal" style="margin-top:8px">🖼️ תמונה מהגלריה</button></div>
    ${qs.length ? `<div class="card"><b>ההדמיות המהירות שלי</b><div class="muted" style="font-size:12px">נשמרות כאן. אפשר להעביר לפרויקט בכל רגע.</div>
      <div class="picks" style="margin-top:8px">${qs.map(d => `<div class="pk" data-qk="${d.id}" style="width:96px"><img data-qimg="${d.result}" style="width:96px;height:96px;border-radius:12px"><span>${esc(d.style || 'הדמיה')}</span></div>`).join('')}</div></div>` : ''}`;
}
function quickHomeBind(app) {
  const start = async (cam) => { const files = await pickFiles(false, cam); if (!files || !files.length) return; toast('מכין את התמונה…'); quickDesign(await compressImage(files[0])); };
  $('#qkCam').onclick = () => start(true); $('#qkGal').onclick = () => start(false);
  app.querySelectorAll('[data-qimg]').forEach(async im => { im.src = await getImg(im.dataset.qimg) || ''; });
  app.querySelectorAll('[data-qk]').forEach(el => el.onclick = async () => { const d = QK().find(x => x.id === el.dataset.qk); if (d) quickDesign(await getImg(d.base), d); });
}

// base = תמונת החדר (dataURL). saved = הדמיה מהירה שמורה (לצפייה / שמירה לפרויקט)
function quickDesign(base, saved) {
  let style = saved?.style || '', cur = saved || null;
  modal('⚡ עיצוב מהיר', `<div id="qkStage"><img src="${base}" style="width:100%;border-radius:12px;display:block"></div>
    <div id="qkPick"><label style="margin-top:10px">בוחרים סגנון</label><div class="chips" id="qkStyles">${R().styles.map(s => `<span class="chip ${s === style ? 'on' : ''}" style="padding:10px 14px;font-size:15px">${esc(s)}</span>`).join('')}</div>
      <button class="btn full" id="qkGo" style="margin-top:12px;font-size:17px;padding:14px" ${style ? '' : 'disabled'}>✨ להדמיה</button></div>
    <div id="qkOut"></div>`, (b, close) => {
    const out = $('#qkOut', b), pick = $('#qkPick', b), stage = $('#qkStage', b);
    const showResult = async (d) => { cur = d; const res = await getImg(d.result); pick.style.display = 'none'; stage.innerHTML = '<div class="ba-wrap"></div>'; beforeAfter($('.ba-wrap', stage), base, res);
      out.innerHTML = `<div class="muted" style="text-align:center;margin-top:6px">סגנון: ${esc(d.style)} · גוררים את הקו להשוואת לפני / אחרי</div>
        <button class="btn full" id="qkSave" style="margin-top:10px">💾 שמירה לפרויקט</button>
        <div class="grid2" style="margin-top:8px"><button class="btn sec" id="qkAgain">🔄 שוב</button><button class="btn sec" id="qkOther">🎨 סגנון אחר</button></div>
        <div class="grid2" style="margin-top:8px"><button class="btn sec" id="qkShare">📤 שיתוף</button><button class="btn sec" id="qkDel">🗑️ מחיקה</button></div>`;
      $('#qkSave', out).onclick = () => quickSaveDialog(d, base, close);
      $('#qkAgain', out).onclick = () => run();
      $('#qkOther', out).onclick = () => { stage.innerHTML = `<img src="${base}" style="width:100%;border-radius:12px;display:block">`; out.innerHTML = ''; pick.style.display = ''; };
      $('#qkShare', out).onclick = async () => { const bl = await (await fetch(res)).blob(), file = new File([bl], 'הדמיה.jpg', { type: bl.type || 'image/jpeg' });
        if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'הדמיה' }); } catch {} } else { const a = document.createElement('a'); a.href = res; a.download = 'הדמיה.jpg'; a.click(); } };
      $('#qkDel', out).onclick = () => { S.quick = QK().filter(x => x.id !== d.id); save(); close(); render(); };
    };
    const run = async () => {
      if (!(S.settings.apiKey || '').trim()) { out.innerHTML = `<div class="rule orange" style="margin-top:10px"><span class="dot orange"></span><div>כדי ליצור הדמיה צריך מפתח AI (פעם אחת בלבד).</div></div><button class="btn full" id="qkKey" style="margin-top:8px">⚙️ להגדרת המפתח</button>`; $('#qkKey', out).onclick = () => { close(); document.querySelector('#tabs [data-tab="settings"]').click(); }; return; }
      pick.style.display = 'none'; out.innerHTML = `<div class="spinner"></div><div class="muted" style="text-align:center">יוצר הדמיה בסגנון ${esc(style)}… בערך 10–30 שניות</div>`;
      try {
        const sel = { style, keep: false }, ins = 'לעצב מחדש את החדר בסגנון שנבחר: ריהוט, טקסטיל, צבעי קירות, תאורה ואביזרים. לשמור על מבנה החדר, החלונות והדלתות.';
        const prompt = buildPrompt({ cat: '' }, sel, ins, []).split('\n').filter(l => !l.startsWith('Room type:')).join('\n');
        const result = await aiEdit(base, [], prompt);
        const baseId = cur?.base || saved?.base || await putImg(base);
        const d = { id: uid(), base: baseId, result: await putImg(result), style, created: Date.now() };
        QK().unshift(d); if (S.quick.length > 12) S.quick.length = 12; save(); showResult(d); render();
      } catch (e) { pick.style.display = ''; out.innerHTML = `<div class="rule red" style="margin-top:10px"><span class="dot red"></span><div>${esc(e.message)}</div></div>`; }
    };
    $('#qkStyles', b).querySelectorAll('.chip').forEach(c => c.onclick = () => { style = c.textContent; $('#qkStyles', b).querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c)); $('#qkGo', b).disabled = false; $('#qkGo', b).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
    $('#qkGo', b).onclick = run;
    if (saved) showResult(saved);
  });
}
function quickSaveDialog(d, base, closeQuick) {
  modal('💾 שמירה לפרויקט', `<label>לאיזה פרויקט?</label>
    <select id="sp"><option value="">➕ פרויקט חדש</option>${S.projects.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
    <div id="spNew"><label>שם הפרויקט</label><input id="spn" placeholder="למשל: הבית שלי"></div>
    <label>איזה חדר זה?</label><select id="sr">${ROOM_CATS.map(c => `<option value="${c.id}">${c.icon} ${c.name}</option>`).join('')}</select>
    <button class="btn full" id="ok" style="margin-top:12px">שמירה</button>`, (b, close) => {
    $('#sp', b).onchange = e => { $('#spNew', b).style.display = e.target.value ? 'none' : ''; };
    $('#ok', b).onclick = () => {
      let p = S.projects.find(x => x.id === $('#sp', b).value);
      if (!p) { p = { id: uid(), name: $('#spn', b).value.trim() || 'הבית שלי', client: '', address: '', rooms: [], picks: [], created: Date.now(), updated: Date.now() }; S.projects.push(p); }
      const cat = $('#sr', b).value;
      let r = p.rooms.find(x => x.photos.includes(d.base));
      if (!r) { r = { id: uid(), cat, name: catOf(cat).name, L: '', W: '', H: '', photos: [d.base], designs: [], checks: {}, notes: '', elements: [], created: Date.now() }; p.rooms.push(r); }
      r.designs.push({ id: uid(), base: d.base, result: d.result, style: d.style, items: [], instructions: '', note: 'עיצוב מהיר', created: d.created });
      p.updated = Date.now(); S.quick = QK().filter(x => x.id !== d.id); save(); close(); closeQuick && closeQuick();
      toast('נשמר לפרויקט'); go({ tab: 'projects', projectId: p.id, roomId: r.id, roomTab: 'design' });
    };
  });
}
