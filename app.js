{
const $ = id => document.getElementById(id), K = makeCube(), KEY = 'cube-solver-1';
// Face order everywhere: U R F D L B = white red green yellow orange blue.
const HEX = ['#f8f8f4', '#d0142c', '#0a9a4a', '#ffd90f', '#ff7a12', '#1557c0'], NAME = ['white', 'red', 'green', 'yellow', 'orange', 'blue'];
const ORDER = [2, 1, 5, 4, 0, 3], Q = Math.PI / 2;
const POSE = { 2: [-.3, .32], 1: [-Q - .3, .32], 5: [-2 * Q - .3, .32], 4: [-3 * Q - .3, .32], 0: [-.12, 1.12], 3: [-.12, -1.12] };
const TOP = { 0: 'blue', 3: 'green' }, topOf = f => TOP[f] || 'white';
const cap = s => s[0].toUpperCase() + s.slice(1), blankCube = () => Array.from({ length: 54 }, (_, i) => i % 9 === 4 ? (i - 4) / 9 : -1);
const fresh = () => ({ stage: 'learn', rgb: Array(6).fill(null), thumb: Array(6).fill(null), rot: Array(6).fill(0), f: null, warn: [], note: '', moves: null, start: null, step: 0, learn: null, mine: null, warm: null, drill: null });
let S = fresh(), colour = 0, undo = [], playing = false, busy = false, slot = null, solving = false;
const view = makeView($('cube'), HEX, '#77756a');
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} window.claude?.hot?.snapshot?.(() => S); };
const nextSlot = () => slot ?? ORDER.find(f => !S.rgb[f]);

