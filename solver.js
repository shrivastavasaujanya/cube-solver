// Rubik's cube logic: facelets <-> pieces, validation, and a two-phase (Kociemba) solver.
// Facelets are 54 numbers in the order U R F D L B, 9 per face, row by row.
// The value is the face (0-5) that the sticker's colour belongs to.
// It is one self-contained function so the page can also run it inside a Web Worker.
function makeCube() {
  const C = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
  const E = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
  const face = i => Math.floor(i / 9);
  const Z8 = [0,0,0,0,0,0,0,0], Z12 = [0,0,0,0,0,0,0,0,0,0,0,0];
  const NAMES = [];
  for (const f of 'URFDLB') NAMES.push(f, f + '2', f + "'");
  const BASE = [
    { cp:[3,0,1,2,4,5,6,7], co:Z8, ep:[3,0,1,2,4,5,6,7,8,9,10,11], eo:Z12 },
    { cp:[4,1,2,0,7,5,6,3], co:[2,0,0,1,1,0,0,2], ep:[8,1,2,3,11,5,6,7,4,9,10,0], eo:Z12 },
    { cp:[1,5,2,3,0,4,6,7], co:[1,2,0,0,2,1,0,0], ep:[0,9,2,3,4,8,6,7,1,5,10,11], eo:[0,1,0,0,0,1,0,0,1,1,0,0] },
    { cp:[0,1,2,3,5,6,7,4], co:Z8, ep:[0,1,2,3,5,6,7,4,8,9,10,11], eo:Z12 },
    { cp:[0,2,6,3,4,1,5,7], co:[0,1,2,0,0,2,1,0], ep:[0,1,10,3,4,5,9,7,8,2,6,11], eo:Z12 },
    { cp:[0,1,3,7,4,5,2,6], co:[0,0,1,2,0,0,2,1], ep:[0,1,2,11,4,5,6,10,8,9,3,7], eo:[0,0,0,1,0,0,0,1,0,0,1,1] },
  ];
  const mul = (a, b) => ({
    cp: b.cp.map(j => a.cp[j]), co: b.cp.map((j, i) => (a.co[j] + b.co[i]) % 3),
    ep: b.ep.map(j => a.ep[j]), eo: b.ep.map((j, i) => (a.eo[j] + b.eo[i]) % 2),
  });
  const MOVES = [];
  for (const m of BASE) { const m2 = mul(m, m); MOVES.push(m, m2, mul(m2, m)); }

  const odd = p => { let s = 0; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (p[i] > p[j]) s ^= 1; return s; };

  // Returns {ok, cube} or {ok:false, error, cells} where cells are the facelets to look at.
  function parse(f) {
    const n = [0,0,0,0,0,0];
    for (const v of f) if (v >= 0) n[v]++;
    if (n.some(x => x !== 9)) return { ok: false, error: 'count', counts: n, cells: [] };
    const cube = { cp: [], co: [], ep: [], eo: [] }, bad = [];
    C.forEach((c, i) => {
      const v = c.map(x => f[x]), o = v.findIndex(x => x === 0 || x === 3);
      const k = o < 0 ? -1 : C.findIndex(d => [0,1,2].every(t => face(d[t]) === v[(o + t) % 3]));
      if (k < 0) bad.push(...c);
      cube.cp[i] = k; cube.co[i] = o;
    });
    E.forEach((e, i) => {
      const [a, b] = e.map(x => f[x]);
      let k = E.findIndex(d => face(d[0]) === a && face(d[1]) === b), o = 0;
      if (k < 0) { k = E.findIndex(d => face(d[0]) === b && face(d[1]) === a); o = 1; }
      if (k < 0) bad.push(...e);
      cube.ep[i] = k; cube.eo[i] = o;
    });
    if (bad.length) return { ok: false, error: 'piece', cells: bad };
    const dup = [];
    C.forEach((c, i) => { if (cube.cp.filter(x => x === cube.cp[i]).length > 1) dup.push(...c); });
    E.forEach((e, i) => { if (cube.ep.filter(x => x === cube.ep[i]).length > 1) dup.push(...e); });
    if (dup.length) return { ok: false, error: 'duplicate', cells: dup };
    const sum = a => a.reduce((x, y) => x + y, 0);
    if (sum(cube.co) % 3) return { ok: false, error: 'twist', cells: [] };
    if (sum(cube.eo) % 2) return { ok: false, error: 'flip', cells: [] };
    if (odd(cube.cp) !== odd(cube.ep)) return { ok: false, error: 'parity', cells: [] };
    return { ok: true, cube };
  }

  function facelets(c) {
    const f = Array.from({ length: 54 }, (_, i) => face(i));
    C.forEach((pos, i) => { for (let t = 0; t < 3; t++) f[pos[(t + c.co[i]) % 3]] = face(C[c.cp[i]][t]); });
    E.forEach((pos, i) => { for (let t = 0; t < 2; t++) f[pos[(t + c.eo[i]) % 2]] = face(E[c.ep[i]][t]); });
    return f;
  }

  const solved = () => ({ cp: [0,1,2,3,4,5,6,7], co: Z8.slice(), ep: [0,1,2,3,4,5,6,7,8,9,10,11], eo: Z12.slice() });

  // Uniformly random solvable state.
  function random() {
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const c = solved(); shuffle(c.cp); shuffle(c.ep);
    if (odd(c.cp) !== odd(c.ep)) [c.ep[0], c.ep[1]] = [c.ep[1], c.ep[0]];
    let s = 0; for (let i = 0; i < 7; i++) s += c.co[i] = Math.floor(Math.random() * 3); c.co[7] = (3 - s % 3) % 3;
    s = 0; for (let i = 0; i < 11; i++) s += c.eo[i] = Math.floor(Math.random() * 2); c.eo[11] = s % 2;
    return c;
  }

  // ---- coordinates ----
  const rank = p => { let r = 0; for (let i = 0; i < p.length; i++) { let k = 0; for (let j = i + 1; j < p.length; j++) if (p[j] < p[i]) k++; r = r * (p.length - i) + k; } return r; };
  const unrank = (r, n) => { const d = []; for (let i = 1; i <= n; i++) { d.unshift(r % i); r = Math.floor(r / i); } const left = Array.from({ length: n }, (_, i) => i); return d.map(k => left.splice(k, 1)[0]); };
  const sliceIdx = {}, sliceMask = [];
  for (let m = 0; m < 4096; m++) { let b = 0; for (let i = 0; i < 12; i++) b += m >> i & 1; if (b === 4) { sliceIdx[m] = sliceMask.length; sliceMask.push(m); } }
  const twist = co => { let t = 0; for (let i = 0; i < 7; i++) t = t * 3 + co[i]; return t; };
  const flip = eo => { let t = 0; for (let i = 0; i < 11; i++) t = t * 2 + eo[i]; return t; };
  const slice = ep => { let m = 0; for (let i = 0; i < 12; i++) if (ep[i] >= 8) m |= 1 << i; return sliceIdx[m]; };
  const P2 = [0,1,2,9,10,11,4,7,13,16];

  let T = null;
  function init() {
    if (T) return;
    const table = (n, moves, fn) => { const t = new Uint16Array(n * moves.length); for (let i = 0; i < n; i++) { const g = fn(i); for (let m = 0; m < moves.length; m++) t[i * moves.length + m] = g(MOVES[moves[m]]); } return t; };
    const all = MOVES.map((_, i) => i);
    const tw = table(2187, all, i => { const co = []; let s = 0; for (let k = 6, r = i; k >= 0; k--) { co[k] = r % 3; s += co[k]; r = Math.floor(r / 3); } co[7] = (3 - s % 3) % 3; return m => twist(m.cp.map((j, x) => (co[j] + m.co[x]) % 3)); });
    const fl = table(2048, all, i => { const eo = []; let s = 0; for (let k = 10, r = i; k >= 0; k--) { eo[k] = r % 2; s += eo[k]; r >>= 1; } eo[11] = s % 2; return m => flip(m.ep.map((j, x) => (eo[j] + m.eo[x]) % 2)); });
    const sl = table(495, all, i => { const ep = Array.from({ length: 12 }, (_, k) => sliceMask[i] >> k & 1 ? 8 : 0); return m => slice(m.ep.map(j => ep[j])); });
    const cp = table(40320, P2, i => { const p = unrank(i, 8); return m => rank(m.cp.map(j => p[j])); });
    const ep = table(40320, P2, i => { const p = unrank(i, 8); return m => rank(m.ep.slice(0, 8).map(j => p[j])); });
    const sp = table(24, P2, i => { const p = unrank(i, 4); return m => rank(m.ep.slice(8).map(j => p[j - 8])); });
    const prune = (na, ta, nb, tb, k, start) => {
      const d = new Int8Array(na * nb).fill(-1); d[start] = 0;
      let list = [start];
      for (let depth = 1; list.length; depth++) {
        const next = [];
        for (const x of list) { const a = Math.floor(x / nb), b = x % nb; for (let m = 0; m < k; m++) { const y = ta[a * k + m] * nb + tb[b * k + m]; if (d[y] < 0) { d[y] = depth; next.push(y); } } }
        list = next;
      }
      return d;
    };
    const s0 = slice(solved().ep);
    T = { tw, fl, sl, cp, ep, sp, s0, pt: prune(2187, tw, 495, sl, 18, s0), pf: prune(2048, fl, 495, sl, 18, s0), pc: prune(40320, cp, 24, sp, 10, 0), pe: prune(40320, ep, 24, sp, 10, 0) };
  }

  // Shortest solution found within `ms` (always returns one; stops early at `target` moves).
  function solve(cube, ms = 1200, target = 19) {
    init();
    const { tw, fl, sl, cp, ep, sp, s0, pt, pf, pc, pe } = T;
    const end = Date.now() + ms, path = [];
    let best = null, nodes = 0, stop = false;
    const okFace = (f, last) => last < 0 || (f !== last && f !== last - 3);
    function phase2(a, b, s, left, last, tail) {
      if (a === 0 && b === 0 && s === 0) return true;
      if (left <= 0) return false;
      for (let m = 0; m < 10; m++) {
        const f = Math.floor(P2[m] / 3); if (!okFace(f, last)) continue;
        const a2 = cp[a * 10 + m], b2 = ep[b * 10 + m], s2 = sp[s * 10 + m];
        if (Math.max(pc[a2 * 24 + s2], pe[b2 * 24 + s2]) >= left) continue;
        tail.push(P2[m]);
        if (phase2(a2, b2, s2, left - 1, f, tail)) return true;
        tail.pop();
      }
      return false;
    }
    function reach() {
      let c = cube; for (const m of path) c = mul(c, MOVES[m]);
      const a = rank(c.cp), b = rank(c.ep.slice(0, 8)), s = rank(c.ep.slice(8));
      const last = path.length ? Math.floor(path[path.length - 1] / 3) : -1;
      // Never search phase 2 deeper than 10: beyond that a single dead end can take minutes,
      // while another phase 1 route gives a short ending almost at once.
      const max = Math.min(best ? best.length - 1 - path.length : 10, 10);
      for (let d = Math.max(pc[a * 24 + s], pe[b * 24 + s]); d <= max; d++) {
        const tail = [];
        if (phase2(a, b, s, d, last, tail)) { best = path.concat(tail); if (best.length <= target) stop = true; return; }
      }
    }
    function phase1(t, f, s, left, last) {
      if (stop) return;
      if ((++nodes & 1023) === 0 && best && Date.now() > end) { stop = true; return; }
      if (left === 0) { if (t === 0 && f === 0 && s === s0) reach(); return; }
      for (let m = 0; m < 18; m++) {
        const g = Math.floor(m / 3); if (!okFace(g, last)) continue;
        const t2 = tw[t * 18 + m], f2 = fl[f * 18 + m], s2 = sl[s * 18 + m];
        if (Math.max(pt[t2 * 495 + s2], pf[f2 * 495 + s2]) > left - 1) continue;
        path.push(m); phase1(t2, f2, s2, left - 1, g); path.pop();
        if (stop) return;
      }
    }
    const t = twist(cube.co), f = flip(cube.eo), s = slice(cube.ep);
    for (let d = Math.max(pt[t * 495 + s], pf[f * 495 + s]); !stop && (!best || d < best.length); d++) phase1(t, f, s, d, -1);
    return best.map(m => NAMES[m]);
  }

  // Turn one face's 9 stickers clockwise.
  const spin = g => [6,3,0,7,4,1,8,5,2].map(i => g[i]);

  // Make a scanned cube solvable when a photo was held at the wrong angle, two photos were
  // swapped, or two similar colours were confused. `margins` (optional) = colour certainty per cell.
  function reconcile(f, margins) {
    if (parse(f).ok) return { f, note: null, cells: [] };
    const n = [0,0,0,0,0,0]; for (const v of f) if (v >= 0) n[v]++;
    if (n.some(x => x !== 9)) return null;
    const turns = src => {
      const opts = []; for (let i = 0; i < 6; i++) { const a = [src.slice(i * 9, i * 9 + 9)]; for (let k = 0; k < 3; k++) a.push(spin(a[k])); opts.push(a); }
      const hits = [];
      for (let k = 0; k < 4096; k++) {
        const r = [0,1,2,3,4,5].map(i => k >> (2 * i) & 3), g = [].concat(...r.map((q, i) => opts[i][q]));
        if (parse(g).ok) hits.push({ g, r, cost: r.filter(Boolean).length });
      }
      const seen = new Set();
      return hits.sort((a, b) => a.cost - b.cost).filter(h => { const k = h.g.join(''); return !seen.has(k) && seen.add(k); });
    };
    const pack = (h, note, cells) => ({ f: h.g, note, cells: cells || [], turns: h.r || null, swap: h.swap || null, sides: h.r ? h.r.map((q, i) => q ? i : -1).filter(i => i >= 0) : [] });
    let hits = turns(f);
    if (hits.length) return pack(hits[0], hits.length > 1 ? 'turned-unsure' : 'turned');
    for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) {
      const sw = v => v === a ? b : v === b ? a : v;
      const g = f.map((_, i) => sw(f[sw(face(i)) * 9 + i % 9]));
      if (parse(g).ok) return pack({ g, swap: [a, b] }, 'swapped');
    }
    const cells = f.map((_, i) => i).filter(i => i % 9 !== 4), found = [];
    for (const i of cells) for (const j of cells) if (i < j && f[i] !== f[j]) {
      const g = f.slice(); g[i] = f[j]; g[j] = f[i];
      if (parse(g).ok) found.push({ g, i, j, cost: margins ? margins[i] + margins[j] : 0 });
    }
    if (found.length) { found.sort((x, y) => x.cost - y.cost); return pack(found[0], 'recoloured', [found[0].i, found[0].j]); }
    return null;
  }

  return { parse, facelets, solved, random, solve, init, reconcile, mul, MOVES, NAMES, spin };
}
if (typeof module !== 'undefined') module.exports = makeCube;
