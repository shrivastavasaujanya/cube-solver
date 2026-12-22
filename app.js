{
const $ = id => document.getElementById(id), K = makeCube(), KEY = 'cube-solver-1';
// Face order everywhere: U R F D L B = white red green yellow orange blue.
const HEX = ['#f8f8f4', '#d0142c', '#0a9a4a', '#ffd90f', '#ff7a12', '#1557c0'], NAME = ['white', 'red', 'green', 'yellow', 'orange', 'blue'];
const ORDER = [2, 1, 5, 4, 0, 3], Q = Math.PI / 2;
const POSE = { 2: [-.3, .32], 1: [-Q - .3, .32], 5: [-2 * Q - .3, .32], 4: [-3 * Q - .3, .32], 0: [-.12, 1.12], 3: [-.12, -1.12] };
const TOP = { 0: 'blue', 3: 'green' }, topOf = f => TOP[f] || 'white';
const cap = s => s[0].toUpperCase() + s.slice(1), blankCube = () => Array.from({ length: 54 }, (_, i) => i % 9 === 4 ? (i - 4) / 9 : -1);
const fresh = () => ({ stage: 'scan', rgb: Array(6).fill(null), thumb: Array(6).fill(null), rot: Array(6).fill(0), f: null, warn: [], note: '', moves: null, start: null, step: 0 });
let S = fresh(), colour = 0, undo = [], playing = false, busy = false, slot = null, solving = false;
const view = makeView($('cube'), HEX, '#77756a');
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} window.claude?.hot?.snapshot?.(() => S); };
const nextSlot = () => slot ?? ORDER.find(f => !S.rgb[f]);

