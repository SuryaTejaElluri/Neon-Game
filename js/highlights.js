// =====================================================================
// Instant replays of knockouts and close calls, filmed like a movie (js/ of the race page only; not in the dragon fight, which has a film of its own).
//   1. the window   right after YOUR knockout, or a really close call, a small picture shows it once more in slow motion while you ride on (High graphics only:
//                   it draws the arena a second time for two seconds)
//   2. the round    between two rounds: its best moment, full screen, three cameras, almost standing still at the impact
//   3. the match    before the winners' stand: the play of the match
// The race page keeps the last seconds of every rider anyway (game.html: kcRing, for the replay when you crash). The window plays straight from that list.
// For 2 and 3 a moment is copied out of it (a clip), with the pieces of trail it needs, so that it is still there when the arena has been cleared.
//   const HL = NRHighlights.create(G)         G: what it needs from the race page (see there)
//   HL.knock(victim, by, how, x, z) / HL.near(who, at, combo)      something happened
//   HL.tick(dt, now) -> true while a film runs     HL.draw(dt, now): the window, after the picture itself has been drawn
//   HL.round(ms) -> how long the round's film takes (0: none), it starts by itself after ms       HL.match() -> Promise, over when the film is
//   HL.reset(): a new round     HL.stop(): away with everything
// Times: r = seconds from the moment itself (before it: below 0).
// =====================================================================
(function () {
  'use strict';
  const FROM = 1.95, TO = 0.62, CAP = 176;              // a clip: seconds before and after the moment, most pictures in it
  const WIN = { every: 1.0, calm: 12, gap: 45, combo: 3 };   // the window: seconds between two of them, between two close calls; a close call gets one below `gap` cm or from this combo on
  const HOW = {                                          // what happened: [you did it, someone else did]
    trail: ['RODE INTO YOUR TRAIL', 'RODE INTO THE TRAIL'], ghost: ['NEVER SAW YOUR GHOST TRAIL', 'NEVER SAW THE GHOST TRAIL'], decoy: ['FELL FOR YOUR DECOY', 'FELL FOR THE DECOY'],
    wall: ['HIT YOUR LIGHT WALL', 'HIT THE LIGHT WALL'], bike: ['BIKE AGAINST BIKE', 'BIKE AGAINST BIKE'], rocket: ['YOUR ROCKET FOUND ITS TARGET', 'A ROCKET FOUND ITS TARGET'], mine: ['TOO CLOSE TO YOUR MINE', 'TOO CLOSE TO THE MINE'],
  }, RARE = { rocket: 15, mine: 18, ghost: 22, decoy: 25, wall: 25, bike: 5 };

  function create(G) {
    const { THREE, kc, smooth } = G, V3 = THREE.Vector3, tmpA = {}, tmpB = {}, tmpC = {}, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
    const on = () => G.SET.get().replays !== false;

    // ---------------------------------------------------------------- moments
    let wait = null, best = null, top = null, seen = -1e9;       // wait: a moment whose last half second is still being ridden; best: of this round; top: of this match
    const pool = [];
    function clipRoom() {                                 // five are enough: one being filled, the round's, the match's, the one on screen, one to spare
      const used = [best, top, film.on && film.clip]; let c = pool.find(q => !used.includes(q));
      if (!c) { const all = new Float32Array(CAP * G.MAXB * G.STRIDE), sh = new Float32Array(CAP * G.SHOTS * 6); c = { ring: Array.from({ length: CAP }, (_, i) => ({ t: 0, nb: 0, crown: -1, ns: 0, d: all.subarray(i * G.MAXB * G.STRIDE, (i + 1) * G.MAXB * G.STRIDE), sh: sh.subarray(i * G.SHOTS * 6, (i + 1) * G.SHOTS * 6) })), head: 0, n: 0, tr: [] }; pool.push(c); }
      return c;
    }
    function keep(m) {                                    // copies the moment m out of the running list
      const c = clipRoom(), bikes = G.bikes(); c.head = c.n = 0; c.tr = []; c.m = m;
      for (let k = 0, n = G.frames(); k < n && c.n < CAP; k++) {
        const f = G.frame(k); if (f.t < m.t - FROM * 1000 || f.t > m.t + TO * 1000) continue;
        const q = c.ring[c.n++], w = f.nb * G.STRIDE; q.t = f.t; q.nb = f.nb; q.crown = f.crown; q.ns = f.ns || 0; q.d.set(w === f.d.length ? f.d : f.d.subarray(0, w)); if (q.ns) q.sh.set(f.sh);
      }
      c.head = c.n; if (c.n < 24) return null; const first = c.ring[0];
      for (let i = 0; i < first.nb; i++) {
        const b = bikes[i], o = Math.max(0, Math.min(b.n, Math.round(first.d[i * G.STRIDE + 10]))), T = { o, n: b.n, flat: new Uint8Array(Math.max(0, b.n - o)) }; for (const a of ['px', 'pz', 'pd', 'py', 'pj']) T[a] = Float32Array.from(b[a].slice(o, b.n)); for (let g = o; g < b.n; g++) T.flat[g - o] = G.cutPt(b, g) ? 1 : 0; c.tr[i] = T;
      }
      return c;
    }
    const trailOf = (src, i) => (src && src.tr ? src.tr[i] : G.bikes()[i]);

    // how close was it? -> the closest moment between t0 and t1: { t, d (cm between bike and wall), q: the spot on the wall, p: the spot on the bike }
    function closest(me, who, t0, t1) {
      const T = trailOf(G.src(), who), C = G.Sim.C, o = T && T.o || 0; let bd = 1e9, out = null; if (!T) return null;
      for (let t = t0; t <= t1; t += 16) {
        const p = G.kcPoseAt(me, t, tmpA); if (!p.ok || !p.vis) continue; const fx = Math.cos(p.h), fz = -Math.sin(p.h);
        for (let g = Math.max(o + 1, (T.tail || 0) + 1); g < T.n; g++) {
          const ax = T.px[g - 1 - o], az = T.pz[g - 1 - o], ex = T.px[g - o] - ax, ez = T.pz[g - o] - az; if (Math.abs(ax - p.x) > 5 || Math.abs(az - p.z) > 5 || Math.hypot(ex, ez) > 6) continue; const L2 = ex * ex + ez * ez || 1;
          for (const s of [C.NOSE, C.NOSE * 0.5, 0, -C.TAIL * 0.5]) { const x = p.x + fx * s, z = p.z + fz * s, u = clamp(((x - ax) * ex + (z - az) * ez) / L2), qx = ax + ex * u, qz = az + ez * u, d = Math.hypot(qx - x, qz - z), w = d + 0.07 * Math.abs(s - 0.5); if (w < bd) { bd = w; out = { t, x, z, qx, qz, y: p.y || 0, d }; } }          // (rather the middle of the bike than its nose, if it is about the same)
       
        }
      }
      if (!out) return null; out.cm = Math.max(1, Math.round((out.d - 0.42) * 100)); return out;          // (the bike is as wide as its handlebars, the wall has a body of its own)
    }

    function knock(victim, by, how, x, z) {
      if (!on()) return; const now = G.raceClock(), me = G.player(), bikes = G.bikes(), killer = by >= 0 ? bikes[by] : null; if (!me || !killer || killer === victim || victim === me || (!G.ONLINE && !me.alive && killer !== me)) return;
      const mine = killer === me, p = G.kcPoseAt(victim.id, now - 5, {}), at = p.ok && Math.hypot(p.x - x, p.z - z) < 14 ? { x: p.x, y: p.y || 0, z: p.z } : { x, y: 0, z };
      const far = Math.hypot(killer.x - x, killer.z - z), m = { kind: 'ko', t: now, hero: victim.id, by, how, mine, ...at, score: (mine ? 100 : 44) + (RARE[how] || 0) + 7 * Math.min(6, killer.streak || 0) + (far < 26 ? 9 : 0) };
      if (wait && wait.kind === 'ko' && wait.by === by && now - wait.t < 900) { m.score = wait.score + 40; m.multi = (wait.multi || 1) + 1; }          // two at once
      if (!mine) m.score = Math.min(88, m.score);          // yours always go first
      if (!wait || m.score >= wait.score) wait = m;
      if (mine && !(how === 'rocket' && G.rocketCam()) && now - seen > WIN.every * 1000) windowAt(m, now + 230);
    }
    function near(who, at, combo) {
      if (!on()) return; const now = G.raceClock(), me = G.player(); if (!me || who < 0) return;
      const m = { kind: 'close', t: at, hero: me.id, by: who, mine: true, combo, score: 0 }; if (!wait) wait = m;
      if (!G.LOW && now - seen > WIN.calm * 1000 && !win.m) windowAt(m, now + 260);
    }
    // the moment is over (half a second later, or the round is): is it better than what we have?
    function settle(now, force) {
      const m = wait; if (!m || (!force && now < m.t + TO * 1000 + 30)) return; wait = null;
      if (m.kind === 'close') { const c = closest(m.hero, m.by, m.t - 260, Math.min(now, m.t + 480)); if (!c) return; Object.assign(m, { t: c.t, x: c.x, y: c.y, z: c.z, gap: c }); m.score = 30 + 50 * clamp(1 - c.cm / 100) + 5 * Math.min(6, m.combo); }
      if (best && best.m.score >= m.score) return; const c = keep(m); if (!c) return; best = c; if (!top || m.score > top.m.score) top = c;
    }

    // ---------------------------------------------------------------- where the cameras stand
    // still camera: near the moment, sees the way there, stands in no wall and looks at the wall from its side
    function spotFor(src, m) {
      const E = G.HALF - 6, segs = [], bikes = G.bikes(); let wx = 0, wz = 0, bd = 4;
      for (let i = 0; i < bikes.length; i++) { const T = trailOf(src, i), o = T && T.o || 0; if (!T) continue; for (let g = Math.max(o + 2, (T.tail || 0) + 2); g < T.n; g += 2) { const x1 = T.px[g - 2 - o], z1 = T.pz[g - 2 - o], x2 = T.px[g - o], z2 = T.pz[g - o]; if (Math.abs(x1 - m.x) > 34 || Math.abs(z1 - m.z) > 34 || Math.hypot(x2 - x1, z2 - z1) > 8) continue; segs.push(x1, z1, x2, z2, (T.py[g - o] || 0) + (T.pj[g - o] || 0)); const d = Math.hypot((x1 + x2) / 2 - m.x, (z1 + z2) / 2 - m.z); if (d < bd) { bd = d; const l = Math.hypot(x2 - x1, z2 - z1) || 1; wx = (x2 - x1) / l; wz = (z2 - z1) / l; } } }
      const p0 = G.kcPoseAt(m.hero, m.t - 330, {}), p1 = G.kcPoseAt(m.hero, m.t - 10, {}); let fx = p1.x - p0.x, fz = p1.z - p0.z, l = Math.hypot(fx, fz); if (l < 0.5) { fx = Math.cos(p1.h); fz = -Math.sin(p1.h); l = 1; } fx /= l; fz /= l;
      const path = [-700, -420, -200, -60].map(k => ({ ...G.kcPoseAt(m.hero, m.t + k, {}) })); let bs = -1e9; const out = { x: m.x + fx * 11, y: 2.6, z: m.z + fz * 11, side: 1, fx, fz };
      for (let a = -165; a <= 165; a += 11) for (const D of [9.5, 13]) {
        const q = a * Math.PI / 180, dx = fx * Math.cos(q) - fz * Math.sin(q), dz = fx * Math.sin(q) + fz * Math.cos(q), x = m.x + dx * D, z = m.z + dz * D, y = 1.35 + D * 0.085 + (m.y || 0) * 0.7; if (Math.abs(x) > E || Math.abs(z) > E || G.Sim.nearRamp(G.world(), x, z, 3)) continue;
        let s = -Math.abs(Math.abs(a) - 42) / 26 - Math.abs(dx * wx + dz * wz) * 1.1, near_ = 1e9;
        for (let k = 0; k < segs.length; k += 5) { const ex = segs[k + 2] - segs[k], ez = segs[k + 3] - segs[k + 1], u = clamp(((x - segs[k]) * ex + (z - segs[k + 1]) * ez) / (ex * ex + ez * ez || 1)); near_ = Math.min(near_, Math.hypot(segs[k] + ex * u - x, segs[k + 1] + ez * u - z)); } if (near_ < 5) s -= (5 - near_) * 0.8;
        path.forEach((Q, j) => { if (!Q.ok) return; for (let k = 0; k < segs.length; k += 5) { const t = G.Sim.segT(x, z, Q.x, Q.z, segs[k], segs[k + 1], segs[k + 2], segs[k + 3]); if (t < 0 || t > 0.92 || y + (Q.y + 0.9 - y) * t > segs[k + 4] + 1.35) continue; s -= j > 1 ? 1.7 : 0.7; break; } });
        if (s > bs) { bs = s; Object.assign(out, { x, y, z, side: Math.sign(dx * -fz + dz * fx) || 1 }); }
      }
      return out;
    }
    const dirAt = (i, t, h) => { const a = G.kcPoseAt(i, t - 170, tmpB), b = G.kcPoseAt(i, t, tmpC), x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z); return l > 0.4 && l < 25 ? [x / l, z / l] : [Math.cos(h), -Math.sin(h)]; };

    // the camera for the moment m, r seconds from it, u: 0..1 through the time it stands almost still -> P, L, fov
    const P = new V3(), L = new V3(); let fov = 50;
    function camera(m, S, r, u, small) {
      const t = m.t + r * 1000 - 5, h = G.kcPoseAt(m.hero, Math.min(t, m.t - 5), tmpA), hx = h.x, hy = h.y || 0, hz = h.z, hh = h.h;
      if (m.kind === 'close') {                          // in front of you, low, looking back: you see bike, wall and the gap between them; then round to the free side
        const v = G.kcPoseAt(m.hero, t, tmpA), vx = v.x, vy = v.y || 0, vz = v.z, [fx, fz] = dirAt(m.hero, t, v.h), g = m.gap, side = Math.sign((g.qx - g.x) * -fz + (g.qz - g.z) * fx) || 1, k = clamp((r + 0.55) / 1.1), a = mix(0.16, 1.05, smooth(0, 1, k * 0.55 + u * 0.45)), R = mix(7.2, 4.7, smooth(0, 1, k)) * (small ? 0.94 : 1);
        P.set(vx + fx * Math.cos(a) * R + fz * side * Math.sin(a) * R, vy + mix(0.75, 1.55, k), vz + fz * Math.cos(a) * R - fx * side * Math.sin(a) * R); L.set(vx + (g.qx - g.x) * 0.4 + fx * 0.4, vy + 0.72, vz + (g.qz - g.z) * 0.4 + fz * 0.4); fov = small ? 44 : 42 - 5 * u; return;
      }
      if (!small && r < S.cut) {                          // following the one who is about to go
        const [fx, fz] = dirAt(m.hero, t, hh), k = clamp((r - S.r0) / (S.cut - S.r0)), back = mix(8.4, 5.6, k); P.set(hx - fx * back - fz * S.side * 2.9, hy + mix(1.75, 1.15, k), hz - fz * back + fx * S.side * 2.9);
        let lx = hx + fx * 9, lz = hz + fz * 9; if (m.by >= 0) { const K = G.kcPoseAt(m.by, t, tmpB); if (K.ok && K.vis && Math.hypot(K.x - hx, K.z - hz) < 40) { lx = mix(lx, K.x, 0.28); lz = mix(lz, K.z, 0.28); } } L.set(lx, hy + 0.85, lz); fov = 58; return;
      }
      // the still camera; when time almost stands still it swings round the explosion
      const a0 = Math.atan2(S.z - m.z, S.x - m.x), D = Math.hypot(S.x - m.x, S.z - m.z), sw = smooth(0, 1, u) * (small ? 0.35 : 1.25) * S.side, d = mix(D, Math.min(D, 7.6), smooth(0, 1, u)), a = a0 + sw + (r > 0 ? 0.10 * r * S.side : 0);
      P.set(m.x + Math.cos(a) * d, S.y + u * (small ? 0.2 : 0.9), m.z + Math.sin(a) * d); const near_ = smooth(-0.22, 0, r); L.set(mix(hx, m.x, near_), mix(hy, m.y || 0, near_) + 0.8, mix(hz, m.z, near_));
      const dist = P.distanceTo(L); fov = clamp(2 * Math.atan2(small ? 2.15 : 3.4, dist) * 180 / Math.PI, small ? 11 : 16, 54) * (1 + (small ? 0.55 : 0.16) * u);
    }

    // ---------------------------------------------------------------- the line that shows how close it was
    const bar = new THREE.Group(), barMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), box = new THREE.BoxGeometry(1, 1, 1), parts = [0, 1, 2].map(() => { const q = new THREE.Mesh(box, barMat); bar.add(q); return q; }); bar.visible = false; G.scene.add(bar);
    function measure(m, k) {                              // k: 0..1 how far it is drawn
      bar.visible = k > 0.01; if (!bar.visible) return; const g = m.gap, dx = g.qx - g.x, dz = g.qz - g.z, l = Math.hypot(dx, dz) || 0.01, w = Math.max(0.10, l - 0.34) * k, a = -Math.atan2(dz, dx), y = g.y + 0.62;
      bar.position.set(g.x + dx / l * 0.34, y, g.z + dz / l * 0.34); bar.rotation.y = a; parts[0].position.set(w / 2, 0, 0); parts[0].scale.set(w, 0.022, 0.022); parts[1].position.set(0, 0, 0); parts[2].position.set(w, 0, 0); for (const i of [1, 2]) parts[i].scale.set(0.022, 0.22, 0.022);
    }
    const mid = new V3(), label = (el, m, cam, x, y, w, h, k) => { mid.set((m.gap.x + m.gap.qx) / 2, m.gap.y + 0.98, (m.gap.z + m.gap.qz) / 2).project(cam); el.style.opacity = k > 0.3 && mid.z < 1 ? 1 : 0; el.style.transform = `translate(-50%,-100%) translate(${(x + (mid.x + 1) / 2 * w).toFixed(1)}px,${(y + (1 - mid.y) / 2 * h).toFixed(1)}px)`; };

    // ---------------------------------------------------------------- the films (full screen)
    const film = { on: false, clip: null, S: null, r: 0, u: 0, at: 0, next: null, done: null, last: null, hit: false, kind: '', t: 0 };
    // how fast it plays at r. The impact: `still` seconds almost standing still (u runs from 0 to 1 meanwhile)
    const rateOf = (m, r) => (m.kind === 'close' ? mix(1, 0.26, smooth(-0.42, -0.14, r)) + 0.6 * smooth(0.05, 0.4, r) : r < 0 ? mix(1, 0.27, smooth(-0.52, -0.30, r)) : mix(0.2, 0.85, smooth(0.02, 0.28, r)));
    // where a film starts, when the second camera takes over, how long time stands still, where it ends, how long all of it takes. (Between two rounds online it has to fit into the server's break: ROUND_MS)
    function plan(m, long) { const close = m.kind === 'close', S = { r0: close ? (long ? -1.0 : -0.8) : long ? -1.85 : -1.05, cut: -0.68, still: close ? 1.0 : long ? 1.2 : 1.0, end: close ? 0.46 : long ? 0.42 : 0.34 }; let t = S.still; for (let r = S.r0; r < S.end; r += 0.01) t += 0.01 / rateOf(m, r); S.len = t + 0.1; return S; }
    const nameOf = i => { const b = G.bikes()[i]; return b ? `<span style="color:${b.color}">${b === G.player() ? 'YOU' : G.esc(b.name).toUpperCase()}</span>` : 'A RIDER'; };
    function start(clip, kind, then) {
      const m = clip.m, el = G.kcEl, q = s => el.querySelector(s), bikes = G.bikes(); G.killCamStop(); closeWindow(); if (bikes.length < clip.ring[0].nb) { if (then) then(); return; }
      Object.assign(film, { on: true, clip, kind, r: 0, u: 0, hit: false, last: null, done: then || null, t: 0 }); kc.active = true; kc.deadline = Infinity; kc.victim = bikes[m.hero]; kc.killer = null; kc.how = ''; G.src(clip); const S = film.S = { ...spotFor(clip, m), ...plan(m, kind === 'match') }; film.r = Math.max(S.r0, (clip.ring[0].t - m.t) / 1000 + 0.18); S.r0 = film.r;
      const what = kind === 'match' ? 'PLAY OF THE MATCH' : m.kind === 'ko' ? 'KNOCKOUT OF THE ROUND' : 'CLOSE CALL OF THE ROUND'; q('.pre').textContent = what;
      q('.name').innerHTML = m.kind === 'ko' ? `${nameOf(m.by)}<i class="hlx"></i>${nameOf(m.hero)}` : nameOf(m.hero); q('.post').innerHTML = m.kind === 'ko' ? (m.multi > 1 ? `${m.multi} AT ONCE · ` : '') + (HOW[m.how] || HOW.trail)[m.mine ? 0 : 1] : `${m.gap.cm} CM FROM THE TRAIL OF ${nameOf(m.by)}${m.combo > 1 ? ` · ${m.combo} IN A ROW` : ''}`; q('.rule').style.background = (bikes[m.kind === 'ko' ? m.by : m.hero] || {}).color || '#fff';
      el.classList.remove('hidden'); document.body.classList.add('kcOn'); G.kcFade.style.transition = 'none'; G.kcFade.style.opacity = '1'; requestAnimationFrame(() => { if (film.on) el.classList.add('on'); });
      for (const b of bikes) { b.ribbon.mesh.visible = false; if (b.dec && b.dec.rr) b.dec.rr.mesh.visible = false; } G.clearSparks(); G.points.visible = true; G.shotGroup.visible = false; G.kcShotGroup.visible = true; G.whoosh();
    }
    function tick(dt, now) {
      settle(now); if (film.at && now >= film.at) { const n = film.next; film.at = 0; film.next = null; if (n) n(); } if (!film.on) return false;
      const m = film.clip.m, S = film.S, W = S; let rate = rateOf(m, film.r); film.t += dt;
      if (film.r >= 0 && film.u < 1) { film.u = Math.min(1, film.u + dt / W.still); rate = m.kind === 'ko' ? 0.055 : 0.02; }          // almost standing still
      film.r += dt * rate; G.fxRate(!dt ? 0 : film.hit && film.u < 0.16 ? 1.1 : Math.max(rate, film.hit && film.u < 1 ? 0.10 : 0.12));          // (it bursts, and then the sparks hang in the air)
      const r = film.r, t = Math.min(m.t + r * 1000 - 5, film.clip.ring[film.clip.n - 1].t), { a, b, f } = G.kcFind(t), fresh = a !== film.last; film.last = a;
      G.kcFade.style.opacity = String(Math.max(1 - smooth(0.02, 0.26, film.t), smooth(W.end - 0.10, W.end, r))); if (r >= W.end + 0.01) { G.killCamStop(); return true; }
      G.kcShow(a, b, f, dt * rate, m.kind === 'ko' && film.hit ? G.bikes()[m.hero] : null, fresh); G.placeCrown(a.crown, now / 1000);
      if (film.hit && m.kind === 'ko') { for (const w of G.W_TYPES) for (const v of G.kcPool[w]) v.g.visible = false; } else G.kcDrawShots(a, now / 1000);
      if (r >= 0 && !film.hit) { film.hit = true; if (m.kind === 'ko') { const v = G.bikes()[m.hero], k = G.bikes()[m.by]; G.burst(m.x, m.z, v.color, m.y || 0, k ? k.feedFx : ''); G.boom(0.32); G.shakeIt(0.4); if (G.WPN[m.how]) G.boomFx(m.how, m.x, (m.y || 0) + 1, m.z, 'hit', k); } else G.tick(m.gap.cm); }
      camera(m, S, r, film.u, false); kc.camP.copy(P); kc.camL.copy(L); kc.fov = fov;
      if (m.kind === 'close') { const k = film.hit ? smooth(0, 0.22, film.u) * (1 - smooth(0.12, 0.3, r)) : 0; measure(m, k); label(gapEl, m, G.camera, 0, 0, innerWidth, innerHeight, k); if (k && !gapEl.textContent) gapEl.textContent = m.gap.cm + ' cm'; } return true;
    }
    // the race page has ended the film (it ran out, somebody pressed Space, a new round begins)
    function ended() { if (!film.on) return; film.on = false; G.src(null); G.fxRate(1); measure(null, 0); gapEl.style.opacity = 0; gapEl.textContent = ''; const f = film.done; film.done = null; if (f) f(); }

    function round(ms, room) {                            // room: how long there is at most (online the server starts the next round)
      const now = G.raceClock(); settle(now, true); if (!on() || !best || best.m.score < 48) return 0; const c = best, len = plan(c.m, false).len * 1000; let at = now + ms; if (kc.endAt) at = Math.max(at, kc.endAt + 250); if (room && at + len > now + room) return 0; film.at = at; film.next = () => start(c, 'round'); return at - now + len;
    }
    function match() { const now = G.raceClock(); settle(now, true); const c = top; return !on() || !c || c.m.score < 48 ? Promise.resolve(false) : new Promise(ok => { let told = false; const say = () => { if (!told) { told = true; ok(true); } }; start(c, 'match', say); setTimeout(say, plan(c.m, true).len * 1000 + 2500); }); }      // (it never holds up the winners' stand)

    // ---------------------------------------------------------------- the window
    const win = { m: null, at: 0, r: 0, u: 0, S: null, hit: false, last: null, cam: new THREE.PerspectiveCamera(46, 16 / 9, 0.4, 3000) }, el = document.getElementById('hlWin'), gapEl = document.getElementById('hlGap'), $ = s => el.querySelector(s);
    // its own sparks: the big ones belong to the race
    const N = 110, sp = new Float32Array(N * 3), sc = new Float32Array(N * 3), sv = [], sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3)); const sm = G.points.material.clone(); sm.onBeforeCompile = G.points.material.onBeforeCompile; const sparks = new THREE.Points(sg, sm);          // (the same shader; how big a spark is counts for the whole screen, so here it has to be smaller)
     sparks.frustumCulled = false; sparks.renderOrder = 3; sparks.visible = false; G.scene.add(sparks);
    for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, u = Math.random(), v = 5 + 17 * Math.random(); sv.push([Math.cos(a) * v * (1 - u * 0.5), 3 + 15 * u, Math.sin(a) * v * (1 - u * 0.5), Math.random()]); }
    const col = new THREE.Color(); function sparkle(m, s) { col.set((G.bikes()[m.hero] || {}).color || '#fff'); for (let i = 0; i < N; i++) { const [x, y, z, w] = sv[i], q = clamp(1 - s / (0.45 + 0.5 * w)); sp[i * 3] = m.x + x * s; sp[i * 3 + 1] = (m.y || 0) + 0.7 + y * s - 9 * s * s; sp[i * 3 + 2] = m.z + z * s; for (let k = 0; k < 3; k++) sc[i * 3 + k] = q * mix([col.r, col.g, col.b][k], 1, w > 0.55 ? 0.75 : 0.1) * 1.5; } sg.attributes.position.needsUpdate = sg.attributes.color.needsUpdate = true; }

    function windowAt(m, at) { if (G.LOW || G.SET.get().graphics === 'low' || !G.quick()) return; win.m = m; win.at = at; win.on = false; }
    function closeWindow() { win.m = null; if (win.on) { win.on = false; el.classList.add('hidden'); } }
    function openWindow(now) {
      let m = win.m; if (m.kind === 'close') { const c = closest(m.hero, m.by, m.t - 260, now); if (!c || c.cm > (m.combo < WIN.combo ? WIN.gap : 85)) { win.m = null; return; } m = win.m = { ...m, t: c.t, x: c.x, y: c.y, z: c.z, gap: c }; }
      win.on = true; seen = now; win.hit = false; win.u = 0; win.last = null; win.S = spotFor(null, m); win.r = m.kind === 'ko' ? -0.95 : -0.55; el.className = m.kind; const who = m.kind === 'ko' ? m.hero : m.by; $('.lab').textContent = m.kind === 'ko' ? 'KNOCKOUT' : 'CLOSE CALL'; $('.tg').innerHTML = m.kind === 'ko' ? nameOf(who) : `${m.gap.cm} cm`;
    }
    const was = [];
    function draw(dt, now) {                              // after the race itself has been drawn: the riders go back in time, the window is drawn, and they return
      if (!win.m) return; if (kc.active || kc.pending || !G.playing() || (win.on && G.rocketCam())) return closeWindow(); if (!win.on) { if (now < win.at) return; openWindow(now); if (!win.on) return; } const m = win.m;
      let rate = m.kind === 'ko' ? (win.r < 0 ? mix(1, 0.40, smooth(-0.55, -0.3, win.r)) : 0.42) : mix(1, 0.34, smooth(-0.36, -0.12, win.r)) + 0.5 * smooth(0.02, 0.2, win.r); if (win.r >= 0 && win.u < 1) { win.u = Math.min(1, win.u + dt / 0.55); rate = m.kind === 'ko' ? 0.12 : 0.03; }
      win.r += dt * rate; if (win.r > (m.kind === 'ko' ? 0.26 : 0.24)) return closeWindow(); const r = win.r, t = m.t + r * 1000 - 5, box_ = el.getBoundingClientRect(); if (box_.width < 20) return;
      const bikes = G.bikes(), { a, b, f } = G.kcFind(Math.min(t, now)), fresh = a !== win.last; win.last = a; if (a.t > m.t - 100 && r < -0.4) return closeWindow();          // (the list doesn't reach back that far: a very slow PC)
      bikes.forEach((q, i) => { const o = was[i] || (was[i] = { p: new V3() }), M = q.model, u = q.ribbon.mat.uniforms; o.v = M.root.visible; o.p.copy(M.root.position); o.h = M.root.rotation.y; o.l = M.lean.rotation.x; o.f = M.flip.rotation.z; o.fr = M.flip.rotation.x; o.b = M.bubble.visible; o.bo = M.bubble.material.opacity; o.bs = M.bubble.scale.x; o.rv = q.ribbon.mesh.visible; o.t = u.tail.value; o.d = u.head.value; o.m = u.mine ? u.mine.value : 0; if (u.mine) u.mine.value = 0; q.ribbon.mesh.visible = false; });
      const shots = G.shotGroup.visible, pts = G.points.visible; G.shotGroup.visible = G.points.visible = false; G.kcShotGroup.visible = true;
      G.kcShow(a, b, f, 0, m.kind === 'ko' && r >= 0 ? bikes[m.hero] : null, fresh); if (!fresh) bikes.forEach((q, i) => { if (q.rr) q.rr.mesh.visible = was[i].rr; });          // (their trails are only written anew when there is a new picture in the list)
      if (r < 0 || m.kind !== 'ko') G.kcDrawShots(a, now / 1000); if (m.kind === 'ko' && r >= 0) { sparkle(m, 0.07 + r * 1.5); sparks.visible = true; }
      camera(m, win.S, r, win.u, true); const w = Math.round(box_.width) - 4, h = Math.round(box_.height) - 4, x = Math.round(box_.left) + 2, y = Math.round(innerHeight - box_.bottom) + 2, cam = win.cam; sm.size = 0.62 * h / innerHeight; cam.aspect = w / h; cam.fov = fov; cam.position.copy(P); cam.lookAt(L); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const k = m.kind === 'close' && r >= 0 ? smooth(0, 0.3, win.u) : 0; if (m.kind === 'close') { measure(m, k); label($('.cm'), m, cam, 0, 0, w, h, k); $('.cm').textContent = m.gap.cm + ' cm'; } G.inset(cam, x, y, w, h);
      bar.visible = sparks.visible = false; G.kcShotGroup.visible = false; G.shotGroup.visible = shots; G.points.visible = pts;
      bikes.forEach((q, i) => { const o = was[i], M = q.model, u = q.ribbon.mat.uniforms; M.root.visible = o.v; M.root.position.copy(o.p); M.root.rotation.y = o.h; M.lean.rotation.x = o.l; M.flip.rotation.set(o.fr, 0, o.f); M.bubble.visible = o.b; M.bubble.material.opacity = o.bo; M.bubble.scale.setScalar(o.bs); q.ribbon.mesh.visible = o.rv; u.tail.value = o.t; u.head.value = o.d; if (u.mine) u.mine.value = o.m; if (q.rr) { o.rr = q.rr.mesh.visible; q.rr.mesh.visible = false; } });
    }

    // behind the loading screen: the window once, with what was ridden there. Nobody sees it
    function rehearse() { const l = G.bikes(), b = l[1]; if (!b || !G.frames()) return; const t = G.raceClock(); windowAt({ kind: 'ko', hero: 1, by: 0, how: 'trail', t: t - 60, x: b.x, y: 0, z: b.z, score: 0, mine: true }, t); if (win.m) { openWindow(t); win.r = -0.3; } }
    function reset() { settle(G.raceClock(), true); wait = null; best = null; film.at = 0; film.next = null; closeWindow(); }
    return { rehearse, tried: false, knock, near, tick, draw, round, match, ended, reset, newMatch() { reset(); top = null; }, stop() { film.at = 0; film.next = null; closeWindow(); }, get on() { return film.on; }, get film() { return film; }, get win() { return win; }, get best() { return best; }, get top() { return top; }, plan, show: (kind, c = best) => c && start(c, kind || 'round') };          // (show: for tests)
  }
  window.NRHighlights = { create };
})();
