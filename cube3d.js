// Canvas renderer for the cube: drag to orbit, animated layer turns, arrow for the next move.
function makeView(canvas, colours, blank) {
  const { N, stickers, rot, parseMove, inLayer } = GEO, ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const cubies = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) cubies.push([x, y, z]);
  const T = N.map(n => { const u = n[0] ? [0,1,0] : [1,0,0]; return [u, [n[1]*u[2]-n[2]*u[1], n[2]*u[0]-n[0]*u[2], n[0]*u[1]-n[1]*u[0]]]; });
  let state = Array(54).fill(-1), yaw = -0.62, pitch = 0.52, goal = null, turn = null, arrow = null, lit = null, W = 0, H = 0, queued = false;
  const EYE = 9.5, see = p => rot(rot(p, [0,1,0], yaw), [1,0,0], pitch), unsee = p => rot(rot(p, [1,0,0], -pitch), [0,1,0], -yaw);
  const add = (p, q, k) => [p[0] + q[0]*k, p[1] + q[1]*k, p[2] + q[2]*k], dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const proj = p => { const v = see(p), k = Math.min(W, H) * 1.72 / (EYE - v[2]); return [W / 2 + v[0] * k, H / 2 - v[1] * k]; };
  const shade = (hex, l) => '#' + [1,3,5].map(i => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * l)).toString(16).padStart(2, '0')).join('');
  const poly = pts => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.closePath(); };
  const quad = (c, u, v, s) => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a, b]) => proj(add(add(c, u, a * s), v, b * s)));
  const rounded = (q, r) => { const mix = (a, b, t) => [a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t]; ctx.beginPath(); for (let i = 0; i < 4; i++) { const p = q[i], a = mix(p, q[(i + 3) % 4], r), b = mix(p, q[(i + 1) % 4], r); i ? ctx.lineTo(...a) : ctx.moveTo(...a); ctx.quadraticCurveTo(...p, ...b); } ctx.closePath(); };
  const dim = colours.map(c => '#' + [1,3,5].map((i, n) => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.2 + [92, 91, 88][n] * 0.8 * 0.8).toString(16).padStart(2, '0')).join(''));
  const at = {}; stickers.forEach((s, i) => { at[s.p.map(x => x + 0).join() + '|' + s.f] = i; });

  function draw() {
    queued = false;
    if (goal) {
      const dy = goal[0] - yaw, dp = goal[1] - pitch;
      if (still.matches || Math.abs(dy) + Math.abs(dp) < 0.004) { [yaw, pitch] = goal; goal = null; } else { yaw += dy * 0.13; pitch += dp * 0.13; }
    }
    let ang = 0;
    if (turn) {
      const t = Math.min(1, (performance.now() - turn.t0) / turn.ms), e = t < 0.5 ? 2*t*t : 1 - Math.pow(-2*t + 2, 2) / 2;
      ang = turn.angle * e;
      if (t >= 1) { const done = turn.done; state = turn.next; turn = null; ang = 0; done(); }
    }
    ctx.clearRect(0, 0, W, H);
    const s = proj([0, -2.2, 0]), rad = Math.min(W, H) * 0.3;
    ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.ellipse(s[0], s[1], rad, rad * (0.12 + 0.5 * Math.abs(Math.sin(pitch))), 0, 0, 7); ctx.fill();
    const eye = unsee([0, 0, EYE]), axis = turn ? turn.axis : [0, 1, 0], ea = dot(eye, axis);
    // Whole slabs are drawn far to near, then pieces inside each slab: always correct for a turning layer.
    for (const k of [-1, 0, 1].sort((a, b) => Math.abs(b - ea) - Math.abs(a - ea))) {
      const move = turn && (turn.all || k === 1), R = p => move ? rot(p, axis, ang) : p, le = move ? rot(eye, axis, -ang) : eye;
      const slab = cubies.filter(c => dot(c, axis) === k).sort((a, b) => Math.hypot(...add(b, le, -1)) - Math.hypot(...add(a, le, -1)));
      for (const c of slab) N.forEach((n, f) => {
        const face = add(c, n, 0.5); if (dot(add(le, face, -1), n) <= 0) return;
        const nn = see(R(n)), l = 0.87 + 0.15 * Math.max(0, nn[1] * 0.75 + nn[2] * 0.5 - nn[0] * 0.3);
        const [u, v] = T[f], P = (o, s) => quadR(o, u, v, s, R);
        poly(P(face, 0.5)); ctx.fillStyle = ctx.strokeStyle = shade('#1d1d21', l); ctx.lineWidth = 1; ctx.fill(); ctx.stroke();
        const i = at[c.map(x => x + 0).join() + '|' + f];
        if (i !== undefined) { rounded(P(add(c, n, 0.505), 0.43), 0.16); ctx.fillStyle = shade(state[i] < 0 ? blank : lit && !lit.has(i) ? dim[state[i]] : colours[state[i]], l); ctx.fill(); }
      });
    }
    if (arrow && !turn) drawArrow();
    if (goal || turn) ask();
  }
  const quadR = (c, u, v, s, R) => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a, b]) => proj(R(add(add(c, u, a * s), v, b * s))));

  // Ribbon wrapped over the two sides of the turning layer that face the viewer.
  function drawArrow() {
    const { axis, angle, all } = parseMove(arrow), base = all ? 0 : 1, sgn = Math.sign(angle), eye = unsee([0, 0, EYE]);
    const round = v => v.map(Math.round);
    const pairs = N.filter(n => Math.abs(dot(n, axis)) < 0.5).map(a => ({ a, b: round(rot(a, axis, sgn * Math.PI / 2)) }));
    const vis = n => dot(add(eye, n, -1.5), n);
    const { a, b } = pairs.sort((p, q) => Math.min(vis(q.a), vis(q.b)) - Math.min(vis(p.a), vis(p.b)))[0];
    const S = 1.56, on = (n, m, t, w) => proj(add(add(add([0,0,0], n, S), m, t), axis, base + w));
    const h = 0.17, tip = -1.15, neck = -0.35;
    poly([on(a, b, -1.05, -h), on(a, b, S, -h), on(b, a, neck, -h), on(b, a, neck, -0.42), on(b, a, tip, 0), on(b, a, neck, 0.42), on(b, a, neck, h), on(a, b, S, h), on(a, b, -1.05, h)]);
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(4, W * 0.011); ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.fillStyle = '#e5128c'; ctx.fill();
  }
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  const ro = new ResizeObserver(() => { const d = devicePixelRatio || 1; W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); draw(); });
  ro.observe(canvas);
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); goal = null; });
  canvas.addEventListener('pointermove', e => { if (!drag) return; yaw += (e.clientX - drag[0]) * 0.009; pitch = Math.max(-1.5, Math.min(1.5, pitch + (e.clientY - drag[1]) * 0.009)); drag = [e.clientX, e.clientY]; ask(); });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { drag = null; });
  return {
    set(f, on) { turn = null; lit = on || null; state = f.slice(); ask(); },
    arrow(m) { arrow = m; ask(); },
    look(y, p) { yaw = Math.atan2(Math.sin(yaw - y), Math.cos(yaw - y)) + y; goal = [y, p]; ask(); },
    turn(m, ms, done) { const { axis, angle, all } = parseMove(m); if (all) lit = null; turn = { axis, angle, all, ms: still.matches ? 1 : m[1] === '2' ? ms * 1.5 : ms, t0: performance.now(), next: GEO.apply(state, m), done }; ask(); },
  };
}
