// =====================================================================
// Light trails: what all of them share. The looks themselves are bodies in js/trails3d.js (since 2026-12-29 there are no others).
//   NRTrails.IDS                 the looks by name (js/trails3d.js adds its own); the place in the list is the number of the look
//   NRTrails.ground(isBright)    the map tells what the trails stand on
//   NRTrails.material(THREE, id, colorHex, side) -> a plain glowing wall in the rider's colour, with uniforms { color, tail, head, time }.
//     Nobody can choose it. It is only there in case a look is asked for that this version does not know
//     side (team matches): 1 = a friend's (see-through: you can ride through it), 2 = an enemy's (solid, with a hot edge)
//       geometry needs attributes: position, dist (metres along the trail), side (0 bottom edge, 1 top edge)
//       tail / head: dist values of the oldest / newest point (the ends fade out)
//   NRTrails.fx[id] -> particles the trail sheds (or undefined): per second, colour (null = the rider's colour), gravity (negative = they rise),
//     upward speed, sideways speed, life (s)
// Names that left the game and must never be used again (some accounts still have them): classic, pulse, circuit, frost, rainbow, speedlines,
// glitch, hex, prism, plasma, helix, aurora, void, beat, ink, icespikes, phoenix, arcade, clockwork, blades, chompers, kraken, koi, cats, planets,
// spell, train, splash, twister, aura, solar, butterflies, toxic, dragon, lightning, magma, thorns, nitro, crystals, wildfire, tsunami, warp,
// skyline, chains, bonedragon, storm, sakura, lotus, blaze, tide, hellfire, galaxy, soulfire, shadow, burner, risen
// =====================================================================
(function () {
  'use strict';
  const bright = { value: 0 };
  const VS = `
    attribute float dist; attribute float side; varying float vD, vY;
    void main(){ vD = dist; vY = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const FS = `
    uniform vec3 color; uniform float tail, head, time, bright; varying float vD, vY;
    void main(){
      float fade = smoothstep(tail, tail + 10.0, vD) * (1.0 - smoothstep(head - 2.5, head, vD)), edge = smoothstep(0.82, 1.0, vY), base = smoothstep(0.12, 0.0, vY);
      vec3 c = mix(color, vec3(1.0), edge * 0.6 + 0.1 * sin(vD * 0.5 - time * 6.0)); float a = 0.42 + 0.2 * vY + edge * 0.5 + base * 0.3 + 0.15 * bright;
    #if SIDE == 1
      a *= 0.45;
    #elif SIDE == 2
      a = max(a, 0.8);
    #endif
      gl_FragColor = vec4(c, clamp(a * fade, 0.0, 1.0));
      #include <colorspace_fragment>
    }`;
  window.NRTrails = {
    IDS: ['wall'], bright, fx: {},
    ground(isBright) { bright.value = isBright ? 1 : 0; },
    material(THREE, id, hex, side) {
      return new THREE.ShaderMaterial({
        defines: { STYLE: 0, SIDE: side || 0 },
        uniforms: { color: { value: new THREE.Color(hex) }, tail: { value: 0 }, head: { value: 0 }, time: { value: 0 }, bright },
        vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      });
    },
  };
})();