// ---------- drawing the page ----------
function render() {
  for (const s of ['scan', 'check', 'solve']) { $(s).hidden = S.stage !== s; S.stage === s ? $('t-' + s).setAttribute('aria-current', 'step') : $('t-' + s).removeAttribute('aria-current'); }
  $('t-check').disabled = !S.f; $('t-solve').disabled = !S.moves;
  document.body.classList.toggle('solving', S.stage === 'solve');
  ({ scan: renderScan, check: renderCheck, solve: renderSolve })[S.stage]();
  save();
}
function renderScan() {
  const f = nextSlot(), side = f === undefined ? null : f;
  $('ask').textContent = side === null ? 'All six sides are in' : `Photograph the ${NAME[side]} side`;
  $('how').textContent = side === null ? 'Tap any side to retake it, or check the colours.' : `Point the ${NAME[side]} centre at the camera with the ${topOf(side)} centre's side at the top, as the cube here shows. Fill most of the frame and avoid glare.`;
  $('hold').textContent = side === null ? '' : `${cap(NAME[side])} centre facing you, ${topOf(side)} side on top`;
  $('shots').innerHTML = ORDER.map(k => `<button class="shot ${S.rgb[k] ? 'done' : ''} ${k === side ? 'next' : ''}" data-k="${k}" style="--c:${HEX[k]}" aria-label="${S.rgb[k] ? 'Retake' : 'Select'} ${NAME[k]} side"><b></b><small>${cap(NAME[k])}${S.rgb[k] ? ', done' : ''}</small></button>`).join('');
  $('shots').querySelectorAll('button').forEach(b => { const t = S.thumb[b.dataset.k]; if (t) b.firstChild.style.backgroundImage = `url("${t}")`; });
  view.arrow(null); view.set(blankCube().map((v, i) => { const r = S.rgb[Math.floor(i / 9)]; return v < 0 && r ? VISION.nearest(r[i % 9]) : v; }));
  if (side !== null) view.look(...POSE[side]);
}
function problem(p) {
  if (p.error === 'count') {
    const left = S.f.filter(v => v < 0).length; if (left) return `${left} stickers still need a colour.`;
    return 'Each colour must appear 9 times. ' + p.counts.map((n, i) => n > 9 ? `${cap(NAME[i])} has ${n - 9} too many.` : n < 9 ? `${cap(NAME[i])} is ${9 - n} short.` : '').filter(Boolean).join(' ');
  }
  if (p.error === 'piece') return 'The outlined pieces have colours that never sit together on a real cube. Check them.';
  if (p.error === 'duplicate') return 'The outlined pieces appear twice. One of them has a wrong colour.';
  return 'No sequence of turns leads to these colours. Check for a wrong sticker; if everything matches, a corner or edge on the cube has been twisted or put back wrongly.';
}
function renderCheck() {
  const p = K.parse(S.f), full = !S.f.includes(-1), warn = new Set([...S.warn, ...(p.ok || !full ? [] : p.cells)]);
  $('checkmsg').textContent = [S.note, p.ok ? (S.note ? '' : 'These colours make a solvable cube.') : problem(p)].filter(Boolean).join(' ');
  $('palette').innerHTML = NAME.map((n, i) => `<button data-c="${i}" aria-pressed="${i === colour}" aria-label="${n}" title="${cap(n)}" style="--c:${HEX[i]};--t:${i === 0 || i === 3 || i === 4 ? '#17150a' : '#fff'}">${S.f.filter(v => v === i).length}</button>`).join('') + '<small>Each should reach 9</small>';
  $('faces').innerHTML = ORDER.map(k => `<div><div class="face">${S.f.slice(k * 9, k * 9 + 9).map((v, i) => `<button data-i="${k * 9 + i}" ${i === 4 ? 'disabled' : ''} class="${warn.has(k * 9 + i) ? 'warn' : ''}" style="--c:${v < 0 ? '#77756a' : HEX[v]}" aria-label="${cap(NAME[k])} side, row ${Math.floor(i / 3) + 1}, column ${i % 3 + 1}: ${v < 0 ? 'empty' : NAME[v]}"></button>`).join('')}</div><div class="cap"><small>${cap(NAME[k])} side, ${topOf(k)} on top</small></div></div>`).join('');
  $('faces').querySelectorAll('.cap').forEach((c, n) => { const k = ORDER[n]; if (S.thumb[k]) { const im = new Image(); im.src = S.thumb[k]; im.alt = `Your photo of the ${NAME[k]} side`; im.style.transform = `rotate(${S.rot[k] * 90}deg)`; c.prepend(im); } });
  $('undo').disabled = !undo.length; $('solvebtn').disabled = !full || solving; $('solvebtn').textContent = solving ? 'Finding a solution' : p.ok || !full ? 'Solve my cube' : 'Find the mistake';
  $('hold').textContent = 'Drag the cube to see every side';
  view.arrow(null); view.set(S.f);
}
const WORDS = {
  U: ['Turn the top layer to the left', 'Turn the top layer to the right', 'Turn the top layer halfway round'],
  D: ['Turn the bottom layer to the right', 'Turn the bottom layer to the left', 'Turn the bottom layer halfway round'],
  R: ['Turn the right side up, away from you', 'Turn the right side down, toward you', 'Turn the right side halfway round'],
  L: ['Turn the left side down, toward you', 'Turn the left side up, away from you', 'Turn the left side halfway round'],
  F: ['Turn the front clockwise', 'Turn the front counterclockwise', 'Turn the front halfway round'],
  B: ['Turn the back layer counterclockwise, as seen from the front', 'Turn the back layer clockwise, as seen from the front', 'Turn the back layer halfway round'],
};
const words = m => WORDS[m[0]][m[1] === "'" ? 1 : m[1] === '2' ? 2 : 0], show = m => m.replace("'", '’');
const stateAt = n => S.moves.slice(0, n).reduce(GEO.apply, S.start);
function renderSolve() {
  const n = S.moves.length, m = S.moves[S.step];
  $('count').textContent = !n ? 'No turns needed' : m ? `Turn ${S.step + 1} of ${n}` : `Done in ${n} turns`;
  $('sym').hidden = !m; $('sym').textContent = m ? show(m) : ''; $('text').textContent = m ? words(m) : n ? 'Your cube is solved.' : 'This cube is already solved.';
  $('bar').firstChild.style.width = (n ? S.step / n * 100 : 100) + '%';
  $('moves').innerHTML = S.moves.map((x, i) => `<li><button data-s="${i}" class="${i < S.step ? 'past' : ''}" ${i === S.step ? 'aria-current="step"' : ''} aria-label="Go to turn ${i + 1}: ${words(x)}">${show(x)}</button></li>`).join('');
  $('prev').disabled = !S.step; $('next').disabled = $('play').disabled = !m; $('play').textContent = playing ? 'Pause' : 'Play';
  $('hold').textContent = m ? 'Keep green facing you and white on top' : '';
  view.set(stateAt(S.step)); view.arrow(m && !playing ? m : null);
}

