// PDF-Editor: liest den Text jeder Seite einmal ein und legt ihn als anklickbare Felder über die Seite.
// Gespeichert wird mit pdf-lib: alter Text wird weiß überdeckt, neuer Text darübergesetzt.
import * as pdfjs from './lib/pdf.min.mjs';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('./lib/pdf.worker.min.mjs', import.meta.url).href;

const $ = (id) => document.getElementById(id);
const statusEl = $('status');
const pagesEl = $('pages');
const blocks = [];          // alle Textfelder: { page, x, y, w, fs, orig, text, st, st0, added, el, vp, scale }
let origBytes = null;
let adding = null;          // null | 'text' | 'date'
let dirty = false;
let cur = null;             // zuletzt angeklicktes Feld
let zoom = 1;
const undoStack = [], redoStack = [];
let lastSnap = 0;

const params = new URLSearchParams(location.search);
const src = params.get('src') || '';
$('fname').textContent = 'PDF bearbeiten – ' + decodeURIComponent((src.split('?')[0].split('/').pop() || 'Dokument'));

function setStatus(t) { statusEl.textContent = t || ''; }
const SIZES = [6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72];
$('size').innerHTML = SIZES.map((s) => '<option value="' + s + '">' + s + '</option>').join('');

// ---- Stil eines Feldes
const sameSt = (a, b) => a.fam === b.fam && a.size === b.size && a.bold === b.bold && a.italic === b.italic && a.ul === b.ul && a.color === b.color;
const isChanged = (b) => (b.added ? !!b.text.trim() : (b.text !== b.orig || !sameSt(b.st, b.st0)));

function refresh(b) {
  const el = b.el; if (!el) return;
  const px = b.st.size * b.scale;
  el.style.fontFamily = '"' + b.st.fam + '", Arial, sans-serif';
  el.style.fontSize = px + 'px';
  el.style.fontWeight = b.st.bold ? '700' : '400';
  el.style.fontStyle = b.st.italic ? 'italic' : 'normal';
  el.style.textDecoration = b.st.ul ? 'underline' : 'none';
  el.style.height = (px * 1.2) + 'px';
  const [vx, vy] = b.vp.convertToViewportPoint(b.x, b.y);
  el.style.left = vx + 'px';
  el.style.top = (vy - px * 0.88) + 'px';
  const ch = isChanged(b);
  el.classList.toggle('changed', ch && !b.added);
  el.style.color = (ch || document.activeElement === el) ? b.st.color : 'transparent';
  if (el.textContent !== b.text) el.textContent = b.text;
  el.style.display = (b.added && !b.text.trim() && document.activeElement !== el) ? 'none' : '';
}

function syncControls() {
  const b = cur;
  $('font').value = b ? b.st.fam : 'Arial';
  const nearest = b ? SIZES.reduce((p, s) => (Math.abs(s - b.st.size) < Math.abs(p - b.st.size) ? s : p), SIZES[0]) : 12;
  $('size').value = String(nearest);
  $('bold').classList.toggle('on', !!(b && b.st.bold));
  $('italic').classList.toggle('on', !!(b && b.st.italic));
  $('ul').classList.toggle('on', !!(b && b.st.ul));
  const c = b ? b.st.color : '#000000';
  $('color').value = c; document.querySelector('.colorbtn').style.setProperty('--c', c);
  $('undo').disabled = !undoStack.length;
  $('redo').disabled = !redoStack.length;
}

// ---- Rückgängig / Wiederholen
function snapshot() { return blocks.map((b) => ({ b, text: b.text, st: { ...b.st } })); }
function pushUndo() { undoStack.push(snapshot()); if (undoStack.length > 200) undoStack.shift(); redoStack.length = 0; lastSnap = Date.now(); syncControls(); }
function applySnap(s) {
  const inSnap = new Set(s.map((e) => e.b));
  for (const e of s) { e.b.text = e.text; e.b.st = { ...e.st }; refresh(e.b); }
  for (const b of blocks) if (!inSnap.has(b)) { b.text = ''; refresh(b); }
  dirty = true; syncControls();
}
function undo() { if (!undoStack.length) return; redoStack.push(snapshot()); applySnap(undoStack.pop()); }
function redo() { if (!redoStack.length) return; undoStack.push(snapshot()); applySnap(redoStack.pop()); }
$('undo').addEventListener('click', undo);
$('redo').addEventListener('click', redo);