// ---------- drawing the page ----------
function render() {
  for (const s of ['scan', 'check', 'solve', 'learn']) { $(s).hidden = S.stage !== s; S.stage === s ? $('t-' + s).setAttribute('aria-current', 'step') : $('t-' + s).removeAttribute('aria-current'); }
  $('t-check').disabled = !S.f; $('t-solve').disabled = !S.moves;
  document.body.classList.toggle('solving', S.stage === 'solve' || S.stage === 'learn' && !!(S.learn || S.warm || S.drill)); document.body.classList.toggle('learning', S.stage === 'learn');
  ({ scan: renderScan, check: renderCheck, solve: renderSolve, learn: renderLearn })[S.stage]();
  save(); awake();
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
  $('undo').disabled = !undo.length; $('solvebtn').disabled = !full || solving; $('teachbtn').hidden = !p.ok && full; $('teachbtn').disabled = !full || solving;
  $('solvebtn').textContent = solving ? 'Finding a solution' : p.ok || !full ? 'Solve my cube' : 'Find the mistake';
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
const home = () => view.look(-.62, .52), keep = () => ({ learn: S.learn, mine: S.mine });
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
$('hand').onclick = () => { undo = []; Object.assign(S, fresh(), keep(), { f: blankCube(), stage: 'check' }); home(); render(); };
$('demo').onclick = () => { undo = []; Object.assign(S, fresh(), keep(), { f: K.facelets(K.random()), stage: 'check', note: 'Sample cube, scrambled at random.' }); home(); render(); };
$('clear').onclick = $('again').onclick = () => { stopPlay(); busy = false; undo = []; slot = null; S = { ...fresh(), ...keep(), stage: 'scan' }; say(''); render(); scrollTo(0, 0); };
for (const s of ['scan', 'check', 'solve', 'learn']) $('t-' + s).onclick = () => { stopPlay(); quit(); busy = false; S.stage = s; if (s !== 'scan') home(); render(); };

// ---------- learn mode ----------
// S.learn = { base: position when the step began, at: turns shown, tried: turns made in Hint / Let me try, mode, all, stage: practised stage or null,
//   own: on the learner's real cube, help: least independent mode used since the stage's first turn (began), done: stage whose recap is showing }
const T = makeTeacher(GEO), PACE = [['slow', 1000], ['normal', 600], ['fast', 250]];
const RANK = { show: 0, hint: 1, try: 2 }, MODE = ['show', 'hint', 'try'], DID = ['Watched', 'With hints', 'On my own'];
// What the learner has managed so far, kept apart from the cube in progress so Start over never erases it.
const PKEY = 'cube-learn-1'; let P = { warm: false, best: Array(7).fill(-1) };
try { const p = JSON.parse(localStorage.getItem(PKEY)); if (Array.isArray(p?.best) && p.best.length === 7) P = p; } catch {}
P.known ??= {}; // patterns done from memory three times in a row
const keepP = () => { try { localStorage.setItem(PKEY, JSON.stringify(P)); } catch {} };
let pace = 1, auto = 0, seen = null, step = null;
const lesson = (base, stage = null, own = false, mode = S.learn?.mode || 'show') => ({ base, at: 0, tried: [], mode, all: S.learn?.all || false, stage, own, help: RANK[mode], done: null });
const plan = () => { const k = S.learn.base.join(''); if (k !== seen) { seen = k; step = T.next(S.learn.base); } return step; };
const nowAt = () => { const L = S.learn, n = plan(); return (L.mode === 'show' ? n ? n.moves.slice(0, L.at) : [] : L.tried).reduce(GEO.apply, L.base); };
const TURN = { y: ['Turn the whole cube so the right side comes to the front', 'Turn the whole cube so the left side comes to the front', 'Turn the whole cube halfway round'], z: ['Tip the whole cube over to the right', 'Tip the whole cube over to the left', 'Turn the whole cube upside down, keeping the same side in front'], x: ['Tip the whole cube back', 'Tip the whole cube forward', 'Tip the whole cube over'] };
const say2 = m => TURN[m[0]] ? TURN[m[0]][m[1] === "'" ? 1 : m[1] === '2' ? 2 : 0] : words(m), chip = m => TURN[m[0]] ? 'Cube' : show(m);
function renderLearn() {
  const L = S.learn, W = S.warm, D = S.drill; $('l-mine').hidden = !S.mine;
  const n = L && plan(), practised = L && L.stage !== null, over = L && practised && (!n || n.stage > L.stage), stage = !n ? 7 : n.stage;
  const card = !L ? null : over ? L.stage : L.done ?? null;
  $('intro').hidden = !!(L || W || D); $('warm').hidden = !W || !!D; $('recap').hidden = card === null || !!D; $('lesson').hidden = !L || card !== null || !!D;
  $('drill').hidden = !D; $('rest').hidden = !!(W || D); $('know').hidden = !!L && card === null && !!n;
  $('l-warm').className = P.warm ? '' : 'go'; $('l-scan').className = P.warm ? 'go' : '';
  const least = Math.min(...P.best), pick = P.best.indexOf(least), alone = P.best.filter(x => x === 2).length;
  $('l-tip').hidden = $('l-suggest').parentNode.hidden = !!W || !!L && card === null && !!n;
  $('l-tip').textContent = alone === 7 ? 'You have done every stage on your own. Scramble your cube and solve it without the app.' : alone ? `You have done ${alone} of 7 on your own.` : 'Go through each stage three times: watch it, do it with hints, then do it on your own.';
  $('l-suggest').hidden = alone === 7; $('l-suggest').textContent = `${['Watch', 'Try with hints', 'Try alone'][least + 1] || ''}: ${T.STAGES[pick].name}`;
  $('stages').innerHTML = T.STAGES.map((x, i) => `<li><button data-p="${i}" ${L && i === stage && !over ? 'aria-current="step"' : ''}><span>${x.name}</span><small>${DID[P.best[i]] || 'Not yet'}</small></button></li>`).join('');
  for (const [box, more] of [['d-main', false], ['d-more', true]]) $(box).innerHTML = T.DRILLS.filter(d => !!d.more === more).map(d => `<button data-w="${d.id}"><b class="seq">${d.moves.map(show).join(' ')}</b><em>${d.name}${P.known[d.id] ? ' · Learned' : ''}</em><small>${d.use}</small></button>`).join('');
  if (D) return renderDrill();
  if (W) return renderWarm();
  if (!L) { $('hold').textContent = 'Drag the cube to look around'; view.arrow(null); view.set(Array.from({ length: 54 }, (_, i) => Math.floor(i / 9))); return; }
  const cube = nowAt(), showing = L.mode === 'show', end = !n, st = T.STAGES[Math.min(stage, 6)];
  $('l-all').checked = L.all; $('l-slower').textContent = `Speed: ${PACE[pace][0]}`;
  document.querySelectorAll('.modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === L.mode));
  document.querySelector('.modes').hidden = end; $('l-show').hidden = end || !showing; $('l-try').hidden = end || showing; $('l-end').hidden = !!n; $('l-look').hidden = false;
  $('hold').textContent = `${cap(NAME[cube[4]])} on top, ${NAME[cube[22]]} facing you`;
  if (card !== null) {
    const c = T.STAGES[card], after = over ? !n ? null : n.stage : stage;
    $('r-title').textContent = `${c.name} done`; $('r-text').textContent = c.recap; $('r-why').textContent = c.why;
    $('r-pat').innerHTML = c.patterns.map(([l, p]) => `<p class="pattern">${l ? `<small>${l}</small>` : ''}${p}</p>`).join('');
    $('r-go').textContent = after === null ? 'All stages' : `Next: ${T.STAGES[after].name}`; $('r-again').textContent = over ? 'Same stage, new cube' : 'Practise this stage';
    view.arrow(null); view.set(cube); return;
  }
  $('l-why').hidden = end; $('l-check').hidden = L.own === false; $('l-why').lastChild.textContent = st.why;
  if (end) {
    $('l-stage').textContent = ''; $('l-title').textContent = 'Solved!';
    $('l-look').textContent = 'Every side is one colour.'; view.arrow(null); view.set(cube);
    return;
  }
  $('l-stage').textContent = n.target === 0 || T.level(L.base) < 0 ? 'Before you start' : `Stage ${stage + 1} of 7: ${st.name}`;
  $('l-title').textContent = L.mode === 'try' ? st.goal : n.title; $('l-look').textContent = L.mode === 'try' ? st.tip : n.look;
  let drill = null;
  const m = n.moves[L.at], light = L.all || !n.focus.length ? null : T.lit(cube, n.focus);
  if (showing) {
    let from = 0, i = 0; while (i < n.parts.length - 1 && L.at >= from + n.parts[i].moves.length) from += n.parts[i++].moves.length;
    const part = n.parts[i]; drill = m && T.drillIn(part.moves); $('l-part').textContent = m ? `${part.text}${part.moves.length > 1 ? ` Now: ${say2(m).toLowerCase()}.` : ''}` : L.own === false ? 'That step is done. Can you see what changed?' : 'That step is done. Does your cube look the same?';
    $('l-moves').innerHTML = (m ? part.moves : []).map((x, k) => `<li><button data-s="${from + k}" class="${from + k < L.at ? 'past' : ''}" ${from + k === L.at ? 'aria-current="step"' : ''} aria-label="${say2(x)}">${chip(x)}</button></li>`).join('');
    $('l-prev').disabled = !L.at; $('l-next').textContent = m ? 'Next turn' : 'Next step'; $('l-part-play').hidden = !m; $('l-part-play').textContent = auto ? 'Pause' : 'Play';
    view.arrow(m && !auto ? m : null);
  } else {
    const won = L.tried.length && T.level(cube) >= n.target, turns = L.tried.filter(x => !TURN[x[0]]).length;
    const next = n.parts.find(p => p.moves.some(x => !TURN[x[0]])) || n.parts[0], hold = n.parts[0] !== next && TURN[n.parts[0].moves[0][0]] ? n.parts[0].text + ' ' : '', key = [...n.parts].reverse().find(p => p.moves.length > 3) || n.parts[n.parts.length - 1];
    drill = L.mode === 'hint' && !won && T.drillIn(key.moves);
    $('l-msg').textContent = won ? `You did it in ${turns} ${turns === 1 ? 'turn' : 'turns'}.` : L.mode === 'hint' ? L.tried.length ? `Keep going. The pattern to finish with: ${pattern(key.moves)}` : `${hold}${next.text}${key !== next ? ` Then finish with this pattern: ${pattern(key.moves)}` : key.moves.length > 3 ? ` The pattern: ${pattern(key.moves)}` : ''}` : L.tried.length ? 'Not there yet. Keep going, undo a turn, or switch to Hint.' : L.own === false ? 'This cube is only on screen. Tap turns below, and I will tell you when you have it.' : 'Make the turns on your cube and tap the same ones here. I will tell you when you have it.';
    $('pad').hidden = !!won; $('l-undo').hidden = $('l-reset').hidden = false; $('l-undo').disabled = $('l-reset').disabled = !L.tried.length; $('l-on').hidden = !won; $('l-on').textContent = 'Next step'; view.arrow(null);
  }
  $('l-know').hidden = !drill;
  if (drill) { $('l-know').firstChild.textContent = P.known[drill.id] ? `You know this pattern: ${drill.name[0].toLowerCase() + drill.name.slice(1)}.` : `This pattern is ${drill.name[0].toLowerCase() + drill.name.slice(1)}.`; $('l-drill').hidden = !!P.known[drill.id]; $('l-drill').dataset.w = drill.id; }
  view.set(cube, light);
}
// Shows a repeated pattern once: "R U R’ U’, three times" is easier to learn than twelve letters.
const pattern = ms => { const k = 4; if (ms.length > k && ms.length % k === 0 && ms.every((m, i) => m === ms[i % k])) return `${ms.slice(0, k).map(show).join(' ')}, repeated until it is right.`;
  return ms.map(m => TURN[m[0]] ? say2(m).toLowerCase() : show(m)).join(' ') + '.'; };
const PADS = ['U', 'R', 'F', 'L', 'D', 'B'];
$('pad').innerHTML = [...PADS, ...PADS.map(x => x + "'")].map(m => `<button data-t="${m}" aria-label="${words(m)}">${show(m)}</button>`).join('') + `<button class="wide" data-t="y'">Show left side</button><button class="wide" data-t="y">Show right side</button>`;
// The warm-up. S.warm = { i: exercise, k: turns made in it, miss: wrong taps on this turn }
$('w-pad').innerHTML = $('d-pad').innerHTML = ['R', 'L', 'U', 'D', 'F'].concat(['R', 'L', 'U', 'D', 'F'].map(x => x + "'")).map(m => `<button data-t="${m}" aria-label="${words(m)}">${show(m)}</button>`).join('');
const solvedCube = () => Array.from({ length: 54 }, (_, i) => Math.floor(i / 9));
function renderWarm(wrong) {
  const W = S.warm, x = T.WARM[W.i], m = x?.moves[W.k];
  $('w-count').textContent = x ? `Warm-up, ${W.i + 1} of ${T.WARM.length}` : 'Warm-up done'; $('w-title').textContent = x ? 'Learn the letters' : 'You can read cube turns';
  $('w-msg').textContent = wrong ? `Not quite. ${show(wrong)} means: ${words(wrong).toLowerCase()}. Try the highlighted button.` : x ? x.text + (x.moves.length > 1 && W.k ? ` Next: ${show(m)}.` : '') : 'Every pattern in the seven stages is written this way. Next, choose a cube to learn on.';
  $('w-pad').hidden = $('w-note').hidden = $('w-quit').hidden = !x; $('w-done').hidden = !!x;
  $('w-pad').querySelectorAll('button').forEach(b => { b.className = m && W.miss && b.dataset.t === m ? 'go' : ''; });
  $('hold').textContent = x ? 'Keep the same side facing you' : '';
  view.set(T.WARM.slice(0, W.i).flatMap(y => y.moves).concat(x ? x.moves.slice(0, W.k) : []).reduce(GEO.apply, solvedCube()));
  view.arrow(m && (x.arrow || W.miss) ? m : null); view.look(m && m[0] === 'L' ? .62 : -.62, .52);
}
$('w-pad').onclick = e => {
  const b = e.target.closest('button'), W = S.warm; if (!b || !W || later(b)) return; const x = T.WARM[W.i], m = b.dataset.t;
  if (m !== x.moves[W.k]) { W.miss++; waiting.length = 0; return renderWarm(m); }
  busy = true; view.arrow(null); view.turn(m, 600, () => {
    busy = false; if (S.warm !== W || S.stage !== 'learn') return;
    W.miss = 0; if (++W.k >= x.moves.length) { W.k = 0; W.i++; } if (W.i >= T.WARM.length) { P.warm = true; keepP(); }
    renderWarm(); save(); catchUp();
  });
};

// Practising one pattern. S.drill = { id, mode, w: turns watched, k: turns made this round, reps: rounds made (for the cube on screen),
//   followed: rounds in Follow, streak: clean rounds in a row from memory, slip: this round does not count, half: first half of a half turn is made, miss: wrong taps on this turn, won }
const tapFor = m => m[0] + (m[1] === "'" ? "'" : ''); // a half turn is two taps, as in the warm-up
const drillOf = () => T.DRILLS.find(d => d.id === S.drill.id), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const upright = solvedCube(), yellowTop = GEO.apply(upright, 'z2');
function renderDrill(wrong) {
  const D = S.drill, d = drillOf(), watch = D.mode === 'watch', memory = D.mode === 'memory', k = watch ? D.w : D.k, m = d.moves[k], left = (d.order - D.reps % d.order) % d.order;
  $('d-count').textContent = P.known[d.id] ? 'Moves to know · Learned' : 'Moves to know'; $('d-title').textContent = d.name; $('d-use').textContent = `${d.use} ${d.tip}`;
  $('d-modes').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.d === D.mode));
  $('d-moves').innerHTML = d.moves.map((x, i) => { const hide = memory && i >= k; return `<li><button disabled class="${i < k ? 'past' : ''}" ${i === k ? 'aria-current="step"' : ''} aria-label="${hide ? `Turn ${i + 1}, hidden` : words(x)}">${hide ? '?' : show(x)}</button></li>`; }).join('');
  const back = left ? `${plural(left, 'more round')} will bring the cube back to where it started.` : `After ${plural(D.reps, 'round')}, the cube is back where it started.`;
  const goal = D.won ? 'Learned! You did it from memory three times in a row.' : D.streak ? `${D.streak} of 3 in a row.` : 'Tap the whole pattern without looking. Do it three times in a row to learn it.';
  $('d-msg').textContent = wrong ? `Not quite. ${show(wrong)} means: ${words(wrong).toLowerCase()}. Try the highlighted button.`
    : watch ? m ? `${words(m)}.` : 'That is one round. Now try it yourself.'
    : D.half ? `Halfway. Tap ${tapFor(m)} once more.` : D.k ? memory ? D.slip ? 'Finish this round, then the next one counts.' : 'Keep going.' : `${words(m)}${m[1] === '2' ? `: tap ${m[0]} two times` : ''}.`
    : memory ? `${goal}${D.reps ? ' ' + back : ''}` : D.reps ? `Round ${D.reps} done. ${back}` : `Hold your cube with any side facing you. ${words(m)}, then tap ${show(m)}.`;
  $('d-player').hidden = !watch; $('d-pad').hidden = watch; $('d-play').textContent = auto ? 'Pause' : m ? 'Play' : 'Watch again'; $('d-next').hidden = !m;
  $('d-pad').querySelectorAll('button').forEach(b => { b.className = m && D.miss && b.dataset.t === tapFor(m) ? 'go' : ''; });
  const go = watch ? !m && 'Try it myself' : memory ? D.won && !D.k && 'Done' : D.followed > 2 && !D.k && 'Now from memory';
  $('d-go').hidden = !go; $('d-go').textContent = go || ''; $('d-quit').textContent = S.learn ? 'Back to my lesson' : 'Leave practice'; $('d-quit').hidden = go === 'Done';
  $('hold').textContent = watch ? '' : 'Keep the same side facing you';
  const round = s => d.moves.reduce(GEO.apply, s); let cube = yellowTop; if (!watch) for (let i = 0; i < D.reps % d.order; i++) cube = round(cube);
  cube = d.moves.slice(0, k).reduce(GEO.apply, cube); if (!watch && D.half) cube = GEO.apply(cube, tapFor(m));
  view.set(cube); view.arrow(m && (!memory || D.miss) ? watch ? m : tapFor(m) : null); view.look(d.id === 'left' ? .62 : -.62, .52);
}
function drillTurn(m, ms, then) {
  const D = S.drill; busy = true; view.arrow(null);
  view.turn(m, ms, () => { busy = false; if (S.drill !== D || S.stage !== 'learn') return; then(D); renderDrill(); save(); catchUp(); });
}
// Shows the arrow for a moment, then makes the turn, until the round is over.
function playDrill() {
  const D = S.drill, d = drillOf(); if (D.w >= d.moves.length) D.w = 0;
  const wait = () => { auto = setTimeout(() => { if (S.drill !== D || S.stage !== 'learn' || D.mode !== 'watch') return; drillTurn(d.moves[D.w], 800, () => { D.w++; if (!auto) return; if (D.w < d.moves.length) wait(); else auto = 0; }); }, 900); };
  wait(); renderDrill();
}
function openDrill(id) { quit(); stopPlay(); busy = false; S.drill = { id, mode: 'watch', w: 0, k: 0, reps: 0, followed: 0, streak: 0, slip: false, half: false, miss: 0, won: false }; render(); playDrill(); scrollTo(0, 0); $('d-title').focus({ preventScroll: true }); }
const closeDrill = () => { quit(); busy = false; S.drill = null; home(); render(); scrollTo(0, 0); };
function drillMode(mode) { quit(); busy = false; const D = S.drill; if (mode === D.mode) return renderDrill(); D.mode = mode; D.miss = 0; if (D.k) D.slip = true; if (mode === 'watch') { D.w = 0; playDrill(); } else renderDrill(); save(); }
$('d-main').onclick = $('d-more').onclick = $('l-drill').onclick = e => { const b = e.target.closest('button'); if (b) openDrill(b.dataset.w); };
$('d-modes').onclick = e => { const b = e.target.closest('button'); if (b) drillMode(b.dataset.d); };
$('d-play').onclick = () => { if (auto) { quit(); renderIdle(); } else if (!busy) playDrill(); };
const renderIdle = () => { if (busy) $('d-play').textContent = 'Play'; else renderDrill(); };
$('d-next').onclick = () => { quit(); if (!busy && drillOf().moves[S.drill.w]) drillTurn(drillOf().moves[S.drill.w], 800, D => { D.w++; }); };
$('d-go').onclick = () => S.drill.mode === 'watch' ? drillMode('follow') : S.drill.mode === 'follow' ? drillMode('memory') : closeDrill();
$('d-quit').onclick = closeDrill;
$('d-pad').onclick = e => {
  const b = e.target.closest('button'), D = S.drill; if (!b || !D || later(b)) return; const d = drillOf(), m = b.dataset.t;
  const want = tapFor(d.moves[D.k]); if (m !== want) { D.miss++; D.slip = true; D.streak = 0; waiting.length = 0; return renderDrill(m); }
  drillTurn(want, 450, () => {
    D.miss = 0; if (d.moves[D.k][1] === '2' && !D.half) { D.half = true; return; } D.half = false; if (++D.k < d.moves.length) return;
    D.k = 0; D.reps++; if (D.mode === 'follow') D.followed++; else { D.streak = D.slip ? 0 : D.streak + 1; if (D.streak >= 3) { D.won = true; P.known[d.id] = true; keepP(); } } D.slip = false;
  });
};
const menu = () => { quit(); busy = false; S.warm = null; if (S.learn && S.learn.stage === null && plan() && (S.learn.own || !S.mine)) S.mine = S.learn; S.learn = null; home(); render(); scrollTo(0, 0); };
$('l-warm').onclick = () => { S.warm = { i: 0, k: 0, miss: 0 }; busy = false; home(); render(); scrollTo(0, 0); };
$('w-done').onclick = $('w-quit').onclick = $('l-menu').onclick = menu;
$('l-just').onclick = () => $('t-scan').click();
$('r-go').onclick = () => { const L = S.learn; if (!plan()) return menu(); L.stage = L.done = null; home(); render(); scrollTo(0, 0); $('l-title').focus({ preventScroll: true }); };
$('r-again').onclick = () => { const L = S.learn, i = L.stage ?? L.done; practise(i, true, MODE[Math.min(2, P.best[i] + 1)]); };
$('l-suggest').onclick = () => { const least = Math.min(...P.best); practise(P.best.indexOf(least), true, MODE[least + 1]); };

