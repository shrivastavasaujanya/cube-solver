// Where each of the 54 stickers sits in 3D (x right, y up, z toward you), and how turns move them.
const GEO = (() => {
  const N = [[0,1,0],[1,0,0],[0,0,1],[0,-1,0],[-1,0,0],[0,0,-1]];         // U R F D L B outward
  const RIGHT = [[1,0,0],[0,0,-1],[1,0,0],[1,0,0],[0,0,1],[-1,0,0]];       // direction of columns
  const DOWN = [[0,0,1],[0,-1,0],[0,-1,0],[0,0,-1],[0,-1,0],[0,-1,0]];     // direction of rows
  const stickers = [];
  for (let f = 0; f < 6; f++) for (let r = -1; r <= 1; r++) for (let c = -1; c <= 1; c++)
    stickers.push({ f, n: N[f], u: RIGHT[f], v: DOWN[f], p: [0,1,2].map(k => N[f][k] + c * RIGHT[f][k] + r * DOWN[f][k]) });
  // Rotate about a unit axis by angle (right-hand rule).
  const rot = (p, a, t) => {
    const c = Math.cos(t), s = Math.sin(t), d = (p[0]*a[0] + p[1]*a[1] + p[2]*a[2]) * (1 - c);
    return [p[0]*c + (a[1]*p[2] - a[2]*p[1])*s + a[0]*d, p[1]*c + (a[2]*p[0] - a[0]*p[2])*s + a[1]*d, p[2]*c + (a[0]*p[1] - a[1]*p[0])*s + a[2]*d];
  };
  // x, y, z turn the whole cube the way R, U, F turn.
  const parseMove = m => { const w = 'yxz'.indexOf(m[0]), f = w < 0 ? 'URFDLB'.indexOf(m[0]) : w; return { f, all: w >= 0, axis: N[f], angle: m[1] === '2' ? -Math.PI : m[1] === "'" ? Math.PI / 2 : -Math.PI / 2 }; };
  const inLayer = (p, f) => p[0]*N[f][0] + p[1]*N[f][1] + p[2]*N[f][2] > 0.5;
  const key = (p, n) => p.concat(n).map(Math.round).map(x => x + 0).join();
  const index = {}; stickers.forEach((s, i) => { index[key(s.p, s.n)] = i; });
  const cache = {};
  const perm = m => cache[m] || (cache[m] = stickers.map((s, i) => {
    const { f, all, axis, angle } = parseMove(m);
    return all || inLayer(s.p, f) ? index[key(rot(s.p, axis, angle), rot(s.n, axis, angle))] : i;
  }));
  const apply = (state, m) => { const out = state.slice(); perm(m).forEach((to, from) => { out[to] = state[from]; }); return out; };
  const invert = m => m[1] === '2' ? m : m[1] === "'" ? m[0] : m + "'";
  return { N, stickers, rot, parseMove, inLayer, perm, apply, invert };
})();
if (typeof module !== 'undefined') module.exports = GEO;
