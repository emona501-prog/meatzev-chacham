// =====================================================================
// 📱 מוצר מצילום מסך: מצלמים את עמוד המוצר באתר → חיתוך התמונה, קריאת הפרטים (מידות, צבע, דגם, מחיר), גזירה נקייה
// =====================================================================
// מידות המוצר כפי שהוא נראה בתמונה (ס"מ): מהשדות המדויקים, ואם אין — מנסים להבין מהטקסט החופשי
function parseDims(str) {
  const s = String(str || '').replace(/,/g, '.'); if (!s.trim()) return {};
  const k = /מ"מ|mm/i.test(s) ? 0.1 : (/\d\s*(מ'|מטר|m\b)/i.test(s) && !/ס"מ|cm/i.test(s)) ? 100 : 1, n = (v) => Math.round(parseFloat(v) * k * 10) / 10;
  const out = {}, g = (re) => { const m = s.match(re); return m ? n(m[m.length - 1]) : null; };
  out.h = g(/(?:גובה|ג׳|H)\s*[:=]?\s*(\d+(?:\.\d+)?)/i); out.w = g(/(?:רוחב|אורך|קוטר|ר׳|W|L|Ø)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
  const m = s.match(/(\d+(?:\.\d+)?)\s*[x×*X\/]\s*(\d+(?:\.\d+)?)(?:\s*[x×*X\/]\s*(\d+(?:\.\d+)?))?/);
  out.d = g(/(?:עומק|ע׳|D)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
  if (m) { if (m[3]) { if (!out.w) out.w = Math.max(n(m[1]), n(m[2])); if (!out.d) out.d = Math.min(n(m[1]), n(m[2])); if (!out.h) out.h = n(m[3]); } else { if (!out.w) out.w = n(m[1]); if (!out.h) out.h = n(m[2]); } }
  if (!out.w) delete out.w; if (!out.h) delete out.h; if (!out.d) delete out.d; return out;
}
function itemSizeCm(it) { const p = parseDims(it?.dims), w = +it?.wcm || p.w || 0, h = +it?.hcm || p.h || 0, d = +it?.dcm || p.d || 0; return { w, h, d }; }

async function aiFromShot(dataURL, onStatus) {
  const cats = R().catCats, h = dataURL.split(',');
  const q = `This is a phone screenshot of an online shop product page (Israeli site, Hebrew or English).
1. Find the MAIN product photo in the screenshot and give its bounding box "box_2d": [y0,x0,y1,x1] normalized 0-1000 — only the product picture itself, without browser bars, menus, buttons, text or thumbnails.
2. Read the product details that are WRITTEN in the screenshot. Never invent a value that is not visible; use "" or 0 when it is not written.
Return ONLY JSON: {"box_2d":[y0,x0,y1,x1],"name":"short Hebrew product name","category":EXACTLY one of ${JSON.stringify(cats)},"subcategory":"" or one of ${JSON.stringify(Object.fromEntries(cats.filter(c => subsOf(c).length).map(c => [c, subsOf(c)])))},"brand":"shop / brand name","model":"SKU or model as written","dims":"size text exactly as written","width_cm":number,"height_cm":number,"depth_cm":number,"color":"Hebrew","material":"Hebrew","price":"as written with currency","note":"one short Hebrew sentence"}
width_cm = the left-to-right size of the product as it appears in the photo, height_cm = its bottom-to-top size (convert mm/m to cm).`;
  const txt = await geminiText([{ text: q }, { inline_data: { mime_type: h[0].match(/data:(.*?);/)?.[1] || 'image/jpeg', data: h[1] } }], true, onStatus, { timeout: 60000 });
  let j = {}; try { j = JSON.parse((txt.match(/\{[\s\S]*\}/) || ['{}'])[0]); } catch {}
  if (!j.name && !Array.isArray(j.box_2d)) throw new Error('לא הצלחתי לקרוא את הצילום');
  return j;
}
// ניחוש מקומי (בלי AI) של אזור תמונת המוצר: הרצועה הגבוהה ביותר של שורות "לא טקסט" מתחת לסרגל העליון
async function guessShotBox(im) {
  const W = 160, H = Math.round(im.height * W / im.width), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(im, 0, 0, W, H);
  const p = x.getImageData(0, 0, W, H).data, row = new Float32Array(H);
  for (let y = 0; y < H; y++) { let n = 0; for (let xx = 0; xx < W; xx++) { const i = (y * W + xx) * 4, mx = Math.max(p[i], p[i + 1], p[i + 2]), mn = Math.min(p[i], p[i + 1], p[i + 2]); if (mx < 215 || mx - mn > 28) n++; } row[y] = n / W; }
  let best = null, s = -1; const top = Math.round(H * 0.07);
  for (let y = top; y <= H; y++) { const on = y < H && row[y] > 0.06; if (on && s < 0) s = y; if (!on && s >= 0) { let gap = 0; for (let k = y; k < Math.min(H, y + Math.round(H * 0.012)); k++) if (row[k] > 0.06) gap = 1; if (gap) continue; if (!best || y - s > best[1] - best[0]) best = [s, y]; s = -1; } }
  if (!best || best[1] - best[0] < H * 0.12) return [0.12, 0.04, 0.6, 0.96];
  let x0 = W, x1 = 0; for (let y = best[0]; y < best[1]; y++) for (let xx = 0; xx < W; xx++) { const i = (y * W + xx) * 4, mx = Math.max(p[i], p[i + 1], p[i + 2]), mn = Math.min(p[i], p[i + 1], p[i + 2]); if (mx < 215 || mx - mn > 28) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; } }
  const pad = 0.015; return [Math.max(0, best[0] / H - pad), Math.max(0, x0 / W - pad), Math.min(1, best[1] / H + pad), Math.min(1, (x1 + 1) / W + pad)];
}
function shotImport(dataURL, link) {
  const ov = document.createElement('div'); ov.id = 'shotv';
  ov.innerHTML = `<style>#shotv{position:fixed;inset:0;z-index:220;background:#14110f;color:#fff;display:flex;flex-direction:column;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}
    #shotv .tb{display:flex;gap:6px;padding:8px;align-items:center}#shotv .st{flex:1;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;touch-action:none;min-height:0}
    #shotv .wr{position:relative;touch-action:none}#shotv .wr img{display:block;max-width:100%;user-select:none;-webkit-user-drag:none;pointer-events:none}
    #shotv .dim{position:absolute;inset:0;pointer-events:none}#shotv .cr{position:absolute;border:2px solid #e2a26f;box-shadow:0 0 0 9999px rgba(0,0,0,.55);touch-action:none;cursor:move}
    #shotv .hh{position:absolute;width:34px;height:34px;border-radius:50%;background:#e2a26f;border:3px solid #fff;touch-action:none}
    #shotv .ft{padding:8px 10px;background:#221c18}#shotv .msg{font-size:13px;color:#d9cfc6;text-align:center;min-height:20px;margin-bottom:6px}</style>
    <div class="tb"><button class="btn sm" id="sX">✕</button><b style="flex:1">📱 מוצר מצילום מסך</b><button class="btn sec sm" id="sAI">🤖 זיהוי</button></div>
    <div class="st"><div class="wr" id="sW"><img id="sI" src="${dataURL}"><div class="cr" id="sC">${['tl', 'tr', 'bl', 'br'].map(k => `<div class="hh" data-h="${k}" style="${k[0] === 't' ? 'top' : 'bottom'}:-17px;${k[1] === 'l' ? 'left' : 'right'}:-17px"></div>`).join('')}</div></div></div>
    <div class="ft"><div class="msg" id="sM">גוררים את המסגרת כך שתקיף רק את תמונת המוצר</div><button class="btn full" id="sOk" style="font-size:17px;padding:13px">✓ זה המוצר — המשך</button></div>`;
  document.body.appendChild(ov);
  const img = ov.querySelector('#sI'), wr = ov.querySelector('#sW'), cr = ov.querySelector('#sC'), msg = ov.querySelector('#sM'), stg = ov.querySelector('.st');
  let box = [0.12, 0.04, 0.6, 0.96], det = null, im0 = null; // [y0,x0,y1,x1] 0..1
  const fit = () => { const k = Math.min(stg.clientWidth / img.naturalWidth, stg.clientHeight / img.naturalHeight); img.style.width = img.naturalWidth * k + 'px'; img.style.height = img.naturalHeight * k + 'px'; draw(); };
  const draw = () => { const W = wr.clientWidth, H = wr.clientHeight; cr.style.left = box[1] * W + 'px'; cr.style.top = box[0] * H + 'px'; cr.style.width = (box[3] - box[1]) * W + 'px'; cr.style.height = (box[2] - box[0]) * H + 'px'; };
  const close = () => ov.remove(); ov.querySelector('#sX').onclick = close;
  let g = null;
  cr.addEventListener('pointerdown', e => { e.preventDefault(); cr.setPointerCapture(e.pointerId); g = { h: e.target.dataset.h || 'mv', x: e.clientX, y: e.clientY, b: [...box] }; });
  cr.addEventListener('pointermove', e => { if (!g) return; const dx = (e.clientX - g.x) / wr.clientWidth, dy = (e.clientY - g.y) / wr.clientHeight, b = [...g.b], m = 0.06;
    if (g.h === 'mv') { const w = b[3] - b[1], h = b[2] - b[0]; b[1] = Math.max(0, Math.min(1 - w, b[1] + dx)); b[0] = Math.max(0, Math.min(1 - h, b[0] + dy)); b[3] = b[1] + w; b[2] = b[0] + h; }
    else { if (g.h[0] === 't') b[0] = Math.max(0, Math.min(b[2] - m, b[0] + dy)); else b[2] = Math.min(1, Math.max(b[0] + m, b[2] + dy)); if (g.h[1] === 'l') b[1] = Math.max(0, Math.min(b[3] - m, b[1] + dx)); else b[3] = Math.min(1, Math.max(b[1] + m, b[3] + dx)); }
    box = b; draw(); });
  const up = () => { g = null; }; cr.addEventListener('pointerup', up); cr.addEventListener('pointercancel', up);
  const runAI = async () => { const bt = ov.querySelector('#sAI');
    if (!(S.settings.apiKey || '').trim()) { msg.textContent = 'בלי מפתח AI: מסמנים את המוצר ידנית, ואת הפרטים מקלידים במסך הבא.'; return; }
    bt.disabled = true; msg.textContent = '🤖 מחפש את המוצר וקורא את הפרטים…';
    try { det = await aiFromShot(dataURL, (m) => msg.textContent = m);
      if (Array.isArray(det.box_2d) && det.box_2d.length === 4) { const b = det.box_2d.map(v => Math.max(0, Math.min(1, v / 1000))); if (b[2] - b[0] > 0.05 && b[3] - b[1] > 0.05) { box = b; draw(); } }
      const bits = [det.name, det.dims || (det.width_cm ? `${det.width_cm}×${det.height_cm || '?'} ס"מ` : ''), det.color, det.price].filter(Boolean);
      msg.innerHTML = bits.length ? '✓ ' + esc(bits.join(' · ')) + '<br><span style="font-size:11px">בודקים שהמסגרת מקיפה רק את המוצר, ואת הפרטים במסך הבא</span>' : 'המוצר סומן — את הפרטים מקלידים במסך הבא';
    } catch (e) { const f = aiFriendly(e); msg.textContent = f.what + ' — מסמנים ידנית ומקלידים את הפרטים במסך הבא.'; }
    bt.disabled = false; };
  ov.querySelector('#sAI').onclick = runAI;
  ov.querySelector('#sOk').onclick = async () => {
    const im = im0 || await loadImg(dataURL), sx = box[1] * im.width, sy = box[0] * im.height, sw = (box[3] - box[1]) * im.width, sh = (box[2] - box[0]) * im.height, k = Math.min(1, 1024 / Math.max(sw, sh));
    const c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = Math.round(sh * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const crop = c.toDataURL('image/jpeg', 0.9), d = det || {};
    close(); V.tab = 'catalog'; render();
    const cat = R().catCats.includes(d.category) ? d.category : (R().catCats.includes('אביזרים ודקורציה') ? 'אביזרים ודקורציה' : '');
    setTimeout(() => itemForm(null, cat, subsOf(cat).includes(d.subcategory) ? d.subcategory : '', { img: crop, link: link || '', name: d.name || '', price: d.price || '', supplier: d.brand || '', model: d.model || '', dims: d.dims || '', color: d.color || '',
      note: [d.material, d.note].filter(Boolean).join(' · '), wcm: +d.width_cm || '', hcm: +d.height_cm || '', dcm: +d.depth_cm || '', shot: true }), 150);
  };
  img.onload = async () => { fit(); im0 = await loadImg(dataURL); try { box = await guessShotBox(im0); draw(); } catch {} if ((S.settings.apiKey || '').trim()) runAI(); };
  if (img.complete && img.naturalWidth) img.onload();
  window.addEventListener('resize', fit, { passive: true });
}
async function shotPick() { const f = await pickFiles(false); if (!f || !f[0]) return; shotImport(await compressImage(f[0], 2200, 0.9), ''); }

// ---------- ✂️ גזירה חכמה במכשיר (בלי AI בענן ובלי מפתח): רשת קטנה שמזהה את האובייקט המרכזי גם על רקע מצולם ----------
// המודל: U²-Net-p (Apache-2.0), רץ בדפדפן דרך onnxruntime-web. נטען רק בפעם הראשונה שצריך אותו.
let _mlP = null;
function mlSession() {
  return _mlP = _mlP || (async () => {
    if (!window.ort) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/ort/ort.wasm.min.js'; s.onload = res; s.onerror = () => rej(new Error('ort')); document.head.appendChild(s); });
    ort.env.wasm.wasmPaths = new URL('vendor/ort/', location.href).href; ort.env.wasm.numThreads = 1;
    return await ort.InferenceSession.create('vendor/ort/u2netp.onnx', { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  })().catch(e => { _mlP = null; throw e; });
}
// האם הרקע של התמונה אחיד ובהיר (אז הגזירה הפשוטה מהקצוות מספיקה ומדויקת יותר)
async function bgIsUniform(src) {
  const im = await loadImg(src), W = 120, H = Math.max(8, Math.round(im.height * W / im.width)), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(im, 0, 0, W, H);
  const p = x.getImageData(0, 0, W, H).data, px = []; for (let i = 0; i < W; i++) { px.push(i, (H - 1) * W + i); } for (let j = 0; j < H; j++) { px.push(j * W, j * W + W - 1); }
  const ch = [0, 1, 2].map(q => px.map(k => p[k * 4 + q]).sort((a, b) => a - b)[px.length >> 1]); if (Math.min(...ch) < 170) return false;
  const ok = px.filter(k => Math.abs(p[k * 4] - ch[0]) < 22 && Math.abs(p[k * 4 + 1] - ch[1]) < 22 && Math.abs(p[k * 4 + 2] - ch[2]) < 22).length; return ok / px.length > 0.88;
}
async function mlCutout(src) {
  const sess = await mlSession(), im = await loadImg(src), N = 320;
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.drawImage(im, 0, 0, N, N);
  const d = x.getImageData(0, 0, N, N).data, f = new Float32Array(3 * N * N), mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225]; let mx = 1; for (let i = 0; i < d.length; i += 4) mx = Math.max(mx, d[i], d[i + 1], d[i + 2]);
  for (let i = 0; i < N * N; i++) for (let q = 0; q < 3; q++) f[q * N * N + i] = (d[i * 4 + q] / mx - mean[q]) / std[q];
  const out = await sess.run({ [sess.inputNames[0]]: new ort.Tensor('float32', f, [1, 3, N, N]) }), m = out[sess.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < N * N; i++) { if (m[i] < lo) lo = m[i]; if (m[i] > hi) hi = m[i]; }
  const mc = document.createElement('canvas'); mc.width = mc.height = N; const mxx = mc.getContext('2d'), md = mxx.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { const v = Math.round((m[i] - lo) / ((hi - lo) || 1) * 255); md.data[i * 4] = md.data[i * 4 + 1] = md.data[i * 4 + 2] = v; md.data[i * 4 + 3] = 255; } mxx.putImageData(md, 0, 0);
  // מגדילים את המסכה לגודל התמונה (החלקה), מחדדים את הקצה ומנקים חלקים קטנים ומנותקים
  const sc = Math.min(1, 1000 / Math.max(im.width, im.height)), W = Math.round(im.width * sc), H = Math.round(im.height * sc);
  const o = document.createElement('canvas'); o.width = W; o.height = H; const ox = o.getContext('2d'); ox.drawImage(im, 0, 0, W, H);
  const big = document.createElement('canvas'); big.width = W; big.height = H; const bx = big.getContext('2d'); bx.imageSmoothingQuality = 'high'; bx.drawImage(mc, 0, 0, W, H);
  const a = bx.getImageData(0, 0, W, H).data, id = ox.getImageData(0, 0, W, H), p = id.data; let cover = 0;
  for (let k = 0; k < W * H; k++) { const v = a[k * 4] / 255, al = v < 0.42 ? 0 : v > 0.62 ? 1 : (v - 0.42) / 0.2; p[k * 4 + 3] = Math.round(al * 255); if (al > 0.5) cover++; }
  if (cover < W * H * 0.02) throw new Error('לא זוהה אובייקט בתמונה');
  { const lab = new Int32Array(W * H), sizes = [0]; let n = 0;
    for (let k = 0; k < W * H; k++) { if (p[k * 4 + 3] < 128 || lab[k]) continue; n++; let cnt = 0; const q = [k]; lab[k] = n; while (q.length) { const v = q.pop(); cnt++; const xx = v % W, yy = (v / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = xx + dx, ny = yy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const u = ny * W + nx; if (!lab[u] && p[u * 4 + 3] >= 128) { lab[u] = n; q.push(u); } } } sizes.push(cnt); }
    const bg = Math.max(...sizes), min = bg * 0.1; if (n > 1) for (let k = 0; k < W * H; k++) if (p[k * 4 + 3] && (!lab[k] ? false : sizes[lab[k]] < min)) p[k * 4 + 3] = 0; }
  ox.putImageData(id, 0, 0);
  let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) if (p[(yy * W + xx) * 4 + 3] > 20) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
  if (x1 <= x0) throw new Error('לא זוהה אובייקט בתמונה');
  const r = document.createElement('canvas'); r.width = x1 - x0 + 1; r.height = y1 - y0 + 1; r.getContext('2d').drawImage(o, -x0, -y0);
  let url = r.toDataURL('image/webp', 0.9); if (!url.startsWith('data:image/webp')) url = r.toDataURL('image/png'); return url;
}