// ---------- solution player ----------
const home = () => view.look(-.62, .52);
function go(dir) {
  if (busy) return; const m = dir > 0 ? S.moves[S.step] : S.moves[S.step - 1]; if (!m) return;
  busy = true; const token = S.moves;
  view.turn(dir > 0 ? m : GEO.invert(m), +$('speed').value, () => {
    busy = false; if (S.moves !== token || S.stage !== 'solve') return;
    S.step += dir; if (S.step >= S.moves.length) playing = false;
    renderSolve(); save(); if (playing) setTimeout(() => playing && go(1), +$('speed').value * .5);
  });
}
const stopPlay = () => { playing = false; };
$('next').onclick = () => { stopPlay(); go(1); }; $('prev').onclick = () => { stopPlay(); go(-1); };
$('play').onclick = () => { playing = !playing; if (!busy) renderSolve(); else $('play').textContent = playing ? 'Pause' : 'Play'; if (playing) { home(); go(1); } };
$('moves').onclick = e => { const b = e.target.closest('button'); if (!b) return; stopPlay(); busy = false; S.step = +b.dataset.s; renderSolve(); save(); };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(S.moves.join(' ')); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Copy was blocked'; } setTimeout(() => { $('copy').textContent = 'Copy all turns'; }, 1600); };
addEventListener('keydown', e => { if (S.stage !== 'solve' || /SELECT|INPUT/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; if (e.key === 'ArrowRight') $('next').click(); if (e.key === 'ArrowLeft') $('prev').click(); });

// ---------- solving (in a worker so the page stays smooth) ----------
function solveInWorker(cube) {
  return new Promise(ok => {
    const local = () => setTimeout(() => ok(K.solve(cube, 600)), 30);
    try {
      const url = URL.createObjectURL(new Blob([`const K=(${makeCube})();onmessage=e=>postMessage(K.solve(e.data,1500))`], { type: 'text/javascript' })), w = new Worker(url);
      w.onmessage = e => { w.terminate(); URL.revokeObjectURL(url); ok(e.data); }; w.onerror = () => { w.terminate(); local(); }; w.postMessage(cube);
    } catch { local(); }
  });
}
async function solveNow() {
  const p = K.parse(S.f);
  if (!p.ok) {
    if (!S.f.includes(-1) && !repair(null)) S.note = S.f.some((_, i) => i < 6 && S.f.filter(v => v === i).length !== 9) ? '' : 'I could not find a single fix.';
    return render();
  }
  solving = true; render(); const f = S.f, moves = await solveInWorker(p.cube); solving = false;
  if (S.f !== f) return render();
  Object.assign(S, { moves, start: f.slice(), step: 0, stage: 'solve' }); busy = playing = false; home(); render(); scrollTo(0, 0);
}
function repair(margins) {
  const r = K.reconcile(S.f, margins); if (!r) return false; if (!r.note) return true;
  S.f = r.f; S.warn = r.cells;
  if (r.turns) S.rot = S.rot.map((q, i) => (q + r.turns[i]) % 4);
  if (r.swap) { const [a, b] = r.swap; for (const k of ['thumb', 'rgb', 'rot']) [S[k][a], S[k][b]] = [S[k][b], S[k][a]]; }
  const list = r.sides.map(i => NAME[i]).join(', ');
  S.note = { turned: `I rotated these sides to make the pieces fit: ${list}. Compare them with your cube.`, 'turned-unsure': `I rotated these sides: ${list}. Other rotations fit too, so compare each side with your cube.`, swapped: r.swap && `The ${NAME[r.swap[0]]} and ${NAME[r.swap[1]]} photos looked swapped, so I switched them back.`, recoloured: 'Two similar colours looked mixed up. I switched the outlined stickers; check them against your cube.' }[r.note] || '';
  return true;
}
function finishScan() {
  const { faces, margins } = VISION.classify(S.rgb.flat()); undo = [];
  Object.assign(S, { f: faces, warn: [], note: '', rot: Array(6).fill(0), moves: null, stage: 'check' });
  repair(margins); home(); render(); scrollTo(0, 0);
}

// ---------- photos ----------
const shrink = (src, w, h, max) => { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d', { willReadFrequently: true }).drawImage(src, 0, 0, c.width, c.height); return c; };
const pixels = c => c.getContext('2d').getImageData(0, 0, c.width, c.height);
async function open(file) {
  const url = URL.createObjectURL(file), im = new Image();
  try { await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = url; }); return shrink(im, im.naturalWidth, im.naturalHeight, 1000); } finally { URL.revokeObjectURL(url); }
}
function locate(c) {
  const s = shrink(c, c.width, c.height, 320), q = VISION.detect(pixels(s)), k = c.width / s.width; if (q) return { q: q.map(p => p.map(x => x * k)), sure: true };
  const r = Math.min(c.width, c.height) * .33, x = c.width / 2, y = c.height / 2; return { q: [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], sure: false };
}
function store(k, c, q) {
  const img = pixels(c), at = VISION.mapper(q), t = document.createElement('canvas'); t.width = t.height = 120;
  const x = t.getContext('2d'), o = x.createImageData(120, 120);
  for (let j = 0; j < 120; j++) for (let i = 0; i < 120; i++) { const [a, b] = at(i / 119, j / 119).map(Math.round), s = (Math.min(img.height - 1, Math.max(0, b)) * img.width + Math.min(img.width - 1, Math.max(0, a))) * 4, d = (j * 120 + i) * 4; for (let n = 0; n < 3; n++) o.data[d + n] = img.data[s + n]; o.data[d + 3] = 255; }
  x.putImageData(o, 0, 0); S.rgb[k] = VISION.sample(img, q); S.thumb[k] = t.toDataURL('image/jpeg', .8);
}
// Shows the photo with a draggable grid; resolves to the corners, or null to try another.
function adjust(c, { q, sure }, title, want) {
  return new Promise(done => {
    const d = $('adjust'), el = $('pic'), x = el.getContext('2d'), img = pixels(c); let hold = -1, over = false;
    const mid = VISION.nearest(VISION.sample(img, q)[4]);
    $('adj').textContent = title; $('adjtext').textContent = sure ? want !== undefined && mid !== want ? `This centre looks ${NAME[mid]}, but I need the ${NAME[want]} side. Use it only if the centre really is ${NAME[want]}.` : 'Found your cube. If the grid is off, drag its corners.' : 'I could not find the cube. Drag the four corners onto the corners of the face.';
    el.width = c.width; el.height = c.height;
    const draw = () => {
      const u = c.width / (el.clientWidth || c.width), at = VISION.mapper(q); x.drawImage(c, 0, 0);
      const line = (a, b) => { x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); };
      for (const [w, col] of [[5, '#fff'], [2.5, '#e5128c']]) { x.lineWidth = w * u; x.strokeStyle = col; for (let i = 0; i < 4; i++) { line(at(i / 3, 0), at(i / 3, 1)); line(at(0, i / 3), at(1, i / 3)); } }
      VISION.sample(img, q).forEach((rgb, i) => { x.beginPath(); x.arc(...at((i % 3 + .5) / 3, (Math.floor(i / 3) + .5) / 3), 11 * u, 0, 7); x.fillStyle = HEX[VISION.nearest(rgb)]; x.fill(); x.lineWidth = 2.5 * u; x.strokeStyle = '#1d1d21'; x.stroke(); });
      q.forEach(p => { x.beginPath(); x.arc(...p, 13 * u, 0, 7); x.fillStyle = '#e5128c'; x.fill(); x.lineWidth = 3 * u; x.strokeStyle = '#fff'; x.stroke(); });
    };
    const pos = e => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
    el.onpointerdown = e => { const p = pos(e); hold = q.map((a, i) => [Math.hypot(a[0] - p[0], a[1] - p[1]), i]).sort((a, b) => a[0] - b[0])[0][1]; el.setPointerCapture(e.pointerId); };
    el.onpointermove = e => { if (hold < 0) return; const p = pos(e); q[hold] = [Math.max(0, Math.min(c.width, p[0])), Math.max(0, Math.min(c.height, p[1]))]; draw(); };
    el.onpointerup = el.onpointercancel = () => { hold = -1; };
    // Settle on the tap itself: a dialog's close event can arrive after the next photo has opened.
    const finish = v => { if (over) return; over = true; if (d.open) d.close(); done(v); };
    $('usepic').onclick = () => finish(q); $('redo').onclick = () => finish(null);
    d.onclose = () => { if (!d.open) finish(null); }; d.showModal(); draw();
  });
}
const say = t => { $('scanmsg').textContent = t; };
// Saves one photo; returns false if the person rejected it.
async function take(c, k) {
  const q = await adjust(c, locate(c), `${cap(NAME[k])} side`, k); if (!q) return false;
  store(k, c, q); slot = null; S.moves = null; return true;
}
const after = () => nextSlot() === undefined ? finishScan() : render();
$('pick').onchange = async e => {
  const files = [...e.target.files].slice(0, 6); e.target.value = ''; if (!files.length) return; say('');
  const shots = [];
  for (const f of files) { try { shots.push(await open(f)); } catch { say('One file could not be opened as a photo. Try a JPEG or PNG.'); } }
  if (files.length === 1) { if (shots[0] && await take(shots[0], nextSlot() ?? 2)) after(); return; }
  const kept = [];
  for (const c of shots) { const l = locate(c), q = l.sure ? l.q : await adjust(c, l, 'Line up the grid'); if (q) kept.push({ c, q }); }
  if (!kept.length) return;
  // Several at once: the centre colour says which side each photo shows.
  const empty = Array(6 - kept.length).fill([128, 128, 128]);
  const sides = kept.length === 6 ? VISION.sidesOf(kept.map(s => VISION.sample(pixels(s.c), s.q)[4])) : bestSides(kept.map(s => VISION.sample(pixels(s.c), s.q)[4]).concat(empty));
  kept.forEach((s, i) => store(sides[i], s.c, s.q)); slot = null; S.moves = null; after();
};
// Fewer than six photos: strongest colours claim their side first.
function bestSides(list) { const used = new Set(), out = []; list.forEach((c, i) => { let k = VISION.nearest(c); if (used.has(k)) k = ORDER.find(f => !used.has(f)); used.add(k); out[i] = k; }); return out; }

