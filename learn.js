// Beginner layer-by-layer teacher. next(state) gives the next human-sized step from ANY position.
// The learner holds yellow on top; whole-cube turns (y) bring the working side to the front.
// A state is 54 colours as held: U R F D L B, colour 0 white 1 red 2 green 3 yellow 4 orange 5 blue.
const makeTeacher = GEO => {
  const NAME = ['white', 'red', 'green', 'yellow', 'orange', 'blue'];
  const E = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]]; // UR UF UL UB, DR DF DL DB, FR FL BL BR
  const C = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];          // URF UFL ULB UBR, DFR DLF DBL DRB
  const WHITE = 0, YELLOW = 3, SIDE = [1, 2, 4, 5]; // faces under UR UF UL UB
  const STAGES = [
    { name: 'White cross', goal: 'Put the four white edges around the white centre, each matching its side.', tip: 'Centres never move, so they tell you which colour each side will be. First gather the white edges around the yellow centre, then drop each one down.',
      patterns: [], recap: 'You matched each white edge to its side centre before dropping it down.', why: 'An edge sits between two centres. If both of its colours match, it is truly solved. If only the white matches, it is in the wrong place.' },
    { name: 'White corners', goal: 'Fill in the four white corners to finish the first layer.', tip: 'A corner has three colours. It belongs between the two sides whose centres match its other two colours.',
      patterns: [['', 'R U R’ U’']], recap: 'Put the corner above its gap, then repeat one pattern until it drops in the right way round.', why: 'The pattern lifts the gap up, moves the corner, and brings the layer back. Each round leaves the corner in a new position. Six rounds in a row bring everything back to where it began.' },
    { name: 'Middle layer', goal: 'Place the four edges that have no yellow on them.', tip: 'Any top edge without yellow belongs in the middle layer. Line up its front colour first, then send it left or right.',
      patterns: [['To the right', 'U R U’ R’ U’ F’ U F'], ['To the left', 'U’ L’ U L U F U’ F’']], recap: 'Find a top edge without yellow, match its front colour, then send it right or left.', why: 'The pattern takes a finished white corner out for a moment, joins it to the edge on top, and puts the two back together.' },
    { name: 'Yellow cross', goal: 'Make a yellow cross on top.', tip: 'Look only at the yellow edges on top: you will see a dot, an L, a line or a cross.',
      patterns: [['', 'F R U R’ U’ F’']], recap: 'Dot, L, line, cross: the same pattern moves you along each time.', why: 'Look at the middle four turns: R U R’ U’ is the corner pattern you already know. The F before it and F’ after it make it work on the top edges.' },
    { name: 'Match the cross', goal: 'Line up the yellow cross with the side centres.', tip: 'Turn the top and count how many edges match their side. You can always match at least two.',
      patterns: [['', 'R U R’ U R U2 R’']], recap: 'Match two edges, hold them at the back and on the right, then do the pattern.', why: 'The first two layers open and close again during the pattern, so only the top layer ends up changed.' },
    { name: 'Place yellow corners', goal: 'Get each yellow corner between its two matching sides, even if it is twisted.', tip: 'Check only which three colours a corner has, not which way it faces.',
      patterns: [['', 'U R U’ L’ U R’ U’ L']], recap: 'Hold a correct corner at your front right. The pattern moves the other three round.', why: 'Only three corners trade places. One pass moves them one step round the circle, so you never need more than two passes once one corner is right.' },
    { name: 'Twist yellow corners', goal: 'Turn each yellow corner until yellow is on top.', tip: 'The lower layers look scrambled while you do this. They come back by themselves if you finish every pattern.',
      patterns: [['', 'R’ D’ R D']], recap: 'Twist one corner at a time and turn only the top to reach the next one.', why: 'Each corner needs two or four rounds. Together the rounds always add up to a multiple of six, and six rounds undo everything the pattern did to the lower layers.' },
  ];
  // Warm-up: every turn is undone by a later one, so a real cube ends exactly as it started.
  const WARM = [
    { text: 'R means the right side. Follow the arrow on your cube, then tap R.', moves: ['R'], arrow: true },
    { text: 'The mark ’ means turn it the other way. Tap R’.', moves: ["R'"], arrow: true },
    { text: 'U means up: the top layer. Tap U.', moves: ['U'], arrow: true },
    { text: 'Now turn the top layer back. Which button is it?', moves: ["U'"] },
    { text: 'F means the front. A plain letter turns clockwise, as if you were looking straight at that side.', moves: ['F'], arrow: true },
    { text: 'Turn the front back again.', moves: ["F'"] },
    { text: 'A 2 means do the turn twice. For R2, tap R two times.', moves: ['R', 'R'], arrow: true },
    { text: 'Do R2 once more. Two half turns bring the side home.', moves: ['R', 'R'] },
    { text: 'L is the left side. Clockwise is judged by looking straight at it, so plain L goes down, toward you.', moves: ['L'], arrow: true },
    { text: 'Turn the left side back up.', moves: ["L'"] },
    { text: 'D is down: the bottom layer. Turn it to the right.', moves: ['D'], arrow: true },
    { text: 'Turn the bottom layer back.', moves: ["D'"] },
    { text: 'Now a real pattern, the one you will use most: R U R’ U’.', moves: ['R', 'U', "R'", "U'"], arrow: true },
    { text: 'Undo it. Go backwards and reverse every turn: U R U’ R’.', moves: ['U', 'R', "U'", "R'"] },
  ];
  const mid = (s, x) => s[Math.floor(x / 9) * 9 + 4], home = (s, at) => at.every(x => s[x] === mid(s, x));
  const key = (s, at) => at.map(x => s[x]).sort().join(''), keyHome = (s, at) => at.map(x => mid(s, x)).sort().join('');
  const run = (s, moves) => moves.reduce(GEO.apply, s), mod = n => (n % 4 + 4) % 4, times = (n, a) => [].concat(...Array(n).fill(a));
  const spin = (l, n) => [[], [l], [l + '2'], [l + "'"]][mod(n)]; // n quarter turns: slot i moves to slot i+n
  const has = (s, at, c) => at.some(x => s[x] === c), names = k => [...k].map(c => NAME[c]).join('-');
  const matches = s => [0,1,2,3].filter(i => s[E[i][1]] === mid(s, E[i][1]));
  const placed = s => [0,1,2,3].filter(i => key(s, C[i]) === keyHome(s, C[i]));
  const tops = s => [0,1,2,3].filter(i => s[E[i][0]] === YELLOW);
  const align = s => { for (const m of [[], ['U'], ["U'"], ['U2']]) if (matches(run(s, m)).length === 4) return m; return null; };

  // How far along a position is; every step raises this number. Tens digit = stages finished.
  function level(s) {
    if (s[4] !== YELLOW) return -1;
    const cross = [4,5,6,7].filter(i => home(s, E[i])).length;
    if (cross < 4) return 2 * cross + [0,1,2,3].filter(i => s[E[i][0]] === WHITE).length;
    const cor = [4,5,6,7].filter(i => home(s, C[i])).length; if (cor < 4) return 10 + cor;
    const midl = [8,9,10,11].filter(i => home(s, E[i])).length; if (midl < 4) return 20 + midl;
    const t = tops(s); if (t.length < 4) return 30 + (t.length < 2 ? 0 : mod(t[1] - t[0]) === 2 ? 2 : 1);
    const a = align(s); if (!a) return 40;
    const z = run(s, a); if (placed(z).length < 4) return 50;
    return s.every((v, i) => v === mid(s, i)) ? 70 : 60;
  }

  // Collects the parts of one step while tracking the position.
  const build = s => ({ s, parts: [], do(text, moves) { if (moves.length) { this.parts.push({ text, moves }); this.s = run(this.s, moves); } return this; }, get size() { return this.parts.reduce((n, p) => n + p.moves.length, 0); } });
  const shortest = list => list.sort((a, b) => a.b.size - b.b.size)[0];
  const face = (b, n, why) => b.do(why, spin('y', n));

  // Shortest way (no back turns) to gain one white edge without losing the others.
  function petal(s) {
    const white = E.map(e => s[e[0]] === WHITE ? e : s[e[1]] === WHITE ? [e[1], e[0]] : null).filter(Boolean);
    const homes = white.map(w => { const h = [4,5,6,7].map(i => E[i]).find(e => mid(s, e[1]) === s[w[1]]); return h[0]; });
    const good = (x, n) => x === homes[n] ? 2 : [1, 3, 5, 7].includes(x) ? 1 : 0;
    const count = p => p.filter(good).length, value = p => p.reduce((t, x, n) => t + good(x, n), 0);
    const start = white.map(w => w[0]), was = count(start), val = value(start), seen = new Set([start.join()]), moves = []; let list = [[start, []]];
    for (const f of 'URFLD') moves.push(f, f + "'", f + '2');
    while (list.length) {
      const next = [];
      for (const [p, path] of list) for (const m of moves) {
        const q = p.map(x => GEO.perm(m)[x]), k = q.join(); if (seen.has(k)) continue; seen.add(k);
        const way = [...path, m]; if (count(q) > was && value(q) > val) return { way, i: q.findIndex((x, n) => good(x, n) && !good(start[n], n)), white };
        next.push([q, way]);
      }
      list = next;
    }
  }

  const PAT = ['R', 'U', "R'", "U'"], RIGHT = ['U', 'R', "U'", "R'", "U'", "F'", 'U', 'F'], LEFT = ["U'", "L'", 'U', 'L', 'U', 'F', "U'", "F'"];
  const CROSS = ['F', 'R', 'U', "R'", "U'", "F'"], SUNE = ['R', 'U', "R'", 'U', 'R', 'U2', "R'"], CYCLE = ['U', 'R', "U'", "L'", 'U', "R'", "U'", 'L'], TWIST = ["R'", "D'", 'R', 'D'];

  // The patterns worth knowing by heart, most used first. `order`: rounds until any cube is back as it was.
  const order = moves => { const a = Array.from({ length: 54 }, (_, i) => i); let s = run(a, moves), n = 1; while (s.some((v, i) => v !== i)) { s = run(s, moves); n++; } return n; };
  const DRILLS = [
    { id: 'corner', name: 'The most used move', use: 'Puts the white corners in.', tip: 'Right side up, top left, right side down, top right.', moves: PAT },
    { id: 'cross', name: 'The yellow cross move', use: 'Makes the yellow cross.', tip: 'It is the most used move with F before it and F’ after it.', moves: CROSS },
    { id: 'sune', name: 'The match-up move', use: 'Matches the yellow cross to the sides.', tip: 'Cubers call it Sune. The right side goes up and down twice, and the top keeps turning left.', moves: SUNE },
    { id: 'twist', name: 'The corner twist', use: 'Twists the last corners until yellow is on top.', tip: 'Only the right side and the bottom layer turn.', moves: TWIST },
    { id: 'right', name: 'Middle layer, to the right', use: 'Sends a top edge down to the right.', tip: 'The top moves away first, then the right side and the front each do their part.', moves: RIGHT, more: true },
    { id: 'left', name: 'Middle layer, to the left', use: 'Sends a top edge down to the left.', tip: 'It is the mirror image of the move to the right.', moves: LEFT, more: true },
    { id: 'cycle', name: 'The corner swap', use: 'Moves three yellow corners round to their places.', tip: 'The right and left sides take turns, with a top turn between them.', moves: CYCLE, more: true },
  ].map(d => ({ ...d, order: order(d.moves) }));
  // The pattern a run of turns is made of, if it is one of these.
  const drillIn = moves => DRILLS.find(d => moves.length >= d.moves.length && d.moves.every((m, i) => m === moves[i]));

  function next(s) {
    const lv = level(s), at = Math.max(0, Math.floor(lv / 10)), done = (b, title, look, focus) => ({ stage: at, title, look, focus, parts: b.parts, moves: [].concat(...b.parts.map(p => p.moves)), target: level(b.s), end: b.s });
    if (lv === 70) return null;
    if (lv < 0) { const m = ['z2', 'z', "z'", 'x', "x'"].find(x => run(s, [x])[4] === YELLOW); return done(build(s).do('Beginners finish the white side first, then keep it underneath. Yellow stays on top from now on.', [m]), 'Turn the cube over', 'Hold it with the yellow centre on top.', []); }

    if (at === 0) {
      const petals = [0,1,2,3].filter(i => s[E[i][0]] === WHITE), solved = [4,5,6,7].filter(i => home(s, E[i]));
      if (petals.length + solved.length < 4) {
        const opts = [0,1,3,2].map(n => { const b = face(build(s), n, 'Turn the whole cube so the edge is easy to reach.'), f = petal(b.s); return { b: b.do('', f.way), f, from: run(s, spin('y', n)) }; });
        const { b, f, from } = shortest(opts), w = f.white[f.i], k = names([w[0], w[1]].map(x => from[x]).sort().join('')), layer = GEO.stickers[w[0]].p[1], up = w[0] >= 27 && w[0] < 36;
        const part = b.parts[b.parts.length - 1];
        part.text = (part.moves[0][0] === 'U' && part.moves.length > 1 ? 'Turning the top first makes room, so you keep the white edges you already have. Then bring this one up.' : 'Bring it up so its white side faces the ceiling, next to the yellow centre.');
        const where = up ? 'It is on the bottom with white facing down, so a half turn of its side brings it up.' : layer < 0 ? 'It is on the bottom with white facing sideways. Move it to the middle layer first, then up.' : layer > 0 ? 'It is on top, but white faces sideways. It has to go through the middle layer to flip over.' : 'It is in the middle layer. Turning one side lifts it to the top.';
        return done(b, `Bring up the ${k} edge`, where, [key(from, w)]);
      }
      const best = shortest(petals.map(i => {
        const c = s[E[i][1]], side = [0,1,2,3].find(j => s[SIDE[j] * 9 + 4] === c), b = face(build(s), 1 - side, `Turn the whole cube so the ${NAME[c]} centre faces you.`);
        b.do(`Turn the top until the edge's ${NAME[c]} side sits above the ${NAME[c]} centre.`, spin('U', side - i));
        return { b: b.do('Turn the front halfway round. The white side goes down to the white centre.', ['F2']), c };
      }));
      return done(best.b, `Drop the white-${NAME[best.c]} edge down`, `Its side colour must match the ${NAME[best.c]} centre before it goes down.`, ['0' + best.c]);
    }

    if (at === 1) {
      const insert = (b, i) => {
        const k = key(b.s, C[i]), slot = [4,5,6,7].find(j => keyHome(b.s, C[j]) === k), n = 4 - slot, [p, q] = [...k].slice(1).map(c => NAME[c]);
        face(b, n, `Turn the whole cube so the gap between ${p} and ${q} is at your front right.`);
        b.do('Turn the top until the corner sits right above its gap.', spin('U', -[0,1,2,3].find(j => key(b.s, C[j]) === k)));
        let r = 0, t = b.s; while (!home(t, C[4])) { t = run(t, PAT); r++; }
        return { k, b: b.do(`Repeat this four-turn pattern until the corner sits in its gap with white underneath. Here it takes ${r === 1 ? 'one round' : r + ' rounds'}.`, times(r, PAT)) };
      };
      const up = [0,1,2,3].filter(i => has(s, C[i], WHITE));
      let best, look;
      if (up.length) { best = shortest(up.map(i => insert(build(s), i))); look = 'It is in the top layer, ready to go down into its gap.'; }
      else {
        best = shortest([4,5,6,7].filter(i => !home(s, C[i])).map(i => { const k = key(s, C[i]), b = face(build(s), 4 - i, 'Turn the whole cube so the wrong corner is at your front right.'); b.do('Do the pattern once to lift the corner into the top layer.', PAT); return insert(b, [0,1,2,3].find(j => key(b.s, C[j]) === k)); }));
        look = 'It is stuck in the bottom layer in the wrong place or twisted. Lift it out first, then put it back correctly.';
      }
      return done(best.b, `Place the ${names(best.k)} corner`, look, [best.k]);
    }

    if (at === 2) {
      const insert = (b, i) => {
        const k = key(b.s, E[i]), [t, c] = E[i].map(x => b.s[x]), side = [0,1,2,3].find(j => b.s[SIDE[j] * 9 + 4] === c);
        face(b, 1 - side, `Turn the whole cube so the ${NAME[c]} centre faces you.`);
        b.do(`Turn the top until the edge's ${NAME[c]} side sits above the ${NAME[c]} centre.`, spin('U', 1 - [0,1,2,3].find(j => key(b.s, E[j]) === k)));
        const right = b.s[13] === t;
        return { k, b: b.do(`Its top colour is ${NAME[t]}, and ${NAME[t]} is on the ${right ? 'right' : 'left'}. Move the edge away, then this pattern brings it down on the ${right ? 'right' : 'left'}.`, right ? RIGHT : LEFT) };
      };
      const up = [0,1,2,3].filter(i => !has(s, E[i], YELLOW)); let best, look;
      if (up.length) { best = shortest(up.map(i => insert(build(s), i))); look = 'It is on top and has no yellow, so it belongs in the middle layer.'; }
      else {
        best = shortest([8,9,10,11].filter(i => !home(s, E[i])).map(i => { const k = key(s, E[i]), b = face(build(s), 8 - i, 'Turn the whole cube so the wrong edge is at your front right.'); b.do('Use the right-hand pattern once to push this edge out to the top.', RIGHT); return insert(b, [0,1,2,3].find(j => key(b.s, E[j]) === k)); }));
        look = 'It is in the middle layer, but in the wrong place or flipped. Push it out first, then put it back.';
      }
      return done(best.b, `Place the ${names(best.k)} edge`, look, [best.k]);
    }

    const topEdges = [1,2,4,5].map(c => [c, 3].sort().join('')), topCorners = ['123', '234', '345', '135'], b = build(s);
    if (at === 3) {
      const r = lv - 30, t = tops(s);
      if (r === 1) face(b, 2 - (mod(t[1] - t[0]) === 1 ? t[0] : t[1]), 'Turn the whole cube so the L points to the back and the left.');
      if (r === 2) face(b, t[0] === 0 ? 0 : 1, 'Turn the whole cube so the line runs left to right.');
      b.do(['A dot turns into an L.', 'The L turns into a line.', 'The line turns into the cross.'][r] + ' Same pattern each time: front, right, up, then undo them.', CROSS);
      return done(b, ['You have a yellow dot', 'You have a yellow L', 'You have a yellow line'][r], 'Ignore the corners. Look only at the yellow edges on top.', topEdges);
    }
    if (at === 4) {
      for (let g = 0; g < 4 && matches(b.s).length < 4; g++) {
        const m = [[], ['U'], ["U'"], ['U2']].map(x => ({ x, n: matches(run(b.s, x)) })).sort((p, q) => q.n.length - p.n.length)[0];
        b.do(m.n.length === 4 ? 'Turn the top until all four edges match.' : 'Turn the top until two edges match their sides.', m.x); if (m.n.length === 4) break;
        if (mod(m.n[1] - m.n[0]) === 2) b.do('The two matching edges are opposite each other. Do the pattern once and look again.', SUNE);
        else { face(b, 3 - (mod(m.n[1] - m.n[0]) === 1 ? m.n[0] : m.n[1]), 'Turn the whole cube so the two matching edges are at the back and on the right.'); b.do('This pattern swaps the other two edges.', [...SUNE, 'U']); }
      }
      return done(b, 'Match the yellow cross to the sides', 'Each yellow edge has a side colour that should sit above the same centre.', topEdges);
    }
    if (at === 5) {
      b.do('Turn the top so the cross matches the sides.', align(b.s));
      for (let g = 0; g < 4 && placed(b.s).length < 4; g++) {
        const p = placed(b.s);
        if (p.length) face(b, -p[0], 'One corner is already in the right place. Turn the whole cube so it is at your front right.');
        b.do(p.length ? 'This moves the other three corners round in a circle. The front right corner stays.' : 'No corner is in the right place yet. Do the pattern once, and one will be.', CYCLE);
      }
      return done(b, 'Move the corners to their places', 'A corner is in the right place when its three colours match the three sides it touches.', topCorners);
    }
    const TOPS = [8, 6, 0, 2], bad = () => [0,1,2,3].filter(i => b.s[TOPS[i]] !== YELLOW);
    if (bad().length) {
      const nearest = l => l.sort((p, q) => [0, 1, 2, 1][p] - [0, 1, 2, 1][q])[0];
      face(b, -nearest(bad()), 'Turn the whole cube so a twisted corner is at your front right. After this, keep the same side facing you.');
      while (bad().length) {
        const i = nearest(bad()); if (i) b.do('Turn only the top to bring the next twisted corner to your front right. Do not turn the whole cube.', spin('U', -i));
        let r = 0, t = b.s; while (t[8] !== YELLOW) { t = run(t, TWIST); r++; }
        b.do(`Repeat the pattern until this corner shows yellow on top: ${r} rounds here. Always finish the round.`, times(r, TWIST));
      }
    }
    b.do('Turn the top to line everything up.', align(b.s) || []);
    return done(b, 'Twist the last corners', 'Each corner is in the right place. Now turn them so yellow is on top.', topCorners);
  }

  // A random cube where every stage before `stage` is already finished.
  function practice(stage, random) {
    for (;;) { let s = run(random(), ['z2']), n; while ((n = next(s)) && n.stage < stage) s = n.end; if (n && n.stage === stage) return s; }
  }
  // Which facelets to light up: the pieces in `focus`, plus every centre.
  const lit = (s, focus) => { const on = new Set(); [...E, ...C].forEach(a => { if (focus.includes(key(s, a))) a.forEach(x => on.add(x)); }); for (let i = 4; i < 54; i += 9) on.add(i); return on; };
  return { STAGES, WARM, DRILLS, drillIn, next, level, practice, lit, NAME };
};
if (typeof module !== 'undefined') module.exports = makeTeacher;