// ---- Text einer Seite zu Zeilen-Feldern zusammenfassen
function groupItems(items, styles) {
  const out = [];
  let cur2 = null;
  for (const it of items) {
    if (!it.str || (!it.str.trim() && !cur2)) continue;
    const fs = Math.hypot(it.transform[2], it.transform[3]) || it.height || 10;
    const x = it.transform[4], y = it.transform[5];
    if (cur2 && Math.abs(cur2.y - y) < fs * 0.3 && x >= cur2.x - 1 && x <= cur2.x + cur2.w + fs * 0.9) {
      const gap = x - (cur2.x + cur2.w);
      if (gap > fs * 0.15 && !/\s$/.test(cur2.orig) && !/^\s/.test(it.str)) cur2.orig += ' ';
      cur2.orig += it.str;
      cur2.w = Math.max(cur2.w, x + it.width - cur2.x);
      cur2.fs = Math.max(cur2.fs, fs);
    } else {
      const ff = (styles && styles[it.fontName] && styles[it.fontName].fontFamily) || '';
      const fam = /mono/i.test(ff) ? 'Courier New' : (/(^|[^-])serif/i.test(ff) && !/sans/i.test(ff) ? 'Times New Roman' : 'Arial');
      cur2 = { x, y, w: it.width, fs, orig: it.str, fam };
      out.push(cur2);
    }
  }
  return out.filter((b) => b.orig.trim());
}

function makeBlockEl(b) {
  const el = document.createElement('div');
  el.className = 'blk' + (b.added ? ' added' : '');
  el.contentEditable = 'plaintext-only';
  el.spellcheck = false;
  el.style.minWidth = Math.max(b.w * b.scale, 8) + 'px';
  el.addEventListener('focus', () => { cur = b; refresh(b); syncControls(); });
  el.addEventListener('beforeinput', () => { if (Date.now() - lastSnap > 700) pushUndo(); });
  el.addEventListener('input', () => { b.text = el.textContent.replace(/\n/g, ' '); dirty = true; refresh(b); });
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } });
  el.addEventListener('blur', () => refresh(b));
  b.el = el;
  refresh(b);
  return el;
}

async function renderPage(pdf, n, width) {
  const page = await pdf.getPage(n);
  const vp1 = page.getViewport({ scale: 1 });
  const scale = width / vp1.width;
  const vp = page.getViewport({ scale });
  const wrap = document.createElement('div');
  wrap.className = 'pg edit';
  wrap.style.width = vp.width + 'px';
  wrap.style.height = vp.height + 'px';
  const canvas = document.createElement('canvas');
  const dpr = Math.max(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.floor(vp.width * dpr);
  canvas.height = Math.floor(vp.height * dpr);
  canvas.style.width = vp.width + 'px';
  canvas.style.height = vp.height + 'px';
  wrap.append(canvas);
  pagesEl.append(wrap);
  await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp, transform: [dpr, 0, 0, dpr, 0, 0] }).promise;

  const tc = await page.getTextContent();
  const lines = groupItems(tc.items, tc.styles);
  if (!lines.length) {
    const note = document.createElement('div');
    note.className = 'noscan';
    note.textContent = 'Auf dieser Seite gibt es keinen auswählbaren Text (vermutlich ein Scan oder ein Bild). Texterkennung ist noch nicht eingebaut. Mit „Text hinzufügen“ kannst du aber Text darüber setzen.';
    wrap.append(note);
  }
  const rotated = vp.rotation % 360 !== 0;
  for (const l of lines) {
    const st = { fam: l.fam, size: Math.round(l.fs * 10) / 10, bold: false, italic: false, ul: false, color: '#000000' };
    const b = { page: n - 1, x: l.x, y: l.y, w: l.w, fs: l.fs, orig: l.orig, text: l.orig, st, st0: { ...st }, added: false, el: null, vp, scale };
    blocks.push(b);
    if (!rotated) wrap.append(makeBlockEl(b));
  }
  if (rotated) setStatus('Eine Seite ist gedreht und kann nicht bearbeitet werden.');

  wrap.addEventListener('mousedown', (e) => {
    if (!adding || e.target.closest('.blk')) return;
    e.preventDefault();
    const r = wrap.getBoundingClientRect();
    const k = r.width / wrap.offsetWidth || 1;
    const [px, py] = vp.convertToPdfPoint((e.clientX - r.left) / k, (e.clientY - r.top) / k);
    pushUndo();
    const size = cur ? cur.st.size : 12;
    const st = { fam: cur ? cur.st.fam : 'Arial', size, bold: cur ? cur.st.bold : false, italic: cur ? cur.st.italic : false, ul: cur ? cur.st.ul : false, color: cur ? cur.st.color : '#000000' };
    const date = adding === 'date' ? new Date().toLocaleDateString('de-DE') : '';
    const b = { page: n - 1, x: px, y: py, w: 40, fs: size, orig: '', text: date, st, st0: { ...st }, added: true, el: null, vp, scale };
    blocks.push(b);
    wrap.append(makeBlockEl(b));
    setAdding(null);
    b.el.focus();
    dirty = true;
  });
  return page;
}