let stream = null;
const camOff = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; if ($('camera').open) $('camera').close(); };
async function camOn() {
  say('');
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } } }); }
  catch { $('live').hidden = true; return say('The live camera is not available here. Use “Take or choose photo” instead.'); }
  $('cam').srcObject = stream; camText(); $('camera').showModal();
}
const camText = () => { const k = nextSlot() ?? 2; $('camh').textContent = `${cap(NAME[k])} side`; $('camp').textContent = `Fit it in the square with ${topOf(k)} on top.`; };
$('live').hidden = !navigator.mediaDevices?.getUserMedia; $('live').onclick = camOn; $('camoff').onclick = camOff; $('camera').onclose = () => { if (!$('camera').open) camOff(); };
$('snap').onclick = async () => {
  const v = $('cam'); if (!v.videoWidth) return;
  if (await take(shrink(v, v.videoWidth, v.videoHeight, 1000), nextSlot() ?? 2)) { if (nextSlot() === undefined) { camOff(); return finishScan(); } render(); camText(); }
};

// ---------- buttons ----------
$('shots').onclick = e => { const b = e.target.closest('button'); if (b) { slot = +b.dataset.k; render(); } };
$('palette').onclick = e => { const b = e.target.closest('button'); if (b) { colour = +b.dataset.c; renderCheck(); } };
$('faces').onclick = e => { const b = e.target.closest('button'); if (!b || solving) return; const i = +b.dataset.i; undo.push(S.f); S.f = S.f.slice(); S.f[i] = colour; S.warn = []; S.note = ''; S.moves = null; render(); document.querySelector(`[data-i="${i}"]`)?.focus(); };
$('undo').onclick = () => { if (solving) return; S.f = undo.pop(); S.warn = []; S.note = ''; S.moves = null; render(); };
$('solvebtn').onclick = solveNow;
$('hand').onclick = () => { undo = []; Object.assign(S, fresh(), { f: blankCube(), stage: 'check' }); home(); render(); };
$('demo').onclick = () => { undo = []; Object.assign(S, fresh(), { f: K.facelets(K.random()), stage: 'check', note: 'Sample cube, scrambled at random.' }); home(); render(); };
$('clear').onclick = $('again').onclick = () => { stopPlay(); busy = false; undo = []; slot = null; S = fresh(); say(''); render(); scrollTo(0, 0); };
for (const s of ['scan', 'check', 'solve']) $('t-' + s).onclick = () => { stopPlay(); busy = false; S.stage = s; if (s !== 'scan') home(); render(); };

// ---------- start, keeping whatever was in progress ----------
function start(d) {
  if (!d?.stage) { try { d = JSON.parse(localStorage.getItem(KEY)); } catch {} }
  if (d?.stage && Array.isArray(d.rgb)) S = { ...fresh(), ...d };
  if (S.stage !== 'scan') home(); render();
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