// Both hands are on the cube, so keep the phone's screen on while someone follows along.
let lock = null, asking = false;
async function awake() {
  const want = document.body.classList.contains('solving') && !document.hidden;
  if (!want) { lock?.release().catch(() => {}); lock = null; return; }
  if (lock && !lock.released || asking || !navigator.wakeLock) return;
  asking = true; try { lock = await navigator.wakeLock.request('screen'); } catch {} asking = false;
}
document.addEventListener('visibilitychange', awake);
const quit = () => { clearTimeout(auto); auto = 0; waiting.length = 0; };
// Taps made while a turn is still moving wait their turn, so the screen never falls behind a real cube.
const waiting = [], later = b => { if (busy) waiting.push(b); return busy; }, catchUp = () => { const b = waiting.shift(); if (b?.offsetParent) b.click(); else waiting.length = 0; };
function animate(m, then) { if (busy) return; busy = true; const L = S.learn, b = L.base; view.arrow(null); view.turn(m, PACE[pace][1], () => { busy = false; if (S.learn !== L || L.base !== b || S.stage !== 'learn') return; L.began = true; then(L); renderLearn(); save(); catchUp(); }); }
function advance(base) {
  quit(); const L = S.learn, was = T.level(L.base) < 0 ? null : plan().stage; Object.assign(L, { base, at: 0, tried: [] });
  const n = plan(), now = n ? n.stage : 7;
  if (was !== null && now > was) { P.best[was] = Math.max(P.best[was], L.help ?? RANK[L.mode]); keepP(); L.help = RANK[L.mode]; L.began = false; if (n && L.stage === null) L.done = was; }
  home(); renderLearn(); save(); $($('recap').hidden ? 'l-title' : 'r-title').focus({ preventScroll: true }); if (matchMedia('(max-width:759px)').matches) scrollTo({ top: 0 }); }