function setAdding(mode) {
  adding = mode;
  $('addtext').classList.toggle('on', mode === 'text');
  $('adddate').classList.toggle('on', mode === 'date');
  document.querySelectorAll('.pg').forEach((p) => p.classList.toggle('adding', !!mode));
}
$('addtext').addEventListener('click', () => setAdding(adding === 'text' ? null : 'text'));
$('adddate').addEventListener('click', () => setAdding(adding === 'date' ? null : 'date'));

// ---- Menüleiste
document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === t));
  document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('on', p.id === 'p-' + t.dataset.tab));
}));
// Knöpfe nehmen dem Textfeld den Fokus nicht weg
document.querySelectorAll('#ribbon button, #tabs button, .colorbtn').forEach((b) => b.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }));

function applyStyle(fn) {
  if (!cur) { setStatus('Klicke zuerst auf einen Text.'); return; }
  setStatus('');
  pushUndo();
  fn(cur.st);
  dirty = true; refresh(cur); syncControls();
}
$('font').addEventListener('change', () => { const v = $('font').value; applyStyle((s) => { s.fam = v; }); });
$('size').addEventListener('change', () => { const v = Number($('size').value); applyStyle((s) => { s.size = v; }); });
$('grow').addEventListener('click', () => applyStyle((s) => { s.size = Math.min(144, Math.round((s.size + (s.size < 20 ? 1 : 2)) * 10) / 10); }));
$('shrink').addEventListener('click', () => applyStyle((s) => { s.size = Math.max(4, Math.round((s.size - (s.size <= 20 ? 1 : 2)) * 10) / 10); }));
$('bold').addEventListener('click', () => applyStyle((s) => { s.bold = !s.bold; }));
$('italic').addEventListener('click', () => applyStyle((s) => { s.italic = !s.italic; }));
$('ul').addEventListener('click', () => applyStyle((s) => { s.ul = !s.ul; }));
$('color').addEventListener('input', () => { const v = $('color').value; applyStyle((s) => { s.color = v; }); });
$('delline').addEventListener('click', () => {
  if (!cur) { setStatus('Klicke zuerst auf einen Text.'); return; }
  pushUndo(); cur.text = ''; dirty = true; refresh(cur); syncControls();
});

function setZoom(z) {
  zoom = Math.min(2.5, Math.max(0.4, Math.round(z * 100) / 100));
  pagesEl.style.zoom = String(zoom);
  $('zoomtxt').textContent = Math.round(zoom * 100) + ' %';
}
$('zoomin').addEventListener('click', () => setZoom(zoom + 0.15));
$('zoomout').addEventListener('click', () => setZoom(zoom - 0.15));
$('zoomreset').addEventListener('click', () => setZoom(1));

document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = e.key.toLowerCase();
  if (k === 'z') { e.preventDefault(); undo(); }
  else if (k === 'y') { e.preventDefault(); redo(); }
  else if (k === 's') { e.preventDefault(); save(); }
  else if (cur && (k === 'b' || k === 'i' || k === 'u')) { e.preventDefault(); $(k === 'b' ? 'bold' : k === 'i' ? 'italic' : 'ul').click(); }
});

