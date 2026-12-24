// =====================================================================
// Survival (Practice): you alone against wave after wave of computer riders. After every wave you pick one of three upgrades.
// Its rules, without any drawing (UMD: window.NRSurvival / require()). The race page plays it (game.html, "Survival").
//
//   const V = NRSurvival.create()        a new run -> { wave, hearts, have: { id: level }, knockouts }
//   NRSurvival.wave(n)                   what comes in wave n -> { riders, pace, chaos, aggro, boss: null | { name, hearts, power } }
//   NRSurvival.offer(V, rnd)             three upgrades to choose from (those that are not used up)
//   NRSurvival.take(V, id)               picks one
//   NRSurvival.gear(V)                   what they do now -> { trail (s), pace, grip, heavy, supply, uses, armour, start, chain, dare, last }
// =====================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NRSurvival = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const RULES = { HALF: 236, HEARTS: 3, MOST: 6, RIDERS: 8, BACK: 1.7, BOSS: 5 };      // hearts at the start and at most; riders at once at most; so long until you are back (s); a boss every so many waves
  const BOSSES = [['THE HUNTER', 'speed'], ['ICE QUEEN', 'freeze'], ['WALL BREAKER', 'wall'], ['THE PHANTOM', 'stealth'], ['OVERLORD', 'magnet']];
  // max: how often it can be taken; r: how rare (1 common .. 3 rare). text(l): what level l gives
  const UPGRADES = [
    { id: 'trail',  name: 'LONG TRAIL',    max: 4, r: 1, hex: '#22d3ff', text: () => 'Your trail stays 1.5 seconds longer.' },
    { id: 'pace',   name: 'TURBO ENGINE',  max: 4, r: 1, hex: '#ffd23b', text: () => 'You ride 6% faster.' },
    { id: 'grip',   name: 'SHARP TIRES',   max: 3, r: 1, hex: '#39ff88', text: () => 'You turn 14% tighter.' },
    { id: 'heart',  name: 'EXTRA HEART',   max: 99, r: 1, hex: '#ff4d6d', text: () => 'One more life, right now.' },
    { id: 'supply', name: 'FAST SUPPLY',   max: 2, r: 1, hex: '#7dff6a', text: () => 'Powers come back twice as fast.' },
    { id: 'heavy',  name: 'HEAVY AIR',     max: 3, r: 2, hex: '#9aa8ff', text: () => 'Every enemy is 5% slower.' },
    { id: 'start',  name: 'FULL POCKETS',  max: 1, r: 2, hex: '#ff9b1c', text: () => 'You start every wave with a power.' },
    { id: 'chain',  name: 'COLD SHOCK',    max: 2, r: 2, hex: '#7fe3ff', text: l => (l > 1 ? 'The shock reaches twice as far.' : 'Knock one out, and riders near him freeze.') },
    { id: 'armour', name: 'ARMOUR',        max: 2, r: 3, hex: '#b77bff', text: l => (l > 1 ? 'It holds two crashes per wave.' : 'Once per wave a crash doesn’t count.') },
    { id: 'uses',   name: 'DOUBLE SHOT',   max: 1, r: 3, hex: '#ff63d8', text: () => 'Every power works twice.' },
    { id: 'dare',   name: 'DAREDEVIL',     max: 1, r: 2, hex: '#ffb52e', text: () => 'Every third close call gives you a power.' },
    { id: 'last',   name: 'LAST WORD',     max: 1, r: 2, hex: '#e8f7ff', text: () => 'When you lose a heart, everyone near you freezes.' },
  ];
  const byId = id => UPGRADES.find(u => u.id === id), level = (V, id) => V.have[id] || 0;
  const create = () => ({ wave: 1, hearts: RULES.HEARTS, have: {}, knockouts: 0 });
  function wave(n) {
    const boss = n % RULES.BOSS === 0, k = Math.floor(n / RULES.BOSS) - 1, riders = Math.min(RULES.RIDERS, n === 1 ? 2 : 1 + Math.ceil(n * 0.72));
    return { riders: boss ? Math.max(3, riders - 1) : riders, pace: 1 + Math.min(0.2, (n - 1) * 0.012), chaos: Math.max(1.5, 9 - n * 0.55), aggro: Math.min(1, 0.45 + n * 0.05), boss: boss ? { name: BOSSES[k % BOSSES.length][0], power: BOSSES[k % BOSSES.length][1], hearts: Math.min(5, 2 + Math.floor((k + 1) / 2)) } : null };
  }
  function offer(V, rnd = Math.random) {
    const pool = UPGRADES.filter(u => level(V, u.id) < u.max && (u.id !== 'heart' || V.hearts < RULES.MOST)), out = [];
    while (out.length < 3 && pool.length) {                         // common ones more often; from wave to wave the good ones get likelier
      const w = pool.map(u => [1, 1, 0.62 + V.wave * 0.03, 0.34 + V.wave * 0.04][u.r] * (u.id === 'heart' && V.hearts < 2 ? 2 : 1)); let q = rnd() * w.reduce((a, b) => a + b, 0), i = 0; while (i < pool.length - 1 && (q -= w[i]) > 0) i++; out.push(pool.splice(i, 1)[0]);
    }
    return out.map(u => ({ ...u, level: level(V, u.id) + 1, say: u.text(level(V, u.id) + 1) }));
  }
  function take(V, id) { const u = byId(id); if (!u) return false; if (id === 'heart') { V.hearts = Math.min(RULES.MOST, V.hearts + 1); return true; } if (level(V, id) >= u.max) return false; V.have[id] = level(V, id) + 1; return true; }
  const gear = V => ({ trail: 5 + 1.5 * level(V, 'trail'), pace: 1 + 0.06 * level(V, 'pace'), grip: 1 + 0.14 * level(V, 'grip'), heavy: 1 - 0.05 * level(V, 'heavy'), supply: [1, 2, 3.5][level(V, 'supply')], uses: level(V, 'uses') ? 2 : 1, armour: level(V, 'armour'), start: level(V, 'start') > 0, chain: [0, 20, 40][level(V, 'chain')], dare: level(V, 'dare') > 0, last: level(V, 'last') > 0 });
  return { create, wave, offer, take, gear, RULES, UPGRADES, BOSSES };
});