const teach = (base, stage, own, mode) => { quit(); stopPlay(); busy = false; S.warm = S.drill = null; S.learn = lesson(base, stage, own, mode); S.stage = 'learn'; home(); render(); scrollTo(0, 0); };
const practise = (stage, keepMine, mode) => { if (keepMine && S.learn && S.learn.stage === null && plan() && (S.learn.own || !S.mine)) S.mine = S.learn; teach(T.practice(stage, () => K.facelets(K.random())), stage, false, mode); };
$('teachbtn').onclick = () => { const p = K.parse(S.f); if (!p.ok) return solveNow(); S.mine = null; teach(S.f.slice(), null, !S.note.startsWith('Sample')); };
$('l-scan').onclick = $('l-check').onclick = () => { quit(); $('clear').click(); say('Scan all six sides, then choose “Teach me to solve it”. The lesson picks up from where your cube is.'); };
$('l-any').onclick = $('l-more').onclick = () => { teach(K.facelets(K.random())); };
$('l-mine').onclick = () => { quit(); busy = false; S.warm = S.drill = null; S.learn = S.mine; S.mine = null; home(); render(); scrollTo(0, 0); };
$('l-next').onclick = () => { quit(); if (busy) return; const n = plan(), m = n.moves[S.learn.at]; m ? animate(m, L => { L.at++; }) : advance(n.end); };
$('l-prev').onclick = () => { quit(); const L = S.learn; if (L.at) animate(GEO.invert(plan().moves[L.at - 1]), l => { l.at--; }); };
$('l-part-play').onclick = () => {
  if (auto) { quit(); return busy || renderLearn(); } if (busy) return;
  const n = plan(); let end = 0; for (const p of n.parts) { end += p.moves.length; if (end > S.learn.at) break; }
  const tick = () => { if (S.stage === 'learn' && auto) animate(n.moves[S.learn.at], L => { L.at++; if (L.at >= end) auto = 0; else auto = setTimeout(tick, PACE[pace][1] * .4); }); };
  auto = 1; tick(); $('l-part-play').textContent = 'Pause';
};
$('l-moves').onclick = e => { const b = e.target.closest('button'); if (!b) return; quit(); busy = false; S.learn.at = +b.dataset.s; renderLearn(); save(); };
$('pad').onclick = e => { const b = e.target.closest('button'); if (b && !later(b)) animate(b.dataset.t, L => L.tried.push(b.dataset.t)); };
$('l-undo').onclick = () => { const L = S.learn; if (L.tried.length) animate(GEO.invert(L.tried[L.tried.length - 1]), l => l.tried.pop()); };
$('l-reset').onclick = () => { busy = false; S.learn.tried = []; renderLearn(); save(); };
$('l-on').onclick = () => { if (busy) return; advance(nowAt()); };
document.querySelector('.modes').onclick = e => {
  const b = e.target.closest('button'); if (!b || busy) return; quit(); const L = S.learn, cube = nowAt();
  L.mode = b.dataset.m; if (cube.join() !== L.base.join()) advance(cube); L.help = L.began ? Math.min(L.help ?? 2, RANK[L.mode]) : RANK[L.mode]; renderLearn(); save(); // keep the cube as it is and plan from here
};
$('l-all').onchange = e => { S.learn.all = e.target.checked; if (!busy) renderLearn(); save(); };
$('l-slower').onclick = () => { pace = (pace + 1) % 3; $('l-slower').textContent = `Speed: ${PACE[pace][0]}`; };
$('stages').onclick = e => { const b = e.target.closest('button'); if (b) practise(+b.dataset.p, true, MODE[Math.min(2, P.best[+b.dataset.p] + 1)]); };

// ---------- start, keeping whatever was in progress ----------
function start(d) {
  if (!d?.stage) { try { d = JSON.parse(localStorage.getItem(KEY)); } catch {} }
  if (d?.stage && Array.isArray(d.rgb)) S = { ...fresh(), ...d };
  if (S.stage === 'scan' && !S.rgb.some(Boolean)) S.stage = 'learn'; // nothing begun yet: open on learning
  if (S.stage !== 'scan') home(); render();
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
