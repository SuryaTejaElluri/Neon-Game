// =====================================================================
// Dragon fight: everyone together against one giant dragon. Its rules, shared by the race page and the server
// (UMD: window.NRDragon / require()). How it looks: js/dragon-view.js, the two weapons and the explosions: js/dragon-fx.js.
//
// All riders are one side (team 0), so no trail hurts a rider (js/sim.js mates). Three things hurt the DRAGON: every trail its head
// runs into, the cannon and the rocket (the only two powers here). It gets shorter with its health.
// It knocks riders out with its bite, its body, its fire and its dive.
//   hunt : goes after one rider. A trail in its way it sees in time, it leaps over ...
//   leap : ... high through the air. After that it is tired for a while and can't leap: the moment to cut it off
//   warn : it stops short, throws its head up (a red fan on the floor shows where the fire will go), then
//   fire : ... it breathes fire. The fire burns trails away too
//   hurt : it ran into a trail; then it leaps away (no trail can hurt it until it has landed)
//   stun : boxed in by trails on all sides, or shot out of the sky: it lies there for a moment. Cannon shots do three times the damage now
//   rise, sky : at half its health it takes to the air and circles over the arena. No trail reaches it there: it has to be shot down in time
//   aim, dive : ... or it picks a rider (a red circle on the floor) and comes down on him. Whoever is in the circle is out
//   fall : shot down. It drops to the floor and is stunned
//   dying, dead
// Weak spot: now and then a patch on its body glows for some seconds. A rocket there does three times the damage, and puts the light out.
//
//   const D = NRDragon.create(Sim)
//   D.start(w, level)            a new dragon for this round -> w.dragon. It comes down from the sky during the countdown
//   D.fly(w, left)               before GO: where it is `left` seconds before the start (the same on every machine)
//   D.tick(w, T)                 one step (practice and the server) -> events: { e: 'hit' | 'leap' | 'land' | 'stun' | 'rise' | 'slam' | 'dying' | 'down' ... }
//   D.spine(d)                   its body: d.S, a point every SP metres from the head back (x, y, z), d.sn of them
//   D.touch(d, x, y, z)          does it get a rider there? 'bite' | 'body' | 'fire' | null
//   D.slammed(w, e, b, y)        was he in the circle when it came down (event 'slam')?
//   D.think                      how the computer riders ride (js/sim.js calls it for w.think)
//   D.spot(w, b)                 where a rider comes back
//   D.aim(d, type, x, y, z, yaw) what a rider who looks that way has in his sights: { u: where on its body (0 head, 1 tail), x, y, z, q: metres, weak } or null
//   D.clear(w, x, y, z, X, Y, Z) is there no ramp between these two points?
//   D.fireWeapon(w, b, type, o)  a shot -> w.shots. o: x, y, z, h, s of the bike, yaw: which way he aims, u, weak: what at (aim), id
//   D.weaponTick(w, T, opt)      moves the shots -> events: { e: 'boom', why: 'dragon' | 'ground' | 'wall' | 'fuel' ... } and what they did to the dragon
//                                (opt.judge false: a page online. Its shots fly and burst, but only the server's count)
//   D.aiWeapon(w, b, T)          a computer rider with a weapon: fire now? -> { u, weak, yaw } or null
//   D.pack(d) / D.unpack(d, m)   what the server tells the pages about it (D.adopt: to one who comes in while the fight is on)
// =====================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NRDragon = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // The three dragons, one after the other. hp: its health (see HURTS); rest: how long it is tired after a leap (s); fire: from / to
  // how long until its next fire (s); dash: the same for its quick bites; len: its length in metres with its last bit of health and with all of it;
  // weak: its weak spot glows so long, then not for so long (s); sky: so long it circles (s), so many hits bring it down; stun: how long it lies there (s)
  const LEVELS = [
    { name: 'GOLDEN DRAGON', hp: 2300, speed: 42, turn: 1.15, rest: 4.5, fire: [7, 11],    dash: [4, 7],     len: [36, 92],  weak: [5.5, 7],  sky: [15, 9], stun: 4 },
    { name: 'ICE DRAGON',    hp: 2900, speed: 46, turn: 1.35, rest: 3.6, fire: [4.5, 7.5], dash: [2.6, 5],   len: [38, 108], weak: [4.8, 8],  sky: [14, 11], stun: 3.5 },
    { name: 'SHADOW DRAGON', hp: 3400, speed: 50, turn: 1.55, rest: 2.8, fire: [3, 5.5],   dash: [1.6, 3.6], len: [40, 124], weak: [4.2, 9],  sky: [13, 12], stun: 3 },
  ];
  const RULES = {
    HALF: 246,                       // the arena is a little smaller than usual: the dragon is never far
    LIVES: 10, MORE: 2,              // every knockout costs the team a life; when they are gone, the dragon wins. MORE: for every further person in the team
    BACK_MS: 4000,                   // so long until a rider comes back
    INTRO_MS: 6400,                  // before a round: it comes down from the sky, then 3, 2, 1
    SPOT: 10,                        // so long until a spot has a new weapon (s)
    AFTER_MS: 7200,                  // after a dragon is down: its last blow once more in slow motion, then the next one comes
  };
  // What hurts it how much. BRAVE: a trail laid right in front of its nose. CRIT: a rocket on the weak spot, a cannon shot while it is stunned
  const HURTS = { trail: 120, cannon: 30, rocket: 80, freeze: 50, BRAVE: 2, CRIT: 3 };
  // Freeze: so long it is slow and stiff and cannot leap (s), and how much of its speed and its turning is left. Light Wall: a trail like any other
  const ICE = { T: 3.4, SPEED: 0.5, TURN: 0.6, FAR: 56 };
  // The two weapons (how many shots, how quickly one after the other: js/sim.js WPN). FAR: how far they reach (m), CONE: how far off the way you look
  // they still find it (radians), TURN: how sharply a shot follows it (radians/s), SKY: for how many hits it counts while the dragon is in the air
  const GUNS = {
    cannon: { SPEED: 210, FAR: 170, CONE: 0.4, TURN: 1.5, LIFE: 1.15, R: 0.9, SKY: 1 },
    rocket: { SPEED: 104, FAR: 270, CONE: 0.55, TURN: 3.3, LIFE: 6, R: 0.9, SKY: 2, ACC: 130, POP: 0.24, LOCK: 0.35 },
  };
  const SHOULDER = [0.35, 1.95, 0.95];   // where a weapon floats beside its rider: in front, up, to his right (m)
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
  // Boxed in: it looks around in RAYS directions. When a trail (or the fence) is in the way within R metres in NEED of them, it is trapped
  const CAGE = { RAYS: 18, R: 44, NEED: 16, PAUSE: 9 };
  // Its flight: how high, how wide a circle; so long the red circle shows before it dives, how fast it comes down, how wide the circle is
  const AIR = { H: 30, R: 58, WARN: 1.2, DIVE: 86, SLAM: 15 };
  const WEAK = { FROM: 0.16, TO: 0.5, WIDE: 7 };         // where on its body the weak spot can be, how far beside it a rocket still counts (m)

  const MODES = ['intro', 'hunt', 'leap', 'warn', 'fire', 'hurt', 'dying', 'dead', 'stun', 'rise', 'sky', 'aim', 'dive', 'fall'];
  const UP = { rise: 1, sky: 1, aim: 1, dive: 1, fall: 1 };             // in the air: no trail reaches it
  const angle = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), between = (a, b) => a + Math.random() * (b - a);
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
    // the middle of its body at u (0: head, 1: tip of the tail) -> out.x, y, z
    function place(d, u, out) {
      const k = clamp(u * d.len / SP, 0, d.sn - 1.01), i = Math.floor(k), f = k - i, a = i * 3, S = d.S;
      out.x = S[a] + (S[a + 3] - S[a]) * f; out.y = S[a + 1] + (S[a + 4] - S[a + 1]) * f; out.z = S[a + 2] + (S[a + 5] - S[a + 2]) * f; return out;
    }
    // ... and where that part of it will be in t seconds: its body follows its head
    function later(d, u, t, out) {
      const m = u * d.len - d.s * t; if (m >= 0) return place(d, m / d.len, out);
      place(d, 0, out); out.x -= Math.cos(d.h) * m; out.z += Math.sin(d.h) * m; return out;
    }

    // ---------------------------------------------------------------- the start: it comes down from the sky in a spiral
    // The whole way is known beforehand, so every machine shows the same. The head follows it until GO.
    function start(w, lv) {
      lv = clamp(lv | 0, 1, LEVELS.length);
      const P = LEVELS[lv - 1], d = {
        lv, hp: P.hp, max: P.hp, x: 0, y: 0, z: 0, h: 0, s: SKY.SPEED, tr: 0, vy: 0, mode: 'intro', t: 0, clock: 0, tgt: -1, tgtT: 0, mad: -1, madT: 0,
        rest: 0, ice: 0, fireIn: 6, dash: 0, dashIn: 4, safe: 0, len: P.len[1], px: [], py: [], pz: [], pd: [], n: 0, odo: 0, S: new Float32Array(MAXN * 3), sn: 0, ex: null, exN: 0, x0: 0, y0: 0, z0: 0, h0: 0, burnT: 0, past: [],
        weakU: 0.3, weakT: 0, weakIn: 7, cage: 0, cageT: 0, cageIn: 3, stunFor: 0, big: false, flown: false, sky: 0, skyT: 0, cx: 0, cz: 0, round: 1, mark: null,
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
    // the first trail along a line (0..1 of the way, or 2). y: how high its head is there
    const HIT = { t: 2, o: null, g: 0 };
    function trailAt(w, ax, az, bx, bz, y) {
      HIT.t = 2; HIT.o = null; const N = w.GN, H = w.HALF, cl = v => clamp(Math.floor((v + H) / C.GC), 0, N - 1); w.stamp++;
      const L = Math.hypot(bx - ax, bz - az), steps = Math.max(1, Math.ceil(L / (C.GC * 0.5)));
      for (let s = 0; s <= steps; s++) {
        const px = ax + (bx - ax) * s / steps, pz = az + (bz - az) * s / steps, ci = cl(pz) * N + cl(px); if (w.stampArr[ci] === w.stamp) continue; w.stampArr[ci] = w.stamp;
        for (const ref of w.cells[ci]) {
          const o = Sim.trailOf(w, (ref / 1e7) | 0), g = ref % 1e7; if (!o || g - 1 < o.tail || g >= o.n || (o.cut && o.cut[g])) continue;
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
      const M = d.mode; d.gap = 1e9; if (M === 'dying' || M === 'dead' || M === 'intro' || M === 'fall' || (M === 'stun' && d.big && d.t < 0.8)) return null;      // (it just dropped out of the sky: time to get off)
      const m = y + 0.9, fx = Math.cos(d.h), fz = -Math.sin(d.h), a = clamp((x - d.x) * fx + (z - d.z) * fz, -1, NOSE - 1.5);
      if (Math.abs(m - d.y) < 3.1 && Math.hypot(d.x + fx * a - x, d.z + fz * a - z) < (M === 'stun' ? 2.4 : HEAD)) return M === 'stun' ? 'body' : 'bite';
      if (inFlame(d, x, y, z)) return 'fire';
      const S = d.S;                                                 // (gap: how close he came to it, for a close call)
      for (let k = 1; k < d.sn; k++) {
        const o = k * 3, u = (k - 0.5) * SP / d.len; if (u >= 1) break;
        const ax = S[o - 3], az = S[o - 1], ex = S[o] - ax, ez = S[o + 2] - az, L2 = ex * ex + ez * ez || 1, t = clamp(((x - ax) * ex + (z - az) * ez) / L2, 0, 1), q = Math.hypot(ax + ex * t - x, az + ez * t - z); if (q > 9) continue;
        const r = BODY * fat(u) * 0.8, by = S[o - 2] + (S[o + 1] - S[o - 2]) * t; if (Math.abs(m - by) > r + 0.8) continue;
        if (q < r + 0.55) return 'body'; d.gap = Math.min(d.gap, q - r - 0.55);
      }
      return null;
    }
    const slammed = (w, e, b, y) => b.alive && !Sim.shielded(b) && Math.hypot(b.x - e.x, b.z - e.z) < AIR.SLAM && Math.abs(y - floorY(w, e.x, e.z)) < 4;
    // How much it is boxed in: 0..1 of what it takes. d.ends: how far it is to the next trail in every direction (0: nothing there)
    function boxed(w, d) {
      const E = w.HALF - 1; let n = 0, trails = 0; const ends = d.ends || (d.ends = new Array(CAGE.RAYS).fill(0));
      for (let k = 0; k < CAGE.RAYS; k++) {
        const a = d.h + k / CAGE.RAYS * Math.PI * 2, bx = d.x + Math.cos(a) * CAGE.R, bz = d.z - Math.sin(a) * CAGE.R, t = trailAt(w, d.x, d.z, bx, bz, HOVER);
        ends[k] = t <= 1 ? t * CAGE.R : 0; if (t <= 1) { n++; trails++; } else if (Math.abs(bx) > E || Math.abs(bz) > E) n++;
      }
      return trails * 2 < CAGE.RAYS ? Math.min(0.5, n / CAGE.NEED) : n / CAGE.NEED;
    }

    // ---------------------------------------------------------------- one step of the dragon
    // whom it goes after: somebody near and in front of it, and rather the one who has just shot it
    function pick(w, d) {
      let best = -1, bs = 1e9;
      for (const b of w.bikes) {
        if (!b.alive) continue; const dx = b.x - d.x, dz = b.z - d.z, q = Math.hypot(dx, dz);
        let s = (q + 30 * Math.abs(angle(Math.atan2(-dz, dx) - d.h))) * (b.id === d.tgt ? 0.72 : 1) * (b.id === d.mad && d.madT > 0 ? 0.5 : 1); if (Sim.shielded(b)) s += 90; if (s < bs) { bs = s; best = b.id; }
      }
      d.tgt = best;
    }
    const target = (w, d) => { const o = d.tgt >= 0 && w.bikes[d.tgt]; return o && o.alive ? o : null; };
    // somebody it could reach with its fire
    const inReach = (w, d) => w.bikes.some(b => { if (!b.alive || Sim.shielded(b)) return false; const dx = b.x - d.x, dz = b.z - d.z, q = Math.hypot(dx, dz); return q > 13 && q < 42 && Math.abs(angle(Math.atan2(-dz, dx) - d.h)) < 0.5; });
    function leap(d, forced, ev) { d.mode = 'leap'; d.t = 0; d.vy = forced ? FLEE : LEAP; d.forced = forced; ev.push({ e: 'leap', x: d.x, y: d.y, z: d.z }); }
    function breathe(d, ev) { d.mode = 'warn'; d.t = 0; d.dash = 0; ev.push({ e: 'warn', x: d.x, z: d.z }); }
    // An ice wave of b from (x, z) reaches it. In the air it is out of its reach
    function chill(w, b, x, z, ev) {
      const d = w.dragon; if (!d || d.y > 12 || !['hunt', 'leap', 'warn', 'fire', 'hurt', 'stun'].includes(d.mode)) return false; let near = 1e9; for (let i = 0; i < d.sn; i += 2) near = Math.min(near, Math.hypot(d.S[i * 3] - x, d.S[i * 3 + 2] - z)); if (near > ICE.FAR) return false;
      d.ice = ICE.T; d.dash = 0; d.fireIn = Math.max(d.fireIn, ICE.T); if (d.mode === 'warn') { d.mode = 'hunt'; d.t = 0; } harm(d, b.id, HURTS.freeze, 'freeze', undefined, d.x, d.y, d.z, ev); return true;
    }
    // It lies there. big: it fell out of the sky (that takes longer)
    function stun(w, d, big, ev) {
      d.mode = 'stun'; d.t = 0; d.big = big; d.dash = 0; d.cage = 0; d.cageIn = CAGE.PAUSE; d.stunFor = LEVELS[d.lv - 1].stun + (big ? 1.5 : 0);
      if (w.spots) w.spots.only = null; ev.push({ e: 'stun', x: d.x, y: d.y, z: d.z, big: big ? 1 : undefined, h: d.h, ends: big ? undefined : d.ends.map(v => Math.round(v * 10) / 10) });
    }
    const wantsUp = d => !d.flown && d.hp <= d.max / 2;
    // Up into the air. All power spots come back at once: everybody needs something to shoot with
    function rise(w, d, ev) {
      const P = LEVELS[d.lv - 1]; d.mode = 'rise'; d.t = 0; d.flown = true; d.sky = P.sky[1]; d.skyT = P.sky[0]; d.dash = d.cage = d.safe = 0; d.vy = 4; middle(w, d, 1);
      const a = Math.atan2(d.z - d.cz, d.x - d.cx); d.round = -Math.sin(a) * Math.cos(d.h) - Math.cos(a) * Math.sin(d.h) >= 0 ? 1 : -1;
      if (w.spots) w.spots.only = Object.keys(GUNS); for (const s of w.spots || []) if (!s.active || !GUNS[s.type]) { s.active = false; s.timer = 0; } ev.push({ e: 'rise', x: d.x, y: d.y, z: d.z });
    }
    // the middle of its circle: where the riders are
    function middle(w, d, k) {
      let x = 0, z = 0, n = 0; for (const b of w.bikes) if (b.alive) { x += b.x; z += b.z; n++; } if (!n) return; const E = w.HALF - 125;
      d.cx += (clamp(x / n, -E, E) - d.cx) * k; d.cz += (clamp(z / n, -E, E) - d.cz) * k;
    }
    // Whom it dives at, and where he will be then. The circle stays where it is, so he can get out of it
    function choose(w, d, ev) {
      let best = null, bs = 1e9;
      for (const b of w.bikes) { if (!b.alive || Sim.shielded(b)) continue; const dx = b.x - d.x, dz = b.z - d.z, s = Math.abs(Math.hypot(dx, dz) - 60) + 26 * Math.abs(angle(Math.atan2(-dz, dx) - d.h)) - (b.id === d.mad && d.madT > 0 ? 25 : 0); if (s < bs) { bs = s; best = b; } }
      if (!best) return false; const t = AIR.WARN + Math.hypot(best.x - d.x, best.z - d.z, AIR.H) / AIR.DIVE, E = w.HALF - 16;
      d.mark = { x: clamp(best.x + Math.cos(best.h) * best.speed * t, -E, E), z: clamp(best.z - Math.sin(best.h) * best.speed * t, -E, E) }; d.tgt = best.id; d.mode = 'aim'; d.t = 0; ev.push({ e: 'aim', x: d.mark.x, z: d.mark.z }); return true;
    }
    // Fire: every trail in the fan burns away
    function burn(w, d) {
      const N = w.GN, H = w.HALF, cl = v => clamp(Math.floor((v + H) / C.GC), 0, N - 1), R = FLAME * Math.min(1, d.t / 0.35), fx = Math.cos(d.h), fz = -Math.sin(d.h), mx = d.x + fx * R / 2, mz = d.z + fz * R / 2, Q = R / 2 + 6; let out = null;
      for (let cx = cl(mx - Q); cx <= cl(mx + Q); cx++) for (let cz = cl(mz - Q); cz <= cl(mz + Q); cz++) for (const ref of w.cells[cz * N + cx]) {
        const o = Sim.trailOf(w, (ref / 1e7) | 0), g = ref % 1e7; if (!o || g - 1 < o.tail || g >= o.n || (o.cut && o.cut[g]) || !inFlame(d, o.px[g], o.py[g] + o.pj[g], o.pz[g])) continue;
        (o.cut || (o.cut = []))[g] = 1; out = out || {}; const r = out[o.id] || (out[o.id] = [g, g]); r[0] = Math.min(r[0], g); r[1] = Math.max(r[1], g);
      }
      return out;
    }
    // It loses n of its health. how: 'trail' | 'cannon' | 'rocket', crit: 'brave' | 'weak' | 'stun'. false: that was the last blow
    function harm(d, by, n, how, crit, x, y, z, ev, more) {
      n = Math.min(n, d.hp); d.hp -= n; ev.push({ e: 'hit', by, n, w: how, c: crit, x, y, z, hp: d.hp, ...more });
      if (d.hp > 0) return true; d.mode = 'dying'; d.t = 0; d.mark = null; d.weakT = 0; ev.push({ e: 'dying', by, w: how, x, y, z }); return false;
    }
    // its nose ran into a trail
    function cut(w, d, o, g, x, z, ev) {
      const by = !o ? -1 : o.decoyOf !== undefined ? o.decoyOf : o.id, brave = o && w.time - (o.wall ? o.born : o.pt[g]) < BRAVE; d.safe = 9;
      if (harm(d, by, HURTS.trail * (brave ? HURTS.BRAVE : 1), 'trail', brave ? 'brave' : undefined, x, d.y, z, ev, { holes: Sim.holeAt(w, x, z, null, 5) })) { d.mode = 'hurt'; d.t = 0; }
    }
    function tick(w, T) {
      const d = w.dragon, ev = []; if (!d || d.mode === 'intro' || d.mode === 'dead') return ev;
      const P = LEVELS[d.lv - 1], rage = d.hp <= d.max / 3, wild = rage ? 1.1 : 1; d.rage = rage;
      d.x0 = d.x; d.y0 = d.y; d.z0 = d.z; d.h0 = d.h; d.t += T; d.clock += T;
      if (d.mode !== 'leap' && d.rest > 0) d.rest = Math.max(0, d.rest - T); if (d.fireIn > 0 && d.mode === 'hunt') d.fireIn -= T; if (d.safe > 0) d.safe -= T; if (d.dashIn > 0) d.dashIn -= T; if (d.dash > 0) d.dash = d.mode === 'hunt' ? d.dash - T : 0; if (d.madT > 0) d.madT -= T; if (d.ice > 0) d.ice -= T; const cold = d.ice > 0;
      { const L = lengthOf(d); d.len += clamp(L - d.len, -26 * T, 26 * T); }
      // the weak spot: lit for a while, then somewhere else
      if (d.weakT > 0) { if ((d.weakT -= T) <= 0) { d.weakT = 0; d.weakIn = P.weak[1]; } } else if (d.mode !== 'dying' && (d.weakIn -= T) <= 0) { d.weakT = P.weak[0]; d.weakU = between(WEAK.FROM, WEAK.TO); ev.push({ e: 'weak' }); }
      if ((d.tgtT -= T) <= 0) { d.tgtT = 0.3; if (!UP[d.mode]) pick(w, d); }
      // boxed in on all sides? Then it lies down
      if (d.cageIn > 0) d.cageIn -= T;
      if ((d.mode === 'hunt' || d.mode === 'warn' || d.mode === 'fire') && d.cageIn <= 0 && d.y < 6) { if ((d.cageT -= T) <= 0) { d.cageT = 0.1; d.cage = boxed(w, d); if (d.cage >= 1) stun(w, d, false, ev); } } else d.cage = 0;
      const o = target(w, d), fx0 = Math.cos(d.h), fz0 = -Math.sin(d.h); let want = d.h, turn = P.turn * wild * (cold ? ICE.TURN : 1), speed = P.speed * wild * (cold ? ICE.SPEED : 1), up = HOVER + 0.4 * Math.sin(d.clock * 2.1), away = 1e9, off = 0;
      if (o) {                                                     // where he will be, not where he is
        const q = Math.hypot(o.x - d.x, o.z - d.z), lead = Math.min(0.8, q / (d.s * 1.8)), ax = o.x + Math.cos(o.h) * o.speed * lead, az = o.z - Math.sin(o.h) * o.speed * lead;
        want = Math.atan2(-(az - d.z), ax - d.x) + 0.2 * Math.sin(d.clock * 1.6); away = Math.hypot(o.x - d.x, o.z - d.z); off = Math.abs(angle(Math.atan2(-(o.z - d.z), o.x - d.x) - d.h));
      } else want = Math.atan2(d.z, -d.x) + 0.6 * Math.sin(d.clock * 0.7);         // nobody there: it circles
      if (d.mode === 'hunt' && wantsUp(d) && d.y < 6) rise(w, d, ev);
      else if (d.mode === 'hunt') {
        const see = trailAt(w, d.x + fx0 * NOSE, d.z + fz0 * NOSE, d.x + fx0 * (NOSE + SEE), d.z + fz0 * (NOSE + SEE), d.y) * SEE;
        if (see <= SEE && see > SHORT && d.rest <= 0 && !cold) { if (d.fireIn <= 0) breathe(d, ev); else leap(d, false, ev); }      // over it, or burn it away
        else if (d.rest > 0 || cold) {                                     // tired: slower, and all it can do is brake and turn away
          speed *= 0.88; if (see <= SEE) {
            let best = -1e9; for (const k of AROUND) { const a = d.h + k, v = Math.min(1, trailAt(w, d.x, d.z, d.x + Math.cos(a) * 46, d.z - Math.sin(a) * 46, d.y)) - Math.abs(k) * 0.12; if (v > best) { best = v; want = a; } }
            if (see < 20) { speed = 24; turn *= 1.25; }
          }
        } else if (d.fireIn <= 0 && inReach(w, d)) breathe(d, ev);
        else if (d.dashIn <= 0 && !cold && o && away < 34 && off < 0.3 && see > SEE) { d.dash = DASH; d.dashIn = between(...P.dash); ev.push({ e: 'dash', x: d.x, z: d.z }); }
        if (d.dash > 0) { speed += RUSH; turn *= 1.15; }
      }
      if (d.mode === 'warn') { speed = 24; turn *= 0.8; up += 2.4; if (d.t >= WARN) { d.mode = 'fire'; d.t = 0; d.burnT = 0; ev.push({ e: 'fire', x: d.x, z: d.z }); } }
      else if (d.mode === 'fire') {
        speed = 18; turn = 0.5; up += 1.2; if ((d.burnT -= T) <= 0) { d.burnT = 0.2; const holes = burn(w, d); if (holes) ev.push({ e: 'burn', holes }); }
        if (d.t >= FIRE) { d.mode = 'hunt'; d.t = 0; d.fireIn = between(...P.fire) * (rage ? 0.7 : 1); }
      } else if (d.mode === 'hurt') { speed = 28; turn *= 0.3; up += 1.8; if (d.t >= HURT) { if (wantsUp(d)) rise(w, d, ev); else leap(d, true, ev); } }
      else if (d.mode === 'stun') { speed = turn = 0; up = HOVER - 0.5; if (d.t >= d.stunFor) { if (wantsUp(d)) rise(w, d, ev); else { d.safe = 9; leap(d, true, ev); } } }
      else if (d.mode === 'dying') { speed = 34; turn = 1.5; want = d.h + 1; up = 20; if (d.t >= DYING) { d.mode = 'dead'; ev.push({ e: 'down', x: d.x, y: d.y, z: d.z }); return ev; } }
      const high = UP[d.mode] && d.mode !== 'fall';                   // ---- in the air, and it can fly
      if (UP[d.mode]) for (const s of w.spots || []) if (!s.active && s.timer > 2.5) s.timer = 2.5;
      if (d.mode === 'rise' || d.mode === 'sky') {
        middle(w, d, T * 0.4); const rx = d.x - d.cx, rz = d.z - d.cz, r = Math.hypot(rx, rz) || 1, k = clamp((r - AIR.R) / 28, -1, 1), vx = -rz / r * d.round - rx / r * k, vz = rx / r * d.round - rz / r * k;
        want = Math.atan2(-vz, vx); speed = P.speed + 4; turn = 1.5; up = AIR.H + 3 * Math.sin(d.clock * 0.9);
        if (d.mode === 'rise') { if (d.y > AIR.H - 6 || d.t > 3) { d.mode = 'sky'; d.t = 0; } } else if ((d.skyT -= T) <= 0 && !choose(w, d, ev)) d.skyT = 0.5;
      } else if (d.mode === 'aim') { want = Math.atan2(-(d.mark.z - d.z), d.mark.x - d.x); speed = 34; turn = 2.6; up = AIR.H + 5; if (d.t >= AIR.WARN) { d.mode = 'dive'; d.t = 0; ev.push({ e: 'dive', x: d.x, y: d.y, z: d.z }); } }
      // keep off the fence
      if (d.mode !== 'dive' && d.mode !== 'fall' && d.mode !== 'stun') { const E = w.HALF - 20, k = 46, ax = d.x + fx0 * k, az = d.z + fz0 * k; if (Math.abs(ax) > E || Math.abs(az) > E) { want = Math.atan2(d.z, -d.x); turn *= 1.35; } }
      const y0 = d.y, nx0 = d.x + fx0 * NOSE, nz0 = d.z + fz0 * NOSE;
      if (d.mode === 'dive') {                                       // straight down at the middle of the circle
        const dx = d.mark.x - d.x, dz = d.mark.z - d.z, dy = floorY(w, d.mark.x, d.mark.z) + HOVER - d.y, q = Math.hypot(dx, dz), L = Math.hypot(q, dy) || 1, k = Math.min(1, AIR.DIVE * T / L);
        if (q > 1) d.h += angle(Math.atan2(-dz, dx) - d.h) * Math.min(1, T * 14); d.tr = 0; d.s = AIR.DIVE * q / L; d.x += dx * k; d.y += dy * k; d.z += dz * k;
        if (k >= 1 || d.t > 2.5) {
          if (w.spots) w.spots.only = null; const m = d.mark; d.mode = 'hunt'; d.t = 0; d.mark = null; d.s = 40; d.vy = 0; d.rest = d.restMax = P.rest; d.safe = 0.4; d.fireIn = Math.max(d.fireIn, 3); d.cageIn = 1;
          ev.push({ e: 'slam', x: m.x, z: m.z, holes: Sim.holeAt(w, m.x, m.z, null, AIR.SLAM * 0.8) });
        }
      } else {
        if (d.mode === 'fall') { d.tr += (2.4 * d.round - d.tr) * Math.min(1, T * 4); speed = 16; } else { const tr = clamp(angle(want - d.h) * 2.6, -turn, turn); d.tr += (tr - d.tr) * Math.min(1, T * 7); }
        d.h += d.tr * T; d.s += clamp(speed - d.s, (d.mode === 'stun' ? -70 : -40) * T, 24 * T);
        d.x += Math.cos(d.h) * d.s * T; d.z -= Math.sin(d.h) * d.s * T; { const E = w.HALF - 7; d.x = clamp(d.x, -E, E); d.z = clamp(d.z, -E, E); }
        const fx = Math.cos(d.h), fz = -Math.sin(d.h);
        if (high) { d.vy += (clamp((up - d.y) * 1.7, -14, 21) - d.vy) * Math.min(1, T * 3.2); d.y += d.vy * T; }
        else {                                                       // how high: over the floor and the ramps, and over its own body
          let base = Math.max(floorY(w, d.x, d.z), floorY(w, d.x + fx * 9, d.z + fz * 9)) + up;
          if (d.mode !== 'stun') for (let k = 13; k < d.sn; k += 2) { const i = k * 3; if (d.S[i + 1] < 5.5 && Math.hypot(d.S[i] - d.x - fx * 9, d.S[i + 2] - d.z - fz * 9) < 6.5) { base = Math.max(base, d.S[i + 1] + 5); break; } }
          if (d.mode === 'leap') { d.vy -= FALL * T; d.y += d.vy * T; if (d.vy < 0 && d.y <= base) { d.y = base; d.mode = 'hunt'; d.t = 0; d.safe = d.forced ? 0.8 : 0.2; d.vy = 0; if (!d.forced) d.rest = d.restMax = P.rest; ev.push({ e: 'land', x: d.x, y: d.y, z: d.z }); } }
          else if (d.mode === 'fall') { d.vy -= FALL * T; d.y += d.vy * T; if (d.y <= base) { d.y = base; d.vy = 0; d.s = Math.min(d.s, 8); stun(w, d, true, ev); } }
          else d.y += (base - d.y) * (1 - Math.exp(-T * (d.mode === 'dying' ? 1.6 : 5)));
        }
      }
      const L = d.n - 1; if (Math.hypot(d.x - d.px[L], d.y - d.py[L], d.z - d.pz[L]) >= SP) point(d, d.x, d.y, d.z);
      spine(d); d.vyNow = (d.y - y0) / T;
      // its nose ran into a trail
      if (d.safe <= 0 && (d.mode === 'hunt' || d.mode === 'leap' || d.mode === 'warn')) {
        const bx = d.x + Math.cos(d.h) * NOSE, bz = d.z - Math.sin(d.h) * NOSE; if (trailAt(w, nx0, nz0, bx, bz, d.y) <= 1) cut(w, d, HIT.o, HIT.g, nx0 + (bx - nx0) * HIT.t, nz0 + (bz - nz0) * HIT.t, ev);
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
          cut(w, d, b, g, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f, ev); return true;
        }
      }
      return false;
    }

    // ---------------------------------------------------------------- the two weapons
    // (Here and not in js/sim.js: they have one target only, and they shoot up into the sky as well.)
    const Q = { x: 0, y: 0, z: 0 };
    // was: the place he had in his sights a moment ago (it stays there rather than hop to and fro)
    function aim(d, type, x, y, z, yaw, was) {
      const G = GUNS[type]; if (!d || !G || d.mode === 'intro' || d.mode === 'dying' || d.mode === 'dead') return null; let best = null, bs = 1e9;
      const see = (u, bonus, cone, weak) => {
        place(d, u, Q); const dx = Q.x - x, dz = Q.z - z, q = Math.hypot(dx, Q.y - y, dz); if (q > G.FAR || q < 2) return; const a = Math.abs(angle(Math.atan2(-dz, dx) - yaw)); if (a > cone) return;
        const s = a * 60 + q * 0.12 - bonus; if (s < bs) { bs = s; best = { u, x: Q.x, y: Q.y, z: Q.z, q, a, weak: !!weak }; }
      };
      const wide = G.CONE * (Math.hypot(d.x - x, d.z - z) < 30 ? 1.5 : 1);       // (close by it fills the picture)
      for (let k = 0; k <= 10; k++) see(k * 0.08, k ? 0 : 1.5, wide); if (was && !was.weak) see(was.u, 2.5, wide);
      if (type === 'rocket' && d.weakT > 0.2) see(d.weakU, 40, G.CONE * 1.2, true); return best;
    }
    function clear(w, x, y, z, X, Y, Z) { const n = Math.min(24, Math.ceil(Math.hypot(X - x, Z - z) / 5)); for (let i = 1; i < n; i++) { const f = i / n; if (Sim.rampY(w, x + (X - x) * f, z + (Z - z) * f) > y + (Y - y) * f) return false; } return true; }
    // turns a shot towards a point, by so much at most
    function steer(s, x, y, z, most) {
      let dx = x - s.x, dy = y - s.y, dz = z - s.z; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
      const a = Math.acos(clamp(dx * s.ux + dy * s.uy + dz * s.uz, -1, 1)), n = Math.sin(a); if (a < 1e-4) return; const k = Math.min(1, most / a), p = n > 1e-3 ? Math.sin((1 - k) * a) / n : 1 - k, q = n > 1e-3 ? Math.sin(k * a) / n : k;
      const X = s.ux * p + dx * q, Y = s.uy * p + dy * q, Z = s.uz * p + dz * q, l = Math.hypot(X, Y, Z) || 1; s.ux = X / l; s.uy = Y / l; s.uz = Z / l;
    }
    const facing = s => { s.h = Math.atan2(-s.uz, s.ux); s.pitch = Math.asin(clamp(s.uy, -1, 1)); };
    function fireWeapon(w, b, type, o) {
      const G = GUNS[type], d = w.dragon; if (!G) return null; const shots = w.shots || (w.shots = []), fx = Math.cos(o.h), fz = -Math.sin(o.h), yaw = o.yaw === undefined ? o.h : o.yaw;
      const s = { id: o.id !== undefined ? o.id : (w.shotSeq = (w.shotSeq || 0) + 1), type, own: b.id, age: 0, life: G.LIFE, dead: false, st: 'fly', u: o.u >= 0 ? Math.min(1, o.u) : -1, weak: !!o.weak, tgt: -1,
        x: o.x + fx * SHOULDER[0] - fz * SHOULDER[2], y: (o.y || 0) + SHOULDER[1], z: o.z + fz * SHOULDER[0] + fx * SHOULDER[2], s: G.SPEED, ux: Math.cos(yaw), uy: 0.02, uz: -Math.sin(yaw), h: yaw, pitch: 0 };
      if (type === 'cannon') {                                         // to where that part of it will be when the shot gets there
        if (s.u >= 0 && d) { let t = 0.2; for (let k = 0; k < 3; k++) { later(d, s.u, t, Q); t = Math.hypot(Q.x - s.x, Q.y - s.y, Q.z - s.z) / G.SPEED; } steer(s, Q.x, Q.y, Q.z, 9); }
      } else { s.s = Math.max(20, o.s || C.CRUISE); s.vh = o.h; const l = Math.hypot(1, 0.55); s.ux /= l; s.uy = 0.55 / l; s.uz /= l; if (s.u < 0) s.u = 0.2; }      // it pops up first, then it lights up. (Fired at nothing: it finds the dragon by itself)
      facing(s); shots.push(s); return s;
    }
    // How far along a step (0..1) a shot of radius r meets its body, or -1. BIT.u: where on its body
    const BIT = { u: 0 };
    function strike(d, x0, y0, z0, x1, y1, z1, r) {
      if (!d || d.mode === 'intro' || d.mode === 'dying' || d.mode === 'dead') return -1; const S = d.S, L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.max(1, Math.ceil(L / 1.1)), hx = d.x + Math.cos(d.h) * 1.6, hz = d.z - Math.sin(d.h) * 1.6;
      for (let i = 1; i <= n; i++) {
        const f = i / n, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f, z = z0 + (z1 - z0) * f; if (Math.hypot(x - hx, y - d.y, z - hz) < 2.9 + r) { BIT.u = 0; return f; }
        for (let k = 1; k < d.sn; k++) { const a = k * 3, ax = S[a] - x, az = S[a + 2] - z; if (ax > 5 || ax < -5 || az > 5 || az < -5) continue; const u = k * SP / d.len; if (u > 1) break; const ay = S[a + 1] - y, R = BODY * fat(u) + r; if (ax * ax + ay * ay + az * az < R * R) { BIT.u = u; return f; } }
      }
      return -1;
    }
    // a shot has hit it (the server's word, or practice)
    function wound(d, s, u, x, y, z, ev) {
      const weak = s.type === 'rocket' && d.weakT > 0 && Math.abs(u - d.weakU) * d.len < WEAK.WIDE, still = s.type === 'cannon' && d.mode === 'stun', M = d.mode;
      if (weak) { d.weakT = 0; d.weakIn = LEVELS[d.lv - 1].weak[1] + 2; } d.mad = s.own; d.madT = 5;
      if (!harm(d, s.own, HURTS[s.type] * (weak || still ? HURTS.CRIT : 1), s.type, weak ? 'weak' : still ? 'stun' : undefined, x, y, z, ev, { u: Math.round(u * 1000) / 1000 })) return;
      if ((M === 'sky' || M === 'aim') && (d.sky -= GUNS[s.type].SKY * (weak ? 2 : 1)) <= 0) { d.mode = 'fall'; d.t = 0; d.vy = 3; d.mark = null; ev.push({ e: 'shotdown', by: s.own, x: d.x, y: d.y, z: d.z }); }
    }
    function weaponTick(w, dt, opt) {
      const shots = w.shots, ev = [], d = w.dragon, judge = !opt || opt.judge !== false; if (!shots || !shots.length) return ev;
      const boom = (s, x, y, z, why) => { s.dead = true; s.x = x; s.y = y; s.z = z; ev.push({ e: 'boom', id: s.id, type: s.type, own: s.own, x, y, z, why, kills: [], local: !judge }); };
      for (const s of shots) {
        if (s.dead) continue; const G = GUNS[s.type], x0 = s.x, y0 = s.y, z0 = s.z; s.age += dt;
        if (s.type === 'rocket' && s.age < G.POP) {                    // thrown up beside the bike, not burning yet
          s.x += Math.cos(s.vh) * s.s * dt; s.z -= Math.sin(s.vh) * s.s * dt; s.y += (1 - s.age / G.POP) * 11 * dt;
        } else {
          if (s.type === 'rocket') s.s = Math.min(G.SPEED, s.s + G.ACC * dt);
          if (s.weak && d) { if (d.weakT > 0) s.u = d.weakU; else s.weak = false; }
          if (s.u >= 0 && d && d.mode !== 'dying' && d.mode !== 'dead') {
            place(d, s.u, Q); const q = Math.hypot(Q.x - s.x, Q.y - s.y, Q.z - s.z); later(d, s.u, Math.min(0.9, q / s.s), Q);
            if (s.type === 'cannon') steer(s, Q.x, Q.y, Q.z, G.TURN * dt);
            else {                                                     // a rocket comes down on it from above, and over a ramp in its way
              const over = Q.y < 12 && q > 26 ? Math.min(11, (q - 26) * 0.2) : 0; let hill = 0; const tx = (Q.x - s.x) / q, tz = (Q.z - s.z) / q;
              for (let m = 4; m <= 36 && m < q; m += 4) { const line = s.y + (Q.y + over - s.y) * m / q - 2, g = Math.max(Sim.rampY(w, s.x + s.ux * m, s.z + s.uz * m), Sim.rampY(w, s.x + tx * m, s.z + tz * m)); if (g > 0.5 && g > line) hill = Math.max(hill, g); }
              if (hill) steer(s, s.x + (s.ux + tx) * 6, hill + 9, s.z + (s.uz + tz) * 6, G.TURN * 2 * dt); else steer(s, Q.x, Q.y + over, Q.z, G.TURN * dt);
            }
          }
          s.x += s.ux * s.s * dt; s.y += s.uy * s.s * dt; s.z += s.uz * s.s * dt; facing(s);
          if (s.type === 'rocket') { const g = Sim.rampY(w, s.x, s.z); if (s.y < g + 1.4 && g - Sim.rampY(w, x0, z0) < 1.8) { s.y = g + 1.4; if (s.uy < 0) { s.uy *= 0.3; const l = Math.hypot(s.ux, s.uy, s.uz); s.ux /= l; s.uy /= l; s.uz /= l; } } }      // (it never dives into the floor: it skims along it)
        }
        const f = strike(d, x0, y0, z0, s.x, s.y, s.z, G.R), u = BIT.u, g = Sim.rampY(w, s.x, s.z);
        if (f >= 0) { const x = x0 + (s.x - x0) * f, y = y0 + (s.y - y0) * f, z = z0 + (s.z - z0) * f; boom(s, x, y, z, 'dragon'); if (judge) wound(d, s, u, x, y, z, ev); continue; }
        if (s.y < g + 0.25) { boom(s, x0 + (s.x - x0) * 0.5, g + 0.4, z0 + (s.z - z0) * 0.5, 'ground'); continue; }
        if (Sim.boxHit(w, x0, z0, s.x, s.z, s.y)) { boom(s, x0, y0, z0, 'wall'); continue; }
        if (s.age >= s.life || Math.max(Math.abs(s.x), Math.abs(s.z)) > w.HALF + 40) boom(s, s.x, s.y, s.z, 'fuel');
      }
      if (shots.some(s => s.dead)) w.shots = shots.filter(s => !s.dead); return ev;
    }
    // A computer rider with a weapon. He looks eight times a second, needs a moment to take aim, and now and then he misses
    function aiWeapon(w, b, dt) {
      const d = w.dragon, t = b.pw; if (!d || !GUNS[t] || !b.alive || b.safe > 0 || b.wcd > 0) return null; b.holdT = (b.holdT || 0) + dt; if ((b.gunT = (b.gunT || 0) - dt) > 0) return null; b.gunT = 0.125;
      const q = aim(d, t, b.x, 1.5, b.z, b.h); if (!q || q.a > 0.36 || q.q > (UP[d.mode] ? 240 : t === 'cannon' ? 105 : 170)) { b.eye = 0; return null; } b.eye = (b.eye || 0) + 0.125;
      const good = UP[d.mode] || (t === 'cannon' ? d.mode === 'stun' : q.weak), ready = good ? 0.5 + 1.2 * (1 - b.aggro) : b.holdT > (t === 'cannon' ? 5 : 10) ? 0.7 : 99; if (b.eye < ready || (t === 'cannon' && !clear(w, b.x, 1.9, b.z, q.x, q.y, q.z))) return null;
      b.eye = 0; if (t === 'cannon' && Math.random() < 0.42) return { u: -1, yaw: b.h + (Math.random() - 0.5) * 0.3 }; return { u: Math.round(q.u * 1000) / 1000, weak: q.weak, yaw: Math.atan2(-(q.z - b.z), q.x - b.x) };
    }

    // ... and with a power: the ice when it is near, the wall when it is right behind him
    function aiPower(w, b, dt) {
      const d = w.dragon; b.holdT = (b.holdT || 0) + dt; if (!d || UP[d.mode] || d.mode === 'dying' || d.mode === 'intro') return b.holdT > 9 && !!d && !!UP[d.mode]; const dx = d.x - b.x, dz = d.z - b.z, q = Math.hypot(dx, dz);
      if (b.pw === 'freeze') return q < 38 && (d.rest <= 0 || q < 20); return q < 26 && q > 9 && Math.abs(angle(Math.atan2(-dz, dx) - b.h)) > 1.8 && Math.abs(angle(Math.atan2(dz, -dx) - d.h)) < 0.5;
    }

    // ---------------------------------------------------------------- the computer riders
    // They ride to and fro in front of its nose, so that their trails lie across its way, and keep off its body, its fire and the red
    // circle. Who has a weapon turns towards it, and while it is in the air everybody looks for one.
    const OFFS = [-1.3, -0.75, -0.38, -0.15, 0, 0.15, 0.38, 0.75, 1.3], WHEN = [0.25, 0.5, 0.8, 1.15];
    const NEAR = [];                                               // (the pieces of its body he has to mind right now: x, z, how wide)
    function danger(d, b, a) {
      const vx = Math.cos(a) * b.speed, vz = -Math.sin(a) * b.speed, dx = Math.cos(d.h) * d.s, dz = -Math.sin(d.h) * d.s, seen = d.mark && (d.mode !== 'aim' || d.t > 0.25 + 0.5 * b.aggro); let bad = 0;
      for (const t of WHEN) {
        const x = b.x + vx * t, z = b.z + vz * t, near = 1.5 - t, hd = Math.hypot(d.x + dx * t + Math.cos(d.h) * 2 - x, d.z + dz * t - Math.sin(d.h) * 2 - z); if (d.y < 8 && hd < 11) bad += (11 - hd) * 9 * near;
        if (d.mode === 'fire' || (d.mode === 'warn' && d.t > 0.3 + 0.4 * b.aggro)) { const q = Math.hypot(x - d.x, z - d.z); if (q < FLAME + 6 && Math.abs(angle(Math.atan2(-(z - d.z), x - d.x) - d.h)) < WIDE + 0.16) bad += 60 * near; }
        if (seen) { const q = Math.hypot(d.mark.x - b.x - vx * t * 1.4, d.mark.z - b.z - vz * t * 1.4); if (q < AIR.SLAM + 5) bad += (AIR.SLAM + 5 - q) * 5; }
        for (let k = 0; k < NEAR.length; k += 3) { const dx = NEAR[k] - x, dz = NEAR[k + 1] - z, r = NEAR[k + 2], q = dx * dx + dz * dz; if (q < r * r) bad += (r - Math.sqrt(q)) * 22 * near; }
      }
      return bad;
    }
    function think(w, b) {
      const d = w.dragon; if (!d) return;
      const fx = Math.cos(d.h), fz = -Math.sin(d.h), ahead = (b.x - d.x) * fx + (b.z - d.z) * fz, side = -(b.x - d.x) * fz + (b.z - d.z) * fx, high = UP[d.mode], dist = Math.hypot(d.x - b.x, d.z - b.z);
      if (!b.wing) { b.wing = b.id % 2 ? 1 : -1; b.lead = 16 + 26 * b.aggro; }
      const busy = (w.time + b.id * 5.3) % 16 < 5.2;                             // they take turns: two or three are at it, the others keep their distance
      if (ahead > 0 && side * b.wing > 17) b.wing = -b.wing;                      // across: now back again
      const front = d.mode === 'intro' ? 60 : b.lead + d.s * 0.35, s = ahead > 6 ? b.wing * 26 : Math.sign(side || b.wing) * 34; let gx = d.x + fx * front - fz * s, gz = d.z + fz * front + fx * s;
      if (!busy || high) { const a = Math.atan2(b.z - d.z, b.x - d.x) + 0.7 * b.wing; gx = d.x + Math.cos(a) * 88; gz = d.z + Math.sin(a) * 88; }
      if (GUNS[b.pw] && d.mode !== 'dying' && dist > (high ? 24 : 38)) { const k = Math.min(24, d.sn - 1) * 3; gx = d.S[k]; gz = d.S[k + 2]; }      // towards it, until it gets too close
      if (d.mode === 'dying') { gx = d.x + Math.cos(b.id) * 60; gz = d.z + Math.sin(b.id) * 60; }
      if (!b.pw && w.spots) for (const p of w.spots) { const q = p.active ? Math.hypot(p.x - b.x, p.z - b.z) : 1e9; if (q < (high ? 260 : 100) && !w.bikes.some(m => m !== b && m.alive && !m.pw && Math.hypot(p.x - m.x, p.z - m.z) < q)) { gx = p.x; gz = p.z; } }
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
      return { x: r3(d.x), y: r3(d.y), z: r3(d.z), h: r3(angle(d.h)), s: r2(d.s), tr: r3(d.tr), v: r2(d.mode === 'leap' || d.mode === 'fall' ? d.vy : d.vyNow || 0), m: MODES.indexOf(d.mode), t: r2(d.t), hp: d.hp, r: d.rest > 0 ? r2(d.rest) : undefined, g: d.tgt, a: d.dash > 0 ? 1 : undefined, o: d.forced ? 1 : undefined,
        w: d.weakT > 0 ? [r3(d.weakU), r2(d.weakT)] : undefined, c: d.cage > 0.3 ? r2(d.cage) : undefined, u: d.mode === 'stun' ? [r2(d.stunFor), d.big ? 1 : 0] : undefined, i: UP[d.mode] ? [d.sky, r2(Math.max(0, d.skyT))] : undefined, k: d.mark ? [r2(d.mark.x), r2(d.mark.z)] : undefined, z2: d.ice > 0 ? r2(d.ice) : undefined, f, p };
    }
    // ... and what a page makes of it: its way first, the moment itself is up to js/remote.js
    function unpack(d, m) {
      for (let k = 0; k + 2 < m.p.length; k += 3) {
        const g = m.f + k / 3, x = m.p[k], y = m.p[k + 1], z = m.p[k + 2]; if (g < d.n) continue;
        if (g > d.n && d.n) { const n = g - d.n + 1, x0 = d.px[d.n - 1], y0 = d.py[d.n - 1], z0 = d.pz[d.n - 1]; if (n > 400) return; for (let i = 1; i < n; i++) point(d, x0 + (x - x0) * i / n, y0 + (y - y0) * i / n, z0 + (z - z0) * i / n); }      // (messages that never arrived)
        point(d, x, y, z);
      }
      d.mode = MODES[m.m] || 'hunt'; d.hp = m.hp; d.rest = m.r || 0; d.restMax = LEVELS[d.lv - 1].rest; d.tgt = m.g; d.dash = m.a ? 1 : 0; d.forced = !!m.o; d.rage = d.hp <= d.max / 3; d.ice = m.z2 || 0;
      d.weakT = m.w ? m.w[1] : 0; if (m.w) d.weakU = m.w[0]; d.cage = m.c || 0; if (m.u) { d.stunFor = m.u[0]; d.big = !!m.u[1]; } if (m.i) { d.sky = m.i[0]; d.skyT = m.i[1]; } d.mark = m.k ? { x: m.k[0], z: m.k[1] } : null;
    }
    // somebody comes in while the fight is on: only the part of its way that the message knows
    function adopt(d, m) { for (const k of ['px', 'py', 'pz', 'pd']) d[k] = new Array(m.f).fill(k === 'pd' ? 0 : m.p['pxpypz'.indexOf(k) / 2] || 0); d.n = m.f; d.odo = 0; unpack(d, m); d.len = lengthOf(d); }
    // Where a rider comes back: away from the dragon, on his way towards the middle
    function spot(w, b) {
      const d = w.dragon, H = w.HALF; let best = null, bs = -1e9;
      for (let k = 0; k < 24; k++) {
        const x = (Math.random() - 0.5) * H * 1.4, z = (Math.random() - 0.5) * H * 1.4; if (Sim.nearRamp(w, x, z, 12)) continue;
        let q = d.mark ? Math.hypot(d.mark.x - x, d.mark.z - z) : 1e9; for (let i = 0; i < d.sn; i += 3) q = Math.min(q, Math.hypot(d.S[i * 3] - x, d.S[i * 3 + 2] - z));
        const h = Math.atan2(z, -x) + (Math.random() - 0.5) * 0.8, s = -Math.abs(q - 110) + Math.min(50, Sim.ray(w, b, x, z, h, 60)) * 0.6; if (s > bs) { bs = s; best = { x, z, h }; }
      }
      return best || { x: 0, z: H * 0.6, h: Math.PI / 2 };
    }
    return { start, fly, go, tick, spine, place, touch, slammed, think, spot, late, remember, lengthOf, aim, clear, fireWeapon, weaponTick, aiWeapon, aiPower, chill, pack, unpack, adopt };
  }
  // the only powers here, in the order the spots hand them out (as js/sim.js PW.CYCLE). While it is in the air only weapons come up
  const POWERS = Object.assign(['cannon', 'rocket', 'cannon', 'freeze', 'rocket', 'wall'], { back: RULES.SPOT });
  return { create, LEVELS, RULES, POWERS, HURTS, ICE, GUNS, CAGE, AIR, UP, MODES, SHOULDER, SP, MAXN, BODY, HOVER, NOSE, FLAME, WIDE, WARN, FIRE, DYING, HURT, FALL, fat, angle };
});
