// Finding the cube face in a photo and reading its nine colours. No libraries.
const VISION = (() => {
  // Typical sRGB of real stickers, in face order U R F D L B (white red green yellow orange blue).
  const TYPICAL = [[225,228,230],[185,25,40],[20,150,80],[235,205,40],[245,110,25],[15,75,165]];

  const lab = ([r, g, b]) => {
    const l = v => { v /= 255; return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92; };
    const R = l(r), G = l(g), B = l(b), f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
    const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  // Lightness counts less than hue because each photo is lit differently.
  const dist = (a, b) => Math.hypot(0.45 * (a[0] - b[0]), a[1] - b[1], a[2] - b[2]);

  // Hungarian algorithm: cheapest one-to-one assignment, returns column for each row.
  function assign(cost) {
    const n = cost.length, u = Array(n + 1).fill(0), v = Array(n + 1).fill(0), p = Array(n + 1).fill(0), way = Array(n + 1).fill(0);
    for (let i = 1; i <= n; i++) {
      p[0] = i; let j0 = 0; const min = Array(n + 1).fill(Infinity), used = Array(n + 1).fill(false);
      do {
        used[j0] = true; const i0 = p[j0]; let d = Infinity, j1 = 0;
        for (let j = 1; j <= n; j++) if (!used[j]) {
          const c = cost[i0 - 1][j - 1] - u[i0] - v[j];
          if (c < min[j]) { min[j] = c; way[j] = j0; }
          if (min[j] < d) { d = min[j]; j1 = j; }
        }
        for (let j = 0; j <= n; j++) if (used[j]) { u[p[j]] += d; v[j] -= d; } else min[j] -= d;
        j0 = j1;
      } while (p[j0]);
      do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
    }
    const out = []; for (let j = 1; j <= n; j++) out[p[j] - 1] = j - 1;
    return out;
  }

  const nearest = rgb => { const l = lab(rgb); let b = 0, m = Infinity; TYPICAL.forEach((t, i) => { const d = dist(l, lab(t)); if (d < m) { m = d; b = i; } }); return b; };
  // Which side each photo shows, judged by its centre sticker; every side used once.
  const sidesOf = centres => assign(centres.map(c => TYPICAL.map(t => dist(lab(c), lab(t))).concat(Array(Math.max(0, centres.length - 6)).fill(999))));

  // 54 colours -> 54 face numbers, exactly nine each, anchored on the centre stickers.
  function classify(rgb) {
    const L = rgb.map(lab), typ = TYPICAL.map(lab);
    let ref = typ.map((t, f) => t.map((x, k) => 0.3 * x + 0.7 * L[f * 9 + 4][k])), out;
    for (let pass = 0; pass < 6; pass++) {
      const cost = L.map((l, i) => { const row = []; for (let f = 0; f < 6; f++) { const d = i % 9 === 4 ? (Math.floor(i / 9) === f ? 0 : 1e4) : dist(l, ref[f]) ** 1.5; for (let k = 0; k < 9; k++) row.push(d); } return row; });
      const next = assign(cost).map(j => Math.floor(j / 9));
      if (out && next.join() === out.join()) break;
      out = next;
      ref = ref.map((_, f) => { const g = L.filter((_, i) => out[i] === f); return [0,1,2].map(k => { const s = g.map(x => x[k]).sort((a, b) => a - b); return (s[3] + s[4] + s[5]) / 3; }); });
    }
    const margins = L.map((l, i) => { const d = ref.map(r => dist(l, r)), own = d[out[i]]; return Math.min(...d.filter((_, f) => f !== out[i])) - own; });
    return { faces: out, margins };
  }

  // Projective map from the unit square to corners [topLeft, topRight, bottomRight, bottomLeft].
  function mapper(q) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
    const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
    const det = dx1 * dy2 - dx2 * dy1 || 1e-9, g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
    const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
    return (u, v) => { const w = g * u + h * v + 1; return [(a * u + b * v + x0) / w, (d * u + e * v + y0) / w]; };
  }

  // Median colour in the middle of each of the nine cells. img = {data,width,height}.
  function sample(img, q) {
    const at = mapper(q), out = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const ch = [[], [], []];
      for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) {
        const [x, y] = at((c + 0.26 + 0.48 * i / 12) / 3, (r + 0.26 + 0.48 * j / 12) / 3);
        const X = Math.round(x), Y = Math.round(y);
        if (X < 0 || Y < 0 || X >= img.width || Y >= img.height) continue;
        const k = (Y * img.width + X) * 4; for (let t = 0; t < 3; t++) ch[t].push(img.data[k + t]);
      }
      out.push(ch.map(a => a.length ? a.sort((x, y) => x - y)[a.length >> 1] : 128));
    }
    return out;
  }

  // Look for a 3x3 lattice of similar-sized flat patches. Returns corners, or null.
  function detect(img) {
    const W = img.width, H = img.height, D = img.data, n = W * H;
    let best = null;
    for (const tol of [14, 24, 38]) {
      const flat = new Uint8Array(n);
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const i = y * W + x; let g = 0;
        for (let t = 0; t < 3; t++) g = Math.max(g, Math.abs(D[(i + 1) * 4 + t] - D[(i - 1) * 4 + t]), Math.abs(D[(i + W) * 4 + t] - D[(i - W) * 4 + t]));
        const top = Math.max(D[i * 4], D[i * 4 + 1], D[i * 4 + 2]);
        flat[i] = g < tol && top > 55 ? 1 : 0;
      }
      const comps = [], stack = [];
      for (let s = 0; s < n; s++) if (flat[s]) {
        let a = 0, sx = 0, sy = 0, x0 = W, x1 = 0, y0 = H, y1 = 0; flat[s] = 0; stack.push(s);
        while (stack.length) {
          const i = stack.pop(), x = i % W, y = (i - x) / W; a++; sx += x; sy += y;
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
          for (const j of [i - 1, i + 1, i - W, i + W]) if (flat[j]) { flat[j] = 0; stack.push(j); }
        }
        const w = x1 - x0 + 1, h = y1 - y0 + 1, m = Math.min(W, H);
        if (a > m * m * 0.0012 && Math.max(w, h) < m * 0.36 && w / h > 0.5 && w / h < 2 && a / (w * h) > 0.45) comps.push({ x: sx / a, y: sy / a, s: Math.sqrt(a) });
      }
      if (comps.length > 90) { comps.sort((a, b) => b.s - a.s); comps.length = 90; }
      for (const c of comps) {
        const near = comps.filter(o => o !== c && o.s / c.s > 0.55 && o.s / c.s < 1.8).map(o => ({ dx: o.x - c.x, dy: o.y - c.y })).filter(o => { const d = Math.hypot(o.dx, o.dy); return d > c.s * 0.95 && d < c.s * 2.2; });
        for (const a of near) if (a.dx > 0 && Math.abs(a.dy) <= a.dx) for (const b of near) if (b.dy > 0 && Math.abs(b.dx) < b.dy) {
          const la = Math.hypot(a.dx, a.dy), lb = Math.hypot(b.dx, b.dy);
          if (la / lb > 1.6 || lb / la > 1.6 || Math.abs(a.dx * b.dx + a.dy * b.dy) / (la * lb) > 0.5) continue;
          const pts = []; let err = 0;
          for (let r = -1; r <= 1; r++) for (let k = -1; k <= 1; k++) {
            const px = c.x + k * a.dx + r * b.dx, py = c.y + k * a.dy + r * b.dy; let m = null, md = 0.28 * Math.min(la, lb);
            for (const o of comps) { const d = Math.hypot(o.x - px, o.y - py); if (d < md && o.s / c.s > 0.5 && o.s / c.s < 2) { md = d; m = o; } }
            if (m) { pts.push([k, r, m.x, m.y]); err += md / la; }
          }
          const score = pts.length - err + c.s / Math.min(W, H);
          if (pts.length >= 6 && (!best || score > best.score)) best = { score, pts };
        }
      }
    }
    if (!best) return null;
    // Least-squares fit x = p + q*col + r*row through the matched patches.
    const fit = k => {
      const M = [[0,0,0,0],[0,0,0,0],[0,0,0,0]];
      for (const p of best.pts) { const v = [1, p[0], p[1]]; for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) M[i][j] += v[i] * v[j]; M[i][3] += v[i] * p[k]; } }
      for (let i = 0; i < 3; i++) { let b = i; for (let r = i; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[b][i])) b = r; [M[i], M[b]] = [M[b], M[i]]; for (let r = 0; r < 3; r++) if (r !== i) { const t = M[r][i] / M[i][i]; for (let j = i; j < 4; j++) M[r][j] -= t * M[i][j]; } }
      return M.map((r, i) => r[3] / r[i]);
    };
    const X = fit(2), Y = fit(3), e = 1.5;
    const q = [[-e, -e], [e, -e], [e, e], [-e, e]].map(([c, r]) => [X[0] + X[1] * c + X[2] * r, Y[0] + Y[1] * c + Y[2] * r]);
    return q.flat().every(Number.isFinite) ? q : null;
  }

  return { TYPICAL, detect, sample, classify, sidesOf, nearest, mapper };
})();
if (typeof module !== 'undefined') module.exports = VISION;