// ---- Speichern
const STD = { Arial: 'Helvetica', 'Times New Roman': 'TimesRoman', 'Courier New': 'Courier', Calibri: 'Helvetica', Verdana: 'Helvetica', Georgia: 'TimesRoman' };
function pdfSafe(str) { return String(str).replace(/[^ -~ -ÿ€–—‘’“”•…]/g, '?'); }
function stdFontName(st) {
  const base = STD[st.fam] || 'Helvetica';
  const b = st.bold, i = st.italic;
  if (base === 'TimesRoman') return b ? (i ? 'TimesRomanBoldItalic' : 'TimesRomanBold') : (i ? 'TimesRomanItalic' : 'TimesRoman');
  if (base === 'Courier') return b ? (i ? 'CourierBoldOblique' : 'CourierBold') : (i ? 'CourierOblique' : 'Courier');
  return b ? (i ? 'HelveticaBoldOblique' : 'HelveticaBold') : (i ? 'HelveticaOblique' : 'Helvetica');
}
function hexToRgb(rgb, h) { const n = parseInt(String(h || '#000000').slice(1), 16) || 0; return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); }

async function save() {
  const changed = blocks.filter(isChanged);
  if (!changed.length) { setStatus('Es gibt noch keine Änderungen zum Speichern.'); return; }
  setStatus('Speichere …');
  try {
    const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
    const doc = await PDFDocument.load(origBytes.slice(), { ignoreEncryption: false });
    doc.registerFontkit(window.fontkit);
    const fonts = new Map();   // Schlüssel -> { font, unicode }
    async function fontFor(st) {
      const key = [st.fam, st.bold ? 1 : 0, st.italic ? 1 : 0].join('|');
      if (fonts.has(key)) return fonts.get(key);
      let entry = null;
      try {
        const fb = await window.app.call('pdf:font', { fam: st.fam, bold: !!st.bold, italic: !!st.italic });
        if (fb) entry = { font: await doc.embedFont(new Uint8Array(fb), { subset: true }), unicode: true };
      } catch (e) { entry = null; }
      if (!entry) entry = { font: await doc.embedFont(StandardFonts[stdFontName(st)]), unicode: false };
      fonts.set(key, entry);
      return entry;
    }
    for (const b of changed) {
      const page = doc.getPage(b.page);
      const { font, unicode } = await fontFor(b.st);
      const text = unicode ? b.text : pdfSafe(b.text);
      const size = b.st.size;
      const nw = text ? font.widthOfTextAtSize(text, size) : 0;
      if (!b.added) {
        page.drawRectangle({ x: b.x - 1.5, y: b.y - b.fs * 0.3, width: Math.max(b.w, nw) + 3, height: b.fs * 1.45, color: rgb(1, 1, 1) });
      }
      if (text.trim()) {
        const col = hexToRgb(rgb, b.st.color);
        page.drawText(text, { x: b.x, y: b.y, size, font, color: col });
        if (b.st.ul) page.drawLine({ start: { x: b.x, y: b.y - size * 0.12 }, end: { x: b.x + nw, y: b.y - size * 0.12 }, thickness: Math.max(0.5, size / 16), color: col });
      }
    }
    const out = await doc.save();
    const name = decodeURIComponent((src.split('?')[0].split('/').pop() || 'dokument.pdf')).replace(/\.pdf$/i, '') + ' (bearbeitet).pdf';
    const res = await window.app.call('pdf:save', out, name);
    if (res) { dirty = false; setStatus('Gespeichert: ' + res); } else setStatus('');
  } catch (e) {
    setStatus('Speichern ist fehlgeschlagen: ' + (e && e.message ? e.message : e));
  }
}
$('save').addEventListener('click', save);
window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

// ---- Start
(async () => {
  try {
    syncControls();
    const raw = await window.app.call('pdf:load', src);
    origBytes = new Uint8Array(raw);
    const pdf = await pdfjs.getDocument({ data: origBytes.slice(), isEvalSupported: false }).promise;
    const width = Math.min(Math.max(window.innerWidth - 80, 400), 980);
    for (let n = 1; n <= pdf.numPages; n++) {
      setStatus('Seite ' + n + ' von ' + pdf.numPages + ' wird gelesen …');
      await renderPage(pdf, n, width);
    }
    setStatus(statusEl.textContent.startsWith('Eine Seite') ? statusEl.textContent : '');
    window.__pdfEditorReady = true;
    window.__pdfBlocks = blocks;
  } catch (e) {
    setStatus('Die PDF konnte nicht geöffnet werden: ' + (e && e.message ? e.message : e));
  }
})();
