// =====================================================================
// Dragon fight: everyone together against one giant dragon. Its rules, shared by the race page and the server
// (UMD: window.NRDragon / require()). How it looks: js/dragon-view.js.
//
// All riders are one side (team 0), so no trail hurts a rider (js/sim.js mates). The trails hurt the DRAGON: every one its head
// runs into costs it a piece of its health and of its tail. It knocks riders out with its bite, its body and its fire.
//   hunt : goes after one rider. A trail in its way it sees in time, it leaps over ...
//   leap : ... high through the air. After that it is tired for a while and can't leap: the moment to cut it off
//   warn : it stops short, throws its head up (a red fan on the floor shows where the fire will go), then
//   fire : ... it breathes fire. The fire burns trails away too
//   hurt : it ran into a trail; then it leaps away (nothing can hurt it until it has landed)
//   dying, dead
// Powers have a second use here: the Magnet makes it come after you and holds it on the floor, a Decoy draws it away, and it
// doesn't see a Ghost Trail.
//
//   const D = NRDragon.create(Sim)
//   D.start(w, level)            a new dragon for this round -> w.dragon. It comes down from the sky during the countdown
//   D.fly(w, left)               before GO: where it is `left` seconds before the start (the same on every machine)
//   D.tick(w, T)                 one step (practice and the server) -> events: { e: 'hit' | 'leap' | 'land' | 'warn' | 'fire' | 'burn' | 'dying' | 'down' ... }
//   D.spine(d)                   its body: d.S, a point every SP metres from the head back (x, y, z), d.sn of them
//   D.touch(d, x, y, z)          does it get a rider there? 'bite' | 'body' | 'fire' | null
//   D.think                      how the computer riders ride (js/sim.js calls it for w.think)
//   D.spot(w, b)                 where a rider comes back
//   D.pack(d) / D.unpack(d, m)   what the server tells the pages about it (D.adopt: to one who comes in while the fight is on)
// =====================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NRDragon = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // The three dragons, one after the other. hp: how many trails it takes; rest: how long it is tired after a leap (s); fire: from / to
  // how long until its next fire (s); dash: the same for its quick bites; len: its length in metres with its last bit of health and with all of it
  const LEVELS = [
    { name: 'GOLDEN DRAGON', hp: 12, speed: 42, turn: 1.15, rest: 4.5, fire: [7, 11], dash: [4, 7],   len: [36, 92] },
    { name: 'ICE DRAGON',    hp: 14, speed: 46, turn: 1.35, rest: 3.6, fire: [4.5, 7.5], dash: [2.6, 5], len: [38, 108] },
    { name: 'SHADOW DRAGON', hp: 17, speed: 50, turn: 1.55, rest: 2.8, fire: [3, 5.5], dash: [1.6, 3.6], len: [40, 124] },
  ];
  const RULES = {
    HALF: 246,                       // the arena is a little smaller than usual: the dragon is never far
    LIVES: 10, MORE: 2,              // every knockout costs the team a life; when they are gone, the dragon wins. MORE: for every further person in the team
    BACK_MS: 4000,                   // so long until a rider comes back
    INTRO_MS: 6400,                  // before a round: it comes down from the sky, then 3, 2, 1
  };
  const SP = 1.6, MAXN = 84;         // its spine: a point every SP metres, so many at most
  const HOVER = 3.2, BODY = 2.4;     // how high it swims over the floor, how thick it is (radius)
  const NOSE = 5.2, HEAD = 3.3;      // from the middle of its head to the tip of its nose; how far its bite reaches around it
  const SEE = 30, SHORT = 8;         // it leaps over a trail it sees between SHORT and SEE metres ahead. Closer: too late
  const LEAP = 16, FLEE = 22, FALL = 17;        // up it goes (m/s; FLEE: after it was hit), and down again (m/s²)
  const WARN = 1.0, FIRE = 1.6, FLAME = 46, WIDE = 0.27;   // seconds of warning and of fire; how far it reaches, half its angle
  const DASH = 1.1, RUSH = 22;       // it shoots forward to bite: so long, so much faster (at full throttle you get away)
  const BRAVE = 0.75;                // a trail that was laid so shortly before (s) hurts it twice
  const HURT = 0.5, DYING = 3.4, AROUND = [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2];
  const SKY = { UP: 74, TURNS: 1.35, R0: 74, R1: 40, SPEED: 58 };   // its way down at the start: a wide spiral

  const MODES = ['intro', 'hunt', 'leap', 'warn', 'fire', 'hurt', 'dying', 'dead'];
  const angle = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  // how thick it is at u (0: neck, 1: tip of the tail)
  const fat = u => (u < 0.1 ? 0.74 + 2.6 * u : u < 0.42 ? 1 : 0.06 + 0.94 * Math.pow(Math.max(0, 1 - (u - 0.42) / 0.58), 0.85));

  function create(Sim) {
    const C = Sim.C;

    // ---------------------------------------------------------------- its way and its body
    function point(d, x, y, z) {
      const n = d.n; if (n) d.odo += Math.hypot(x - d.px[n - 1], y - d.py[n - 1], z - d.pz[n - 1]);
      d.px.push(x); d.py.push(y); d.pz.push(z); d.pd.push(d.odo); d.n++;
    }
    // Its body lies on the way its head took. d.ex (online): the newest bit, not confirmed yet (from the head back)
    function spine(d) {
      const S = d.S, want = Math.min(MAXN, Math.max(3, Math.ceil(d.len / SP) + 2)); let x = d.x, y = d.y, z = d.z, k = 1, e = 0, g = d.n - 1, left = SP, lx = -Math.cos(d.h), ly = 0, lz = Math.sin(d.h);
      if (!d.exN) while (g > 1 && (d.px[g] - x) * lx + (d.pz[g] - z) * lz < 0.02 && Math.hypot(d.px[g] - x, d.pz[g] - z) < 3) g--;      // (it is drawn between two steps: not the point in front of it)
      S[0] = x; S[1] = y; S[2] = z;
      while (k < want) {
        let qx, qy, qz;
        if (e < d.exN) { qx = d.ex[e * 3]; qy = d.ex[e * 3 + 1]; qz = d.ex[e * 3 + 2]; e++; }
        else if (g >= 0) { qx = d.px[g]; qy = d.py[g]; qz = d.pz[g]; g--; }
        else { S[k * 3] = x += lx * SP; S[k * 3 + 1] = y += ly * SP; S[k * 3 + 2] = z += lz * SP; k++; continue; }       // (no way behind it: straight on)
        const dx = qx - x, dy = qy - y, dz = qz - z, L = Math.sqrt(dx * dx + dy * dy + dz * dz); if (L < 1e-6) continue;
        lx = dx / L; ly = dy / L; lz = dz / L; let at = left;
        while (at <= L && k < want) { S[k * 3] = x + lx * at; S[k * 3 + 1] = y + ly * at; S[k * 3 + 2] = z + lz * at; k++; at += SP; }
        left = at - L; x = qx; y = qy; z = qz;
      }
      d.sn = k; return S;
    }
    // every hit makes it shorter; in the end it burns away from the tail to the head
    const lengthOf = d => { const P = LEVELS[d.lv - 1].len; return d.mode === 'dying' ? Math.max(4, P[0] * (1 - d.t / DYING)) : P[0] + (P[1] - P[0]) * Math.max(0, d.hp) / d.max; };

    // ---------------------------------------------------------------- the start: it comes down from the sky in a spiral
    // The whole way is known beforehand, so every machine shows the same. The head follows it until GO.
    function start(w, lv) {
      lv = clamp(lv | 0, 1, LEVELS.length);
      const P = LEVELS[lv - 1], d = {
        lv, hp: P.hp, max: P.hp, x: 0, y: 0, z: 0, h: 0, s: SKY.SPEED, tr: 0, vy: 0, mode: 'intro', t: 0, clock: 0, tgt: -1, tgtT: 0, held: false,
        rest: 0, fireIn: 6, dash: 0, dashIn: 4, safe: 0, len: P.len[1], px: [], py: [], pz: [], pd: [], n: 0, odo: 0, S: new Float32Array(MAXN * 3), sn: 0, ex: null, exN: 0, x0: 0, y0: 0, z0: 0, h0: 0, burnT: 0, past: [], hits: 0,
      };
      // from the landing place back up: east of the big ramp, looking at the riders in the south
      const cx = 78, cz = -w.HALF * 0.28, pts = [], a1 = Math.PI, N = 260;
      for (let k = 0; k <= N; k++) {
        const u = k / N, a = a1 + u * SKY.TURNS * Math.PI * 2, r = SKY.R1 + (SKY.R0 - SKY.R1) * u, e = u * u * (3 - 2 * u);
        pts.push([cx + Math.cos(a) * r, HOVER + SKY.UP * (0.25 * u + 0.75 * e) * (u < 0.06 ? u / 0.06 : 1), cz + Math.sin(a) * r]);
      }
      // (one point every SP metres, from the top down)
      let x = pts[N][0], y = pts[N][1], z = pts[N][2]; point(d, x, y, z);
      for (let k = N - 1; k >= 0; k--) { const q = pts[k]; for (;;) { const dx = q[0] - x, dy = q[1] - y, dz = q[2] - z, L = Math.hypot(dx, dy, dz); if (L < SP) break; x += dx / L * SP; y += dy / L * SP; z += dz / L * SP; point(d, x, y, z); } }
      d.way = { px: d.px, py: d.py, pz: d.pz, pd: d.pd, L: d.odo, n: d.n };
      w.dragon = d; w.think = think; fly(w, RULES.INTRO_MS / 1000); return d;
    }
    // `left` seconds before GO (0: it stands where the fight begins)
    function fly(w, left) {
      const d = w.dragon, W = d && d.way; if (!W) return;
      const at = Math.max(6, W.L - Math.max(0, left) * SKY.SPEED); let g = 1; { let lo = 1, hi = W.n - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (W.pd[m] < at) lo = m + 1; else hi = m; } g = lo; }
      const f = clamp((at - W.pd[g - 1]) / (W.pd[g] - W.pd[g - 1] || 1), 0, 1), ax = W.px[g - 1], ay = W.py[g - 1], az = W.pz[g - 1];
      d.x = ax + (W.px[g] - ax) * f; d.y = ay + (W.py[g] - ay) * f; d.z = az + (W.pz[g] - az) * f; d.h = Math.atan2(-(W.pz[g] - az), W.px[g] - ax);
      d.px = W.px.slice(0, g); d.py = W.py.slice(0, g); d.pz = W.pz.slice(0, g); d.pd = W.pd.slice(0, g); d.n = g; d.odo = W.pd[g - 1];
      d.x0 = d.x; d.y0 = d.y; d.z0 = d.z; d.h0 = d.h; d.s = SKY.SPEED; d.mode = 'intro'; spine(d);
    }
    function go(w) { const d = w.dragon; if (!d || d.mode !== 'intro') return; fly(w, 0); d.way = null; d.mode = 'hunt'; d.t = 0; d.s = LEVELS[d.lv - 1].speed; }

    // ---------------------------------------------------------------- what it sees and touches
    const floorY = (w, x, z) => { let y = Sim.rampY(w, x, z); for (const o of w.layout.boxes) if (Sim.inBlock(o, x, z, 2)) y = Math.max(y, o.h); return y; };
    // the first trail along a line (0..1 of the way, or 2). y: how high its head is there; see: only trails it can see
    const HIT = { t: 2, o: null, g: 0 };
    function trailAt(w, ax, az, bx, bz, y, see) {
      HIT.t = 2; HIT.o = null; const N = w.GN, H = w.HALF, cl = v => clamp(Math.floor((v + H) / C.GC), 0, N - 1); w.stamp++;
      const L = Math.hypot(bx - ax, bz - az), steps = Math.max(1, Math.ceil(L / (C.GC * 0.5)));
      for (let s = 0; s <= steps; s++) {
        const px = ax + (bx - ax) * s / steps, pz = az + (bz - az) * s / steps, ci = cl(pz) * N + cl(px); if (w.stampArr[ci] === w.stamp) continue; w.stampArr[ci] = w.stamp;
        for (const ref of w.cells[ci]) {
          const o = Sim.trailOf(w, (ref / 1e7) | 0), g = ref % 1e7; if (!o || g - 1 < o.tail || g >= o.n || (o.cut && o.cut[g]) || (see && o.hid && o.hid[g])) continue;
          const low = Math.min(o.py[g - 1] + o.pj[g - 1], o.py[g] + o.pj[g]), high = Math.max(o.py[g - 1] + o.pj[g - 1], o.py[g] + o.pj[g]) + 1.35; if (high < y - 2.3 || low > y + 2.3) continue;
          const t = Sim.segT(ax, az, bx, bz, o.px[g - 1], o.pz[g - 1], o.px[g], o.pz[g]); if (t >= 0 && t < HIT.t) { HIT.t = t; HIT.o = o; HIT.g = g; }
        }
      }
      return HIT.t;
    }
    const inFlame = (d, x, y, z) => {
      if (d.mode !== 'fire') return false;
      const mx = d.x + Math.cos(d.h) * NOSE * 0.7, mz = d.z - Math.sin(d.h) * NOSE * 0.7, dx = x - mx, dz = z - mz, r = Math.hypot(dx, dz); if (r > FLAME * Math.min(1, d.t / 0.35) || y > 6) return false;
      return r < 3 || Math.abs(angle(Math.atan2(-dz, dx) - d.h)) < WIDE;
    };
    // (x, y, z): where a rider is, y: how high his wheels are
    function touch(d, x, y, z) {
      if (d.mode === 'dying' || d.mode === 'dead' || d.mode === 'intro') return null;
      const m = y + 0.9, fx = Math.cos(d.h), fz = -Math.sin(d.h), a = clamp((x - d.x) * fx + (z - d.z) * fz, -1, NOSE - 1.5);
      if (Math.abs(m - d.y) < 3.1 && Math.hypot(d.x + fx * a - x, d.z + fz * a - z) < HEAD) return 'bite';
      if (inFlame(d, x, y, z)) return 'fire';
      const S = d.S; d.gap = 1e9;                                    // (gap: how close he came to it, for a close call)
      for (let k = 1; k < d.sn; k++) {
        const o = k * 3, u = (k - 0.5) * SP / d.len; if (u >= 1) break;
        const ax = S[o - 3], az = S[o - 1], ex = S[o] - ax, ez = S[o + 2] - az, L2 = ex * ex + ez * ez || 1, t = clamp(((x - ax) * ex + (z - az) * ez) / L2, 0, 1), q = Math.hypot(ax + ex * t - x, az + ez * t - z); if (q > 9) continue;
        const r = BODY * fat(u) * 0.8, by = S[o - 2] + (S[o + 1] - S[o - 2]) * t; if (Math.abs(m - by) > r + 0.8) continue;
        if (q < r + 0.55) return 'body'; d.gap = Math.min(d.gap, q - r - 0.55);
      }
      return null;
    }

    // ---------------------------------------------------------------- one step of the dragon
    // whom it goes after: somebody near and in front of it. A Magnet draws it, a decoy fools it
    function pick(w, d) {
      let best = -1, bs = 1e9; d.held = false;
      const rate = (o, id, k) => {
        const dx = o.x - d.x, dz = o.z - d.z, q = Math.hypot(dx, dz); let s = (q + 30 * Math.abs(angle(Math.atan2(-dz, dx) - d.h))) * k * (id === d.tgt ? 0.72 : 1);
        if (o.fx && (o.fx.ghost > 0 || o.safe > 0)) s += 90; if (o.fx && o.fx.magnet > 0 && q < 170) { s = -1; d.held = true; } if (s < bs) { bs = s; best = id; }
      };
      for (const b of w.bikes) if (b.alive) rate(b, b.id, 1);
      for (const e of w.decoys || []) if (e && e.alive) rate(e, Sim.DEC + e.decoyOf, 0.55);
      d.tgt = best;
    }
    // somebody it could reach with its fire
    const inReach = (w, d) => w.bikes.some(b => { if (!b.alive || Sim.shielded(b)) return false; const dx = b.x - d.x, dz = b.z - d.z, q = Math.hypot(dx, dz); return q > 13 && q < 42 && Math.abs(angle(Math.atan2(-dz, dx) - d.h)) < 0.5; });
    const target = (w, d) => { if (d.tgt < 0) return null; const o = d.tgt >= Sim.DEC ? w.decoys && w.decoys[d.tgt - Sim.DEC] : w.bikes[d.tgt]; return o && o.alive ? o : null; };
    function leap(d, forced, ev) { d.mode = 'leap'; d.t = 0; d.vy = forced ? FLEE : LEAP; d.forced = forced; ev.push({ e: 'leap', x: d.x, y: d.y, z: d.z }); }
    function breathe(d, ev) { d.mode = 'warn'; d.t = 0; d.dash = 0; ev.push({ e: 'warn', x: d.x, z: d.z }); }
    // Fire: every trail in the fan burns away
    function burn(w, d) {
      const N = w.GN, H = w.HALF, cl = v => clamp(Math.floor((v + H) / C.GC), 0, N - 1), R = FLAME * Math.min(1, d.t / 0.35), fx = Math.cos(d.h), fz = -Math.sin(d.h), mx = d.x + fx * R / 2, mz = d.z + fz * R / 2, Q = R / 2 + 6; let out = null;
      for (let cx = cl(mx - Q); cx <= cl(mx + Q); cx++) for (let cz = cl(mz - Q); cz <= cl(mz + Q); cz++) for (const ref of w.cells[cz * N + cx]) {
        const o = Sim.trailOf(w, (ref / 1e7) | 0), g = ref % 1e7; if (!o || g - 1 < o.tail || g >= o.n || (o.cut && o.cut[g]) || !inFlame(d, o.px[g], o.py[g] + o.pj[g], o.pz[g])) continue;
        (o.cut || (o.cut = []))[g] = 1; out = out || {}; const r = out[o.id] || (out[o.id] = [g, g]); r[0] = Math.min(r[0], g); r[1] = Math.max(r[1], g);
      }
      return out;
    }
    function hurt(w, d, o, g, x, z, ev) {
      const by = o ? (o.decoyOf !== undefined ? o.decoyOf : o.id) : -1, n = o && w.time - o.pt[g] < BRAVE ? 2 : 1;      // right in front of its nose: twice as bad
      d.hp = Math.max(0, d.hp - n); d.hits++; d.safe = 9; ev.push({ e: 'hit', by, n, x, y: d.y, z, hp: d.hp, holes: Sim.holeAt(w, x, z, null, 5) });
      d.mode = d.hp > 0 ? 'hurt' : 'dying'; d.t = 0; if (d.hp <= 0) ev.push({ e: 'dying', by, x, y: d.y, z });
    }
    function tick(w, T) {
      const d = w.dragon, ev = []; if (!d || d.mode === 'intro' || d.mode === 'dead') return ev;
      const P = LEVELS[d.lv - 1], rage = d.hp <= d.max / 3, wild = rage ? 1.1 : 1; d.rage = rage;
      d.x0 = d.x; d.y0 = d.y; d.z0 = d.z; d.h0 = d.h; d.t += T; d.clock += T;
      if (d.mode !== 'leap' && d.rest > 0) d.rest = Math.max(0, d.rest - T); if (d.fireIn > 0 && d.mode === 'hunt') d.fireIn -= T; if (d.safe > 0) d.safe -= T; if (d.dashIn > 0) d.dashIn -= T; if (d.dash > 0) d.dash = d.mode === 'hunt' ? d.dash - T : 0;
      { const L = lengthOf(d); d.len += clamp(L - d.len, -26 * T, 26 * T); }
      if ((d.tgtT -= T) <= 0) { d.tgtT = 0.3; pick(w, d); }
      const o = target(w, d), fx0 = Math.cos(d.h), fz0 = -Math.sin(d.h); let want = d.h, turn = P.turn * wild, speed = P.speed * wild, up = HOVER + 0.4 * Math.sin(d.clock * 2.1), away = 1e9, off = 0;
      if (o) {                                                     // where he will be, not where he is
        const q = Math.hypot(o.x - d.x, o.z - d.z), lead = Math.min(0.8, q / (d.s * 1.8)), ax = o.x + Math.cos(o.h) * o.speed * lead, az = o.z - Math.sin(o.h) * o.speed * lead;
        want = Math.atan2(-(az - d.z), ax - d.x) + 0.2 * Math.sin(d.clock * 1.6); away = Math.hypot(o.x - d.x, o.z - d.z); off = Math.abs(angle(Math.atan2(-(o.z - d.z), o.x - d.x) - d.h));
      } else want = Math.atan2(d.z, -d.x) + 0.6 * Math.sin(d.clock * 0.7);         // nobody there: it circles
      if (d.mode === 'hunt') {
        const see = trailAt(w, d.x + fx0 * NOSE, d.z + fz0 * NOSE, d.x + fx0 * (NOSE + SEE), d.z + fz0 * (NOSE + SEE), d.y, true) * SEE;
        if (see <= SEE && see > SHORT && d.rest <= 0 && !d.held) { if (d.fireIn <= 0) breathe(d, ev); else leap(d, false, ev); }      // over it, or burn it away
        else if (d.rest > 0) {                                     // tired: slower, and all it can do is brake and turn away
          speed *= 0.88; if (see <= SEE) {
            let best = -1e9; for (const k of AROUND) { const a = d.h + k, v = Math.min(1, trailAt(w, d.x, d.z, d.x + Math.cos(a) * 46, d.z - Math.sin(a) * 46, d.y, true)) - Math.abs(k) * 0.12; if (v > best) { best = v; want = a; } }
            if (see < 20) { speed = 24; turn *= 1.25; }
          }
        } else if (d.fireIn <= 0 && inReach(w, d)) breathe(d, ev);
        else if (d.dashIn <= 0 && o && away < 34 && off < 0.3 && see > SEE) { d.dash = DASH; d.dashIn = P.dash[0] + Math.random() * (P.dash[1] - P.dash[0]); ev.push({ e: 'dash', x: d.x, z: d.z }); }
        if (d.dash > 0) { speed += RUSH; turn *= 1.15; }
      }
      if (d.mode === 'warn') { speed = 24; turn *= 0.8; up += 2.4; if (d.t >= WARN) { d.mode = 'fire'; d.t = 0; d.burnT = 0; ev.push({ e: 'fire', x: d.x, z: d.z }); } }
      else if (d.mode === 'fire') {
        speed = 18; turn = 0.5; up += 1.2; if ((d.burnT -= T) <= 0) { d.burnT = 0.2; const holes = burn(w, d); if (holes) ev.push({ e: 'burn', holes }); }
        if (d.t >= FIRE) { d.mode = 'hunt'; d.t = 0; const F = P.fire; d.fireIn = (F[0] + Math.random() * (F[1] - F[0])) * (rage ? 0.7 : 1); }
      } else if (d.mode === 'hurt') { speed = 28; turn *= 0.3; up += 1.8; if (d.t >= HURT) leap(d, true, ev); }
      else if (d.mode === 'dying') { speed = 34; turn = 1.5; want = d.h + 1; up = 20; if (d.t >= DYING) { d.mode = 'dead'; ev.push({ e: 'down', x: d.x, y: d.y, z: d.z }); return ev; } }
      // keep off the fence
      { const E = w.HALF - 20, k = 46, ax = d.x + fx0 * k, az = d.z + fz0 * k; if (Math.abs(ax) > E || Math.abs(az) > E) { want = Math.atan2(d.z, -d.x); turn *= 1.35; } }
      const tr = clamp(angle(want - d.h) * 2.6, -turn, turn); d.tr += (tr - d.tr) * Math.min(1, T * 7); d.h += d.tr * T;
      d.s += clamp(speed - d.s, -40 * T, 24 * T);
      const fx = Math.cos(d.h), fz = -Math.sin(d.h), nx0 = d.x + fx0 * NOSE, nz0 = d.z + fz0 * NOSE, y0 = d.y;
      d.x += fx * d.s * T; d.z += fz * d.s * T; { const E = w.HALF - 7; d.x = clamp(d.x, -E, E); d.z = clamp(d.z, -E, E); }
      // how high: over the floor and the ramps, and over its own body
      let base = Math.max(floorY(w, d.x, d.z), floorY(w, d.x + fx * 9, d.z + fz * 9)) + up;
      for (let k = 13; k < d.sn; k += 2) { const i = k * 3; if (d.S[i + 1] < 5.5 && Math.hypot(d.S[i] - d.x - fx * 9, d.S[i + 2] - d.z - fz * 9) < 6.5) { base = Math.max(base, d.S[i + 1] + 5); break; } }
      if (d.mode === 'leap') { d.vy -= FALL * T; d.y += d.vy * T; if (d.vy < 0 && d.y <= base) { d.y = base; d.mode = 'hunt'; d.t = 0; d.safe = d.forced ? 0.8 : 0.2; d.vy = 0; if (!d.forced) d.rest = d.restMax = P.rest; ev.push({ e: 'land', x: d.x, y: d.y, z: d.z }); } }
      else d.y += (base - d.y) * (1 - Math.exp(-T * (d.mode === 'dying' ? 1.6 : 5)));
      const L = d.n - 1; if (Math.hypot(d.x - d.px[L], d.y - d.py[L], d.z - d.pz[L]) >= SP) point(d, d.x, d.y, d.z);
      spine(d); d.vyNow = (d.y - y0) / T;
      // its nose ran into a trail
      if (d.safe <= 0 && (d.mode === 'hunt' || d.mode === 'leap' || d.mode === 'warn')) {
        const bx = d.x + fx * NOSE, bz = d.z + fz * NOSE; if (trailAt(w, nx0, nz0, bx, bz, d.y, false) <= 1) hurt(w, d, HIT.o, HIT.g, nx0 + (bx - nx0) * HIT.t, nz0 + (bz - nz0) * HIT.t, ev);
      }
      return ev;
    }
    // Online a trail can arrive after the dragon has passed that spot. If it lay there before, it counts all the same.
    // past: where its nose was lately: [time (ms), x, z, y, could it be hurt]
    function remember(d, ms) { const P = d.past; P.push([ms, d.x + Math.cos(d.h) * NOSE, d.z - Math.sin(d.h) * NOSE, d.y, d.safe <= 0 && (d.mode === 'hunt' || d.mode === 'leap' || d.mode === 'warn')]); while (P.length > 2 && P[0][0] < ms - 700) P.shift(); }
    function late(w, b, g0, ev) {
      const d = w.dragon; if (!d || d.safe > 0 || !(d.mode === 'hunt' || d.mode === 'leap' || d.mode === 'warn')) return false; const P = d.past;
      for (let g = Math.max(1, g0, b.tail + 1); g < b.n; g++) {
        const laid = b.lt && b.lt[g]; if (laid === undefined || (b.cut && b.cut[g]) || Sim.gapSeg(b, g)) continue; const y = b.py[g] + b.pj[g];
        for (let k = 1; k < P.length; k++) {
          const p = P[k - 1], q = P[k]; if (q[0] <= laid || !p[4] || !q[4] || y + 1.35 < q[3] - 2.3 || y > q[3] + 2.3) continue;
          const f = Sim.segT(p[1], p[2], q[1], q[2], b.px[g - 1], b.pz[g - 1], b.px[g], b.pz[g]); if (f < 0 || p[0] + (q[0] - p[0]) * f <= laid) continue;
          hurt(w, d, b, g, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f, ev); return true;
        }
      }
      return false;
    }

    // ---------------------------------------------------------------- the computer riders
    // They ride to and fro in front of its nose, so that their trails lie across its way, and keep off its body and its fire.
    const OFFS = [-1.3, -0.75, -0.38, -0.15, 0, 0.15, 0.38, 0.75, 1.3], WHEN = [0.25, 0.5, 0.8, 1.15];
    const NEAR = [];                                               // (the pieces of its body he has to mind right now: x, z, how wide)
    function danger(d, b, a) {
      const vx = Math.cos(a) * b.speed, vz = -Math.sin(a) * b.speed, dx = Math.cos(d.h) * d.s, dz = -Math.sin(d.h) * d.s; let bad = 0;
      for (const t of WHEN) {
        const x = b.x + vx * t, z = b.z + vz * t, near = 1.5 - t, hd = Math.hypot(d.x + dx * t + Math.cos(d.h) * 2 - x, d.z + dz * t - Math.sin(d.h) * 2 - z); if (d.y < 8 && hd < 11) bad += (11 - hd) * 9 * near;
        if (d.mode === 'fire' || (d.mode === 'warn' && d.t > 0.3 + 0.4 * b.aggro)) { const q = Math.hypot(x - d.x, z - d.z); if (q < FLAME + 6 && Math.abs(angle(Math.atan2(-(z - d.z), x - d.x) - d.h)) < WIDE + 0.16) bad += 60 * near; }
        for (let k = 0; k < NEAR.length; k += 3) { const dx = NEAR[k] - x, dz = NEAR[k + 1] - z, r = NEAR[k + 2], q = dx * dx + dz * dz; if (q < r * r) bad += (r - Math.sqrt(q)) * 22 * near; }
      }
      return bad;
    }
    function think(w, b) {
      const d = w.dragon; if (!d) return;
      const fx = Math.cos(d.h), fz = -Math.sin(d.h), ahead = (b.x - d.x) * fx + (b.z - d.z) * fz, side = -(b.x - d.x) * fz + (b.z - d.z) * fx;
      if (!b.wing) { b.wing = b.id % 2 ? 1 : -1; b.lead = 16 + 26 * b.aggro; }
      const busy = (w.time + b.id * 5.3) % 16 < 5.2;                             // they take turns: two or three are at it, the others keep their distance
      if (ahead > 0 && side * b.wing > 17) b.wing = -b.wing;                      // across: now back again
      const front = d.mode === 'intro' ? 60 : b.lead + d.s * 0.35, s = ahead > 6 ? b.wing * 26 : Math.sign(side || b.wing) * 34; let gx = d.x + fx * front - fz * s, gz = d.z + fz * front + fx * s;
      if (!busy) { const a = Math.atan2(b.z - d.z, b.x - d.x) + 0.7 * b.wing; gx = d.x + Math.cos(a) * 88; gz = d.z + Math.sin(a) * 88; }
      if (d.mode === 'dying') { gx = d.x + Math.cos(b.id) * 60; gz = d.z + Math.sin(b.id) * 60; }
      if (!b.pw && w.spots) for (const p of w.spots) { const q = p.active ? Math.hypot(p.x - b.x, p.z - b.z) : 1e9; if (q < 90 && !w.bikes.some(m => m !== b && m.alive && !m.pw && Math.hypot(p.x - m.x, p.z - m.z) < q)) { gx = p.x; gz = p.z; } }
      const lim = w.HALF - 26; gx = clamp(gx, -lim, lim); gz = clamp(gz, -lim, lim);
      NEAR.length = 0; { const R = b.speed * 1.2 + 9; for (let k = 2; k < d.sn; k += 2) { const o = k * 3, r = BODY * fat(k * SP / d.len) + 4.6; if (d.S[o + 1] <= r + 1 && Math.abs(d.S[o] - b.x) < R && Math.abs(d.S[o + 2] - b.z) < R) NEAR.push(d.S[o], d.S[o + 2], r); } }
      const go = Math.atan2(-(gz - b.z), gx - b.x); let best = -1e9, off = 0;
      for (const o of OFFS) {
        const a = b.h + o, free = Sim.ray(w, b, b.x, b.z, a, 60), tx = b.x + Math.cos(a) * 20, tz = b.z - Math.sin(a) * 20;
        const v = free * 0.8 - Math.abs(o) * 4 + Math.random() * (4 + b.chaos) + 36 * Math.max(0, 1 - Math.abs(angle(go - a)) / 1.5) - Math.max(0, Math.max(Math.abs(tx), Math.abs(tz)) - (w.HALF - 34)) * 0.9 - danger(d, b, a);
        if (v > best) { best = v; off = o; }
      }
      const front0 = Sim.ray(w, b, b.x, b.z, b.h, 40); b.aiSteer = -clamp(off / 0.5, -1, 1); b.aiBoost = false; b.aiBrake = front0 < 24;
    }
    // ---------------------------------------------------------------- over the network
    // What the server says about it 30 times a second. p: the last bits of its way (x, y, z each), f: the number of the first of them
    const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
    function pack(d, points = 6) {
      const f = Math.max(0, d.n - points), p = []; for (let g = f; g < d.n; g++) p.push(r2(d.px[g]), r2(d.py[g]), r2(d.pz[g]));
      return { x: r3(d.x), y: r3(d.y), z: r3(d.z), h: r3(angle(d.h)), s: r2(d.s), tr: r3(d.tr), v: r2(d.mode === 'leap' ? d.vy : d.vyNow || 0), m: MODES.indexOf(d.mode), t: r2(d.t), hp: d.hp, r: d.rest > 0 ? r2(d.rest) : undefined, g: d.tgt, e: d.held ? 1 : undefined, a: d.dash > 0 ? 1 : undefined, o: d.forced ? 1 : undefined, f, p };
    }
    // ... and what a page makes of it: its way first, the moment itself is up to js/remote.js
    function unpack(d, m) {
      for (let k = 0; k + 2 < m.p.length; k += 3) {
        const g = m.f + k / 3, x = m.p[k], y = m.p[k + 1], z = m.p[k + 2]; if (g < d.n) continue;
        if (g > d.n && d.n) { const n = g - d.n + 1, x0 = d.px[d.n - 1], y0 = d.py[d.n - 1], z0 = d.pz[d.n - 1]; if (n > 400) return; for (let i = 1; i < n; i++) point(d, x0 + (x - x0) * i / n, y0 + (y - y0) * i / n, z0 + (z - z0) * i / n); }      // (messages that never arrived)
        point(d, x, y, z);
      }
      d.mode = MODES[m.m] || 'hunt'; d.hp = m.hp; d.rest = m.r || 0; d.restMax = LEVELS[d.lv - 1].rest; d.tgt = m.g; d.held = !!m.e; d.dash = m.a ? 1 : 0; d.forced = !!m.o; d.rage = d.hp <= d.max / 3;
    }
    // somebody comes in while the fight is on: only the part of its way that the message knows
    function adopt(d, m) { for (const k of ['px', 'py', 'pz', 'pd']) d[k] = new Array(m.f).fill(k === 'pd' ? 0 : m.p['pxpypz'.indexOf(k) / 2] || 0); d.n = m.f; d.odo = 0; unpack(d, m); d.len = lengthOf(d); }
    // Where a rider comes back: away from the dragon, on his way towards the middle
    function spot(w, b) {
      const d = w.dragon, H = w.HALF; let best = null, bs = -1e9;
      for (let k = 0; k < 24; k++) {
        const x = (Math.random() - 0.5) * H * 1.4, z = (Math.random() - 0.5) * H * 1.4; if (Sim.nearRamp(w, x, z, 12)) continue;
        let q = 1e9; for (let i = 0; i < d.sn; i += 3) q = Math.min(q, Math.hypot(d.S[i * 3] - x, d.S[i * 3 + 2] - z));
        const h = Math.atan2(z, -x) + (Math.random() - 0.5) * 0.8, s = -Math.abs(q - 110) + Math.min(50, Sim.ray(w, b, x, z, h, 60)) * 0.6; if (s > bs) { bs = s; best = { x, z, h }; }
      }
      return best || { x: 0, z: H * 0.6, h: Math.PI / 2 };
    }
    return { start, fly, go, tick, spine, touch, think, spot, late, remember, lengthOf, pack, unpack, adopt };
  }
  // the powers that make sense here, in the order the three spots hand them out (as js/sim.js PW.CYCLE; never a rocket)
  const POWERS = ['magnet', 'speed', 'stealth', 'decoy', 'jump', 'ghost', 'magnet', 'speed', 'stealth', 'decoy', 'jump', 'ghost'];
  return { create, LEVELS, RULES, POWERS, SP, MAXN, BODY, HOVER, NOSE, FLAME, WIDE, WARN, FIRE, DYING, HURT, FALL, fat, angle };
});
