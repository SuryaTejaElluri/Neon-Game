// =====================================================================
// Kill feed cards: "Blaze [icon] Nova", drawn in the killer's kill feed effect (js/catalog.js feeds).
// Used by the race page (the feed itself) and the lobby inventory (previews).
//   NRKillFeed.html({ fx, killer: { name, color } | null, victim: { name, color }, extra })  -> HTML string
//   NRKillFeed.ICON.kills / .wins  -> small SVG icons for the scoreboard
//   NRKillFeed.pops(THREE, scene)  -> { fire(id, x, y, z, size), move(dt), ready(ids) }: the effect's emblem popping out of an explosion, or its big moment (SHOWS)
// Names are escaped here. Pure CSS animation: cheap, no canvas.
// =====================================================================
(function () {
  'use strict';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = (d, extra = '') => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d.startsWith('<') ? d : `<path d="${d}" fill="currentColor"${extra}/>`}</svg>`;
  const ICON = {
    standard: svg('<path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" fill="none"/>'),
    inferno: svg('M12 1.5c.8 3.6 5.5 6.2 5.5 11.6A5.6 5.6 0 0 1 12 18.8a5.6 5.6 0 0 1-5.5-5.7c0-3 1.8-4.4 2.4-7 1.7 1.2 2.6 3 2.7 5 1.4-1.6 1.6-4.4.4-9.6zM12 22.5a3.3 3.3 0 0 1-3.2-3.4c0-1.8 1.6-2.7 2-4.4 1.6 1.2 4.4 2.4 4.4 4.4a3.3 3.3 0 0 1-3.2 3.4z'),
    voltage: svg('M13.5 1.5L3.8 13.6h6.4L8.8 22.5l10-12.6h-6.6z'),
    glitch: svg('M12 2.2a8.8 8.8 0 0 0-8.8 8.8c0 2.9 1.4 5 3.3 6.2v3.3h2.9v-2h1.2v2h2.8v-2h1.2v2h2.9v-3.3c1.9-1.2 3.3-3.3 3.3-6.2A8.8 8.8 0 0 0 12 2.2zM8.4 9.8a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2zm7.2 0a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2z', ' fill-rule="evenodd"'),
    gold: svg('M12 1.8l3 6.6 7.2.7-5.4 4.8 1.6 7.1L12 17.4 5.6 21l1.6-7.1L1.8 9.1 9 8.4z'),
    nebula: svg('M12 .8l2.6 8.6 8.6 2.6-8.6 2.6L12 23.2l-2.6-8.6L.8 12l8.6-2.6z'),
    blossom: svg('<g fill="currentColor"><path d="M12 11.4C8.6 9.3 8.5 5 10.3 2.6L12 4.2l1.7-1.6C15.5 5 15.4 9.3 12 11.4z"/><path d="M12 11.4C8.6 9.3 8.5 5 10.3 2.6L12 4.2l1.7-1.6C15.5 5 15.4 9.3 12 11.4z" transform="rotate(72 12 12)"/><path d="M12 11.4C8.6 9.3 8.5 5 10.3 2.6L12 4.2l1.7-1.6C15.5 5 15.4 9.3 12 11.4z" transform="rotate(144 12 12)"/><path d="M12 11.4C8.6 9.3 8.5 5 10.3 2.6L12 4.2l1.7-1.6C15.5 5 15.4 9.3 12 11.4z" transform="rotate(216 12 12)"/><path d="M12 11.4C8.6 9.3 8.5 5 10.3 2.6L12 4.2l1.7-1.6C15.5 5 15.4 9.3 12 11.4z" transform="rotate(288 12 12)"/><circle cx="12" cy="12" r="1.9" fill="#ffd9e6"/></g>'),
    frost: svg('<path d="M12 1.5v21M2.9 6.8l18.2 10.4M21.1 6.8L2.9 17.2M12 6L9 3.4M12 6l3-2.6M12 18l-3 2.6M12 18l3 2.6M6.8 9l-3.8.9M6.8 9L5.7 5.2M17.2 15l3.8-.9M17.2 15l1.1 3.8M17.2 9l3.8.9M17.2 9l1.1-3.8M6.8 15l-3.8-.9M6.8 15l-1.1 3.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>'),
    toxic: svg('M12 1.2c1.6 4.2 7 7.9 7 13.6a7 7 0 0 1-14 0C5 9.1 10.4 5.400 12 1.200zM9 12.300a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800zm6 0a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800zM9.700 18.200h1.200v1.700H9.700zm3.400 0h1.200v1.700h-1.200z', ' fill-rule="evenodd"'),
    thunder: svg('M15.500.600L4.600 10.800h5.200L6.200 16h4.600l-3.600 7.600L20 12.200h-5.600L18.600 7h-5.400zM1.600 20.600h4v1.900h-4zM17.200 20.600h5.200v1.900h-5.200z'),
    blackhole: svg('<circle cx="12" cy="12" r="4.700" fill="currentColor"/><path d="M12 4.900c4.200 0 7.400 3 7.600 6.600C20.900 9.300 19.700 5.400 16.300 3 11.600-.300 5.200 1 2 5.700c3-2 6.400-1.900 8.200-.6.600-.1 1.200-.2 1.800-.2zM12 19.100c-4.200 0-7.400-3-7.600-6.600C3.100 14.700 4.300 18.600 7.700 21c4.700 3.300 11.100 2 14.300-2.700-3 2-6.400 1.900-8.200.6-.6.100-1.200.2-1.800.2z" fill="currentColor"/>'),
    comic: svg('M12 .8l2.300 4.700 4.600-2.700-.8 5.200 5.300.3-4.100 3.500 4.100 3.700-5.400.2.700 5.300-4.500-2.700L12 23.200l-2.300-4.900-4.500 2.700.7-5.300-5.400-.2 4.100-3.700L.6 8.300l5.300-.3-.8-5.200 4.600 2.700z'),
    meteor: svg('<circle cx="8.200" cy="15.800" r="6.300" fill="currentColor"/><path d="M22.800.900L11.600 7.600c1.900.5 3.600 1.700 4.700 3.400zM16.700.700L9 7.100l2 .300zM23.200 7l-6.500 5.700c.3.700.4 1.400.4 2z" fill="currentColor"/>'),
    phoenix: svg('M12 22.900l-1.700-4.700-2.600 2.700.7-4.200-3.600 1.200 2.500-3.300C3.400 14.100 1 10.400.700 4.700c2 2 3.700 2.900 5.400 3.200C5 6.300 4.500 4.300 4.700 2c2.100 3.300 4.300 4.800 6 5.300-.1-1.500.2-3.600 1.900-5.600l2.100 1.600-1.400.9c-.3 1.100-.2 2.100 0 3.100 1.700-.5 3.900-2 6-5.300.2 2.300-.3 4.300-1.400 5.900 1.700-.3 3.400-1.200 5.400-3.200-.3 5.700-2.700 9.400-6.600 9.900l2.500 3.300-3.600-1.200.7 4.200-2.600-2.700z'),
    reaper: svg('M2.900 3.100L4.700 1.900 20.500 21.500 18.700 22.900zM4 1.400C11.300-.700 20.300 1.200 23.500 10.900 18.700 6.700 12.700 4.900 6.700 5.300z'),
    fireworks: svg('<path d="M12 1.800v5M12 17.200v5M1.800 12h5M17.200 12h5M4.800 4.800l3.500 3.500M15.700 15.700l3.500 3.500M19.200 4.800l-3.500 3.500M8.300 15.700l-3.500 3.500" stroke="currentColor" stroke-width="2.300" stroke-linecap="round" fill="none"/><circle cx="12" cy="12" r="2.500" fill="currentColor"/>'),
    slash: svg('M20.600 1.200l2.200 2.200L9.900 16.300l-2.200-2.200zM5.500 12.700l5.800 5.800-1.500 1.500-1.900-1.900-4.200 4.200-2-2 4.200-4.200-1.900-1.900z'),
    rune: svg('<g stroke="currentColor" fill="none" stroke-width="1.900"><circle cx="12" cy="12" r="10.300"/><path d="M6 6h12v12H6zM12 3.500l8.500 8.500-8.500 8.500L3.500 12z"/></g><circle cx="12" cy="12" r="2.200" fill="currentColor"/>'),
    tornado: svg('M1.500 2h21c-.2 1.300-.8 2.300-1.700 3H4.200c-1.300-.6-2.300-1.600-2.700-3zM5 6.700h15.300c-.7 1.300-1.600 2.200-2.700 2.900H7.600C6.400 8.900 5.500 8 5 6.700zM8.200 11.300h9.600c-.8 1.300-1.800 2.300-3 2.900h-4.500c-1-.7-1.700-1.700-2.100-2.900zM10.800 15.900h5.700c-.7 1.300-1.700 2.200-2.900 2.800h-1.600c-.6-.7-1-1.700-1.200-2.800zM12.300 20.300h2.900c-.6 1.200-1.500 2.200-2.700 2.900-.2-.9-.3-1.900-.2-2.900z'),
    rip: svg('M4.500 20V9.500a7.500 7.500 0 0 1 15 0V20h2v3h-19v-3zM8 8.500v1.900h8V8.500zM8 12.500v1.900h8v-1.900zM9.500 16.500v1.900h5v-1.900z', ' fill-rule="evenodd"'),
    gameover: svg('M4 3h6v2h4V3h6v2h2v7h-2v2h-2v2h-2v2h-2v2h-4v-2H8v-2H6v-2H4v-2H2V5h2zM12 6v3h-2v3h3v3h2v-4h-2V8h2V6z', ' fill-rule="evenodd"'),
    chomp: svg('M1.500 2.500h21V10l-2.600 4.600L17.300 10l-2.700 4.600L12 10l-2.600 4.600L6.700 10l-2.600 4.600L1.500 10zM1.500 21.500v-6.200l2.600 3.200 2.600-4.600 2.700 4.600L12 13.900l2.600 4.600 2.700-4.600 2.600 4.600 2.600-3.200v6.200z'),
    ufo: svg('<path d="M12 2.200a6.200 6.200 0 0 1 6.200 5.700c2.900.7 4.800 1.900 4.800 3.300 0 2.300-4.900 4-11 4S1 13.500 1 11.200c0-1.400 1.900-2.600 4.800-3.300A6.200 6.200 0 0 1 12 2.200zM5.500 10.200a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400zm6.500 1a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400zm6.500-1a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400z" fill="currentColor" fill-rule="evenodd"/><path d="M8 16.600L4.500 23h15L16 16.600c-2.500.5-5.500.5-8 0z" fill="currentColor" opacity=".6"/>'),
    sword: svg('M12 .5l2.600 3.300v11H9.400v-11zM4.500 13.500c1.500 1 3 1.400 4.900 1.500h5.200c1.900-.1 3.400-.5 4.900-1.500v3c-1.700.8-3.700 1.200-5.900 1.200h-3.200c-2.200 0-4.200-.4-5.900-1.200zM10.700 17.500h2.600v3.300h-2.600zM12 20a1.800 1.800 0 1 1 0 3.600A1.800 1.800 0 0 1 12 20z'),
    timestop: svg('<circle cx="12" cy="12" r="9.900" stroke="currentColor" stroke-width="2.700" fill="none"/><path d="M12 5.500V12l4.600 3" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'),
    rose: svg('<path d="M12 .8c2.300 0 4.100 1.100 4.900 2.700 2.600.4 4.300 2.200 4.300 4.600 0 3.900-3.600 6.800-7.700 7.300v2.200c1-1.700 2.900-2.800 5.600-2.700-.3 2.800-2.300 4.500-5.600 4.500v3.800h-3v-3.800c-3.300 0-5.300-1.700-5.600-4.500 2.700-.1 4.600 1 5.600 2.700v-2.200C6.400 14.900 2.800 12 2.800 8.100c0-2.400 1.700-4.200 4.300-4.600C7.900 1.900 9.700.8 12 .8z" fill="currentColor"/><path d="M12 4.500c2.200 0 3.400 1.400 3.200 3-.2 1.700-2 2.600-3.500 2-1.200-.5-1.500-2-.5-2.700M6.500 6.500c.2 3.600 2.500 5.900 5.700 5.900 2.900 0 4.900-1.800 5.300-4.700" stroke="#000" stroke-opacity=".45" stroke-width="1.400" fill="none" stroke-linecap="round"/>'),
    crash: svg('M12 2.5l10 17.5H2zM11 9v6h2V9zm0 7.5v2h2v-2z', ' fill-rule="evenodd"'),
    kills: svg('<circle cx="12" cy="12" r="7.2" stroke="currentColor" stroke-width="2.4" fill="none"/><path d="M12 1.5v6M12 16.5v6M1.5 12h6M16.5 12h6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="12" r="2" fill="currentColor"/>'),
    wins: svg('M6 2.5h12v2.2h3.3v2.6c0 3-2.2 5.2-4.9 5.6A6 6 0 0 1 13.3 15v3.2h3.4v3.3H7.3v-3.3h3.4V15a6 6 0 0 1-3.1-2.1C4.9 12.5 2.7 10.3 2.7 7.3V4.7H6zm-1 4.7c0 1.3.8 2.4 1.9 2.9-.4-.9-.7-1.9-.8-2.9zm14 0h-1.1c-.1 1-.4 2-.8 2.9 1.1-.5 1.9-1.6 1.9-2.9z'),
  };
  const zap = encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 40' preserveAspectRatio='none'><polyline points='0,21 10,9 19,27 31,11 41,31 53,15 64,25 76,6 88,29 99,12 111,26 120,19' fill='none' stroke='#d8f6ff' stroke-width='2.2' stroke-linejoin='bevel'/></svg>`);
  const art = (w, h, d) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${d}</svg>`)}")`;
  // petals, ice, slime, a burst of sparks: small tiles that slide or grow
  const PETAL = art(96, 44, [[10, 8, 20, 1], [34, 27, 75, 0.8], [57, 9, -35, 1.05], [80, 30, 120, 0.9], [22, 38, -60, 0.7], [72, 18, 50, 0.65]].map(([x, y, a, k], i) => `<path d='M0-5C4-4 5 1 0 6-5 1-4-4 0-5z' transform='translate(${x} ${y}) rotate(${a}) scale(${k})' fill='${i % 2 ? '#ffe3ee' : '#fff'}' fill-opacity='.92'/>`).join(''));
  const ICE = art(120, 40, "<g fill='#fff' fill-opacity='.5'><path d='M0 0h26L9 13z'/><path d='M0 40h20L6 24z'/><path d='M22 0h20l-7 11z' fill-opacity='.3'/><path d='M120 0H86l22 16z'/><path d='M120 40H94l16-17z'/><path d='M92 40H72l12-11z' fill-opacity='.3'/></g><g stroke='#fff' stroke-opacity='.75' stroke-width='1' fill='none'><path d='M0 0l19 9M0 40l15-9M120 0l-25 9M120 40l-19-9'/></g>");
  const SLIME = art(110, 40, "<path d='M0 0h110v9c-3 0-4 3-4 8s-7 5-7 0-2-7-6-7-4 6-4 14-9 8-9 0 0-13-6-13-5 4-5 7-8 4-8-1-3-6-8-6-5 9-5 19-9 9-9 0-1-17-6-17-5 5-5 9-9 5-9-1-3-5-5-5z' fill='#b9ff2e'/><path d='M36 28c0 5 5 6 6 1M77 22c0 5 5 6 6 1' stroke='#f3ffc4' stroke-width='1.600' fill='none' stroke-linecap='round'/><path d='M0 0h110v3H0z' fill='#e4ff9a'/>");
  const SPARK = c => art(80, 80, Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, p = r => `${(40 + Math.cos(a) * r).toFixed(1)} ${(40 + Math.sin(a) * r).toFixed(1)}`; return `<path d='M${p(13)}L${p(i % 2 ? 25 : 32)}' stroke='${i % 2 ? '#fff' : c}' stroke-width='3' stroke-linecap='round'/><circle cx='${(40 + Math.cos(a + 0.26) * 35).toFixed(1)}' cy='${(40 + Math.sin(a + 0.26) * 35).toFixed(1)}' r='1.800' fill='${c}'/>`; }).join(''));
  const SKULL = art(40, 40, "<path d='M20 4C10 4 5 11 5 18c0 5 3 8 6 10v6h4v-4h2v4h6v-4h2v4h4v-6c3-2 6-5 6-10C35 11 30 4 20 4z' fill='#0b2f3a'/><path d='M9 17l8 3c0 4-7 5-8 1zM31 17l-8 3c0 4 7 5 8 1z' fill='#7df4ff'/><path d='M20 22l2 4h-4z' fill='#7df4ff' fill-opacity='.6'/>");
  const DOTS = art(12, 12, "<circle cx='3' cy='3' r='2.200' fill='#ff2f4e'/><circle cx='9' cy='9' r='2.200' fill='#ff2f4e'/>"), RAYS = art(160, 40, Array.from({ length: 11 }, (_, i) => `<path d='M80 20L${(80 + Math.cos(i * 0.5712) * 130).toFixed(0)} ${(20 + Math.sin(i * 0.5712) * 130).toFixed(0)}L${(80 + Math.cos(i * 0.5712 + 0.27) * 130).toFixed(0)} ${(20 + Math.sin(i * 0.5712 + 0.27) * 130).toFixed(0)}z' fill='#fff' fill-opacity='.55'/>`).join(''));
  const BOLTS = art(150, 40, "<g fill='none' stroke-linejoin='bevel'><path d='M18-2l8 12-9 5 11 12-6 15M96-2l-7 14 10 4-12 10 5 16' stroke='#ffe680' stroke-width='3.400'/><path d='M18-2l8 12-9 5 11 12-6 15M96-2l-7 14 10 4-12 10 5 16' stroke='#fff' stroke-width='1.300'/><path d='M17 15l-9 8M99 16l12 9' stroke='#fff3b0' stroke-width='1.300'/></g>");
  const FEATHER = art(60, 40, [[8, 0], [28, 6], [48, 0]].map(([x, d], i) => `<path d='M${x} ${42 + d}c-9-10-8-24 0-${36 + d} 8 12 9 26 0 ${36 + d}z' fill='${i % 2 ? '#ff8a1f' : '#ffc23a'}' stroke='#7a1204' stroke-width='1.200'/><path d='M${x} ${40 + d}V${14 + d}' stroke='#fff0b0' stroke-width='1.200'/>`).join(''));
  const RUNES = art(120, 120, "<g fill='none' stroke='#ffd98a' stroke-width='2.400'><circle cx='60' cy='60' r='56'/><circle cx='60' cy='60' r='47' stroke='#c9a0ff'/><path d='M27 27h66v66H27zM60 13l47 47-47 47-47-47z' stroke='#e2c8ff'/><circle cx='60' cy='60' r='17'/></g><g fill='#ffd98a'>" + Array.from({ length: 16 }, (_, i) => `<rect x='58' y='5' width='4' height='${i % 3 ? 6 : 9}' transform='rotate(${i * 22.5} 60 60)'/>`).join('') + '</g>');
  const TEETH = (up, c) => art(28, 14, `<path d='${up ? 'M0 0h28v2L21 13 14 2 7 13 0 2z' : 'M0 14h28v-2L21 1 14 12 7 1 0 12z'}' fill='${c}' stroke='#1a0626' stroke-width='1.400'/>`);
  const GRAVES = art(120, 40, "<g fill='#4d4a70'><path d='M10 40V24a8 8 0 0 1 16 0v16zM60 40V20a9 9 0 0 1 18 0v20zM94 40V28a7 7 0 0 1 14 0v12z'/></g><g fill='#8380ad'><path d='M10 40V24a8 8 0 0 1 11-7.400A8 8 0 0 0 14 24v16zM60 40V20a9 9 0 0 1 12-8.500A9 9 0 0 0 65 20v20zM94 40V28a7 7 0 0 1 10-6.300A7 7 0 0 0 98 28v12z'/></g><path d='M0 40l4-9 3 9 3-7 3 7 18 0 3-8 3 8 4-10 3 10 12 0 3-7 3 7 22 0 3-9 3 9 4-6 3 6 14 0 3-8 3 8z' fill='#3fcf7f'/>");
  const GHOST = art(30, 34, "<path d='M4 31V14a11 11 0 0 1 22 0v17l-3.700-3-3.700 3-3.600-3-3.700 3-3.600-3z' fill='#f2faff'/><path d='M10.500 11.500a2 2.800 0 1 0 .1 0zM19 11.500a2 2.800 0 1 0 .1 0z' fill='#1a2350'/><ellipse cx='15' cy='20.500' rx='2.200' ry='2.800' fill='#1a2350'/>");
  const BLOCKS = art(48, 40, [[2, 4, '#ffd23b'], [14, 26, '#ff3d4f'], [26, 8, '#39d7ff'], [38, 22, '#7dff5a'], [8, 34, '#b36bff'], [32, 33, '#ffd23b']].map(([x, y, c]) => `<path d='M${x} ${y}h5v5h-5z' fill='${c}'/>`).join(''));
  const CLOCK = art(100, 100, "<circle cx='50' cy='50' r='46' fill='none' stroke='#ffd98a' stroke-width='5'/><g stroke='#d9fbff' stroke-width='3' stroke-linecap='round'>" + Array.from({ length: 12 }, (_, i) => `<path d='M50 11v${i % 3 ? 5 : 10}' transform='rotate(${i * 30} 50 50)'/>`).join('') + "<path d='M50 50V22M50 50l18 11' stroke-width='5' stroke='#fff'/></g>"), SHARDS = art(140, 40, "<g stroke='#c8f7ff' stroke-width='1.300' fill='#fff' fill-opacity='.14'><path d='M70 18L40 0h34zM70 18L18 8 40 0zM70 18L0 26 18 8zM70 18L30 40 0 26zM70 18l4 22H30zM70 18l40 22H74zM70 18l70 12-30 10zM70 18L128 6l12 24zM70 18L74 0h40l14 6z'/></g>");
  const VINE = art(80, 40, "<path d='M0 33c14-9 26 7 40 0s26 7 40 0' fill='none' stroke='#0c5a32' stroke-width='4'/><path d='M0 33c14-9 26 7 40 0s26 7 40 0' fill='none' stroke='#37b368' stroke-width='1.800'/><path d='M10 29l3-8 3 9zM52 33l2 7 4-7zM30 34l2 6 4-6zM68 32l4-8 2 8z' fill='#37b368'/><path d='M22 33c-1-7 5-10 10-9-1 6-5 9-10 9z' fill='#249552'/>"), ROSEBUD = art(74, 40, [[14, 12, 9], [50, 25, 7], [66, 7, 5]].map(([x, y, r]) => `<circle cx='${x}' cy='${y}' r='${r}' fill='#ff5c7c'/><path d='M${x - r * 0.55} ${y}a${r * 0.55} ${r * 0.55} 0 1 1 ${r * 0.55} ${r * 0.55}M${x - r * 0.2} ${y}a${r * 0.25} ${r * 0.25} 0 1 1 ${r * 0.3} ${r * 0.2}' stroke='#8e0a2c' stroke-width='1.600' fill='none'/>`).join(''));
  const css = `
.kf{position:relative;display:inline-flex;align-items:center;gap:9px;padding:9px 16px 9px 17px;border-radius:12px;font:800 16px/1.15 "Segoe UI",system-ui,sans-serif;letter-spacing:.02em;color:#fff;
  background:linear-gradient(90deg,rgba(10,18,38,.9),rgba(26,40,74,.8));box-shadow:0 4px 14px rgba(0,0,0,.28),inset 0 0 0 1px rgba(255,255,255,.1);overflow:hidden;isolation:isolate;white-space:nowrap}
.kf::before,.kf::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:-1}
.kf .bar{position:absolute;left:0;top:0;bottom:0;width:5px;background:var(--kc,#fff);box-shadow:0 0 10px var(--kc,#fff)}
.kf .n{max-width:150px;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 2px rgba(0,0,0,.65)}
.kf .ic{width:20px;height:20px;flex:none;color:#fff;filter:drop-shadow(0 0 4px rgba(255,255,255,.45))}
.kf .tag{font-size:12px;letter-spacing:.14em;opacity:.8}
.kf .ex{display:inline-flex;align-items:center;gap:3px;color:#ffd24a;font-size:15px}
.kf .ex svg{width:16px;height:16px}
.kf .fl{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
.kf.crash .ic{color:#ff8a8a}
.kf.prem .fl{animation:kfFlash .5s ease-out}
@keyframes kfFlash{0%{opacity:.85}100%{opacity:0}}

/* Inferno */
.kf.fx-inferno{background:linear-gradient(90deg,#2a0500,#86160a 40%,#d9420a 80%,#ff8a1a);box-shadow:0 0 18px rgba(255,90,10,.55),inset 0 0 0 1px rgba(255,190,90,.55)}
.kf.fx-inferno::before{background:radial-gradient(ellipse 11px 20px at 50% 100%,rgba(255,230,120,.95),rgba(255,120,20,.6) 45%,transparent 72%) 0 100%/24px 100% repeat-x;
  animation:kfFlame .42s steps(3) infinite alternate;opacity:.75}
.kf.fx-inferno::after{background:radial-gradient(circle,#ffe08a 0 1.4px,transparent 2.2px) 0 0/23px 31px,radial-gradient(circle,#ffb347 0 1.1px,transparent 1.8px) 11px 7px/29px 23px;animation:kfEmber 1.3s linear infinite}
.kf.fx-inferno .ic{color:#ffe08a;filter:drop-shadow(0 0 6px #ff7a00)}
@keyframes kfFlame{0%{background-position:0 100%;transform:scaleY(.85)}100%{background-position:7px 100%;transform:scaleY(1.08)}}
@keyframes kfEmber{from{background-position:0 31px,11px 30px}to{background-position:4px 0,6px 7px}}

/* Voltage */
.kf.fx-voltage{background:linear-gradient(90deg,#020a22,#0a2a6e 55%,#1b5fd6);box-shadow:0 0 16px rgba(60,170,255,.6),inset 0 0 0 1px rgba(150,225,255,.65);animation:kfCharge 1.6s infinite}
.kf.fx-voltage::before{background:url("data:image/svg+xml,${zap}") 0 50%/110px 100% repeat-x;opacity:0;animation:kfZap 1.6s steps(1) infinite}
.kf.fx-voltage::after{background:linear-gradient(90deg,transparent,rgba(160,230,255,.5),transparent) no-repeat;background-size:35% 100%;animation:kfSweep 1.1s linear infinite}
.kf.fx-voltage .ic{color:#e6fbff;filter:drop-shadow(0 0 6px #3ad1ff)}
@keyframes kfZap{0%{opacity:0}6%{opacity:1;background-position:0 50%}10%{opacity:0}15%{opacity:.85;background-position:-37px 50%}20%{opacity:0}62%{opacity:0}66%{opacity:1;background-position:-71px 50%}70%{opacity:0}}
@keyframes kfCharge{0%,100%{box-shadow:0 0 14px rgba(60,170,255,.5),inset 0 0 0 1px rgba(150,225,255,.6)}7%,66%{box-shadow:0 0 26px rgba(140,220,255,.95),inset 0 0 0 1px #e6fbff}}
@keyframes kfSweep{from{background-position:-60% 0}to{background-position:160% 0}}

/* Glitch */
.kf.fx-glitch{background:repeating-linear-gradient(0deg,rgba(255,255,255,.06) 0 1px,transparent 1px 3px),linear-gradient(90deg,#08080f,#1c0c30);box-shadow:0 0 0 1px #ff2bd6,3px 0 0 0 rgba(25,255,240,.8),0 0 16px rgba(255,43,214,.45);animation:kfJit 2.4s steps(1) infinite}
.kf.fx-glitch .n,.kf.fx-glitch .ic{text-shadow:-2px 0 #ff2bd6,2px 0 #19fff0;animation:kfRgb 1.2s steps(2) infinite}
.kf.fx-glitch .ic{color:#fff;filter:drop-shadow(-2px 0 #ff2bd6) drop-shadow(2px 0 #19fff0)}
.kf.fx-glitch::before{background:linear-gradient(90deg,#ff2bd6,#19fff0);opacity:0;animation:kfSlice 2.4s steps(1) infinite}
.kf.fx-glitch::after{background:linear-gradient(0deg,transparent 40%,rgba(255,255,255,.18) 50%,transparent 60%) 0 0/100% 300%;animation:kfScan 1.8s linear infinite}
@keyframes kfJit{0%,100%{transform:none}31%{transform:translate(2px,-1px)}33%{transform:translate(-3px,0)}35%{transform:none}77%{transform:translate(3px,1px)}79%{transform:none}}
@keyframes kfRgb{0%{text-shadow:-2px 0 #ff2bd6,2px 0 #19fff0}50%{text-shadow:2px 0 #ff2bd6,-2px 0 #19fff0}}
@keyframes kfSlice{0%{opacity:0}30%{opacity:.5;clip-path:inset(20% 0 62% 0)}33%{opacity:.45;clip-path:inset(64% 0 14% 0)}36%{opacity:0}76%{opacity:.5;clip-path:inset(45% 0 40% 0)}80%{opacity:0}}
@keyframes kfScan{from{background-position:0 0}to{background-position:0 300%}}

/* Gold Rush */
.kf.fx-gold{background:linear-gradient(180deg,#fff3c2,#ffd54f 32%,#e0a516 68%,#a86c00);color:#3a2100;box-shadow:0 0 20px rgba(255,200,60,.7),inset 0 0 0 1px #fff6d2,inset 0 -3px 0 rgba(120,70,0,.45)}
.kf.fx-gold .n{color:#3a2100!important;text-shadow:0 1px 0 rgba(255,255,255,.65);border-bottom:3px solid var(--nc);padding-bottom:1px}
.kf.fx-gold .ic{color:#fff;filter:drop-shadow(0 1px 1px rgba(110,60,0,.9)) drop-shadow(0 0 5px rgba(255,255,255,.8))}
.kf.fx-gold .bar{background:linear-gradient(180deg,#fff,#ffe9a0);box-shadow:none}
.kf.fx-gold .ex{color:#7a3d00}
.kf.fx-gold::before{background:linear-gradient(105deg,transparent 30%,rgba(255,255,255,.95) 48%,transparent 64%) no-repeat;background-size:55% 100%;animation:kfShine 2.2s ease-in-out infinite}
.kf.fx-gold::after{background:radial-gradient(circle,#fff 0 1.5px,transparent 2.6px) 3px 4px/37px 23px,radial-gradient(circle,#fff 0 1px,transparent 2px) 19px 13px/29px 19px;animation:kfTwinkle 1.3s ease-in-out infinite alternate}
@keyframes kfShine{0%{background-position:-120% 0}60%,100%{background-position:220% 0}}
@keyframes kfTwinkle{from{opacity:.15}to{opacity:1}}

/* Nebula */
.kf.fx-nebula{background:radial-gradient(ellipse 45% 130% at 20% 50%,rgba(140,60,255,.9),transparent 70%),radial-gradient(ellipse 40% 130% at 62% 40%,rgba(255,60,180,.75),transparent 70%),
  radial-gradient(ellipse 35% 110% at 88% 80%,rgba(40,130,255,.8),transparent 70%),#0a0420;background-size:170% 100%;animation:kfDrift 5s ease-in-out infinite alternate;
  box-shadow:0 0 18px rgba(170,90,255,.6),inset 0 0 0 1px rgba(225,190,255,.5)}
.kf.fx-nebula::before{background:radial-gradient(circle,#fff 0 1px,transparent 1.8px) 2px 3px/31px 17px,radial-gradient(circle,#cfe2ff 0 .8px,transparent 1.5px) 15px 9px/23px 13px;animation:kfTwinkle 1.7s ease-in-out infinite alternate}
.kf.fx-nebula::after{background:linear-gradient(160deg,transparent 47%,rgba(255,255,255,.95) 50%,transparent 53%) no-repeat;background-size:18% 160%;animation:kfComet 3.2s ease-in infinite}
.kf.fx-nebula .ic{color:#fff;filter:drop-shadow(0 0 6px #d58bff)}
@keyframes kfDrift{from{background-position:0 0}to{background-position:100% 0}}
@keyframes kfComet{0%{background-position:-20% -60%;opacity:0}8%{opacity:1}40%{background-position:120% 160%;opacity:0}100%{background-position:120% 160%;opacity:0}}

/* Blossom */
.kf.fx-blossom{background:linear-gradient(90deg,#6d1846,#c93f7e 45%,#ff9dc4);box-shadow:0 0 18px rgba(255,120,175,.6),inset 0 0 0 1px rgba(255,225,238,.7)}
.kf.fx-blossom::before{background:${PETAL} 0 0/96px 44px;animation:kfPetal 2.600s linear infinite}
.kf.fx-blossom::after{background:linear-gradient(100deg,transparent 35%,rgba(255,255,255,.35) 50%,transparent 65%) no-repeat;background-size:60% 100%;animation:kfShine 3.400s ease-in-out infinite}
.kf.fx-blossom .ic{color:#fff;filter:drop-shadow(0 0 5px #ff5fa2);animation:kfTurn 5s linear infinite}
@keyframes kfPetal{from{background-position:0 0}to{background-position:-96px 44px}}
@keyframes kfTurn{to{transform:rotate(360deg)}}

/* Frostbite */
.kf.fx-frost{background:linear-gradient(90deg,#08305e,#1f79bd 50%,#8fdcff);box-shadow:0 0 18px rgba(120,210,255,.65),inset 0 0 0 1px #e8fbff,inset 0 0 14px rgba(255,255,255,.35)}
.kf.fx-frost::before{background:${ICE} 0 0/100% 100% no-repeat;animation:kfTwinkle 1.900s ease-in-out infinite alternate}
.kf.fx-frost::after{background:radial-gradient(circle,#fff 0 1.500px,transparent 2.300px) 0 0/27px 26px,radial-gradient(circle,#fff 0 1px,transparent 1.800px) 9px 11px/21px 26px;animation:kfSnow 1.700s linear infinite}
.kf.fx-frost .ic{color:#fff;filter:drop-shadow(0 0 6px #7fe3ff)}
@keyframes kfSnow{from{background-position:0 0,9px 11px}to{background-position:-8px 26px,3px 37px}}

/* Toxic */
.kf.fx-toxic{background:linear-gradient(90deg,#0a2205,#1f5a08 50%,#4f9e12);box-shadow:0 0 18px rgba(150,255,40,.55),inset 0 0 0 1px rgba(210,255,120,.6);padding-top:12px;padding-bottom:7px}
.kf.fx-toxic::before{background:${SLIME} 0 0/110px 100% repeat-x;transform-origin:50% 0;animation:kfDrip 1.500s ease-in-out infinite alternate;opacity:.82}
.kf.fx-toxic::after{background:radial-gradient(circle,transparent 0 1.600px,#dcff8a 1.800px 2.800px,transparent 3.200px) 0 0/31px 34px,radial-gradient(circle,transparent 0 .9px,#c3ff4d 1px 1.900px,transparent 2.200px) 14px 9px/23px 34px;animation:kfBubble 1.800s linear infinite}
.kf.fx-toxic .ic{color:#e9ffb0;filter:drop-shadow(0 0 6px #9dff1f)}
.kf.fx-toxic .n{text-shadow:0 1px 3px #061402,0 0 2px #061402}
@keyframes kfDrip{from{transform:scaleY(.62)}to{transform:scaleY(1)}}
@keyframes kfBubble{from{background-position:0 34px,14px 43px}to{background-position:0 0,14px 9px}}

/* Soul Reaper */
.kf.fx-reaper{background:linear-gradient(90deg,#050507,#10141d 55%,#0a2f3b);box-shadow:0 0 18px rgba(70,225,255,.5),inset 0 0 0 1px rgba(125,240,255,.55)}
.kf.fx-reaper::before{background:${SKULL} 50% 50%/auto 150% no-repeat,radial-gradient(ellipse 46px 26px at 50% 100%,rgba(90,235,255,.42),transparent 72%) 0 0/74px 100% repeat-x;animation:kfHaunt 2.200s ease-in-out infinite alternate}
.kf.fx-reaper::after{background:linear-gradient(118deg,transparent 45%,rgba(190,250,255,.95) 49.500%,#fff 50%,transparent 52%) no-repeat;background-size:70% 100%;animation:kfSlash 2.600s cubic-bezier(.6,0,.2,1) infinite}
.kf.fx-reaper .ic{color:#dffcff;filter:drop-shadow(0 0 7px #35e0ff);animation:kfScythe 2.600s cubic-bezier(.6,0,.2,1) infinite}
@keyframes kfHaunt{from{opacity:.55;background-position:50% 60%,0 0}to{opacity:1;background-position:50% 40%,37px 0}}
@keyframes kfSlash{0%,55%{background-position:-260% 0}80%,100%{background-position:360% 0}}
@keyframes kfScythe{0%,50%{transform:rotate(0)}62%{transform:rotate(-32deg)}76%{transform:rotate(46deg)}100%{transform:rotate(0)}}

/* Fireworks */
.kf.fx-fireworks{background:radial-gradient(circle,#fff 0 .8px,transparent 1.500px) 4px 5px/37px 21px,linear-gradient(90deg,#060922,#1b1250 55%,#3a1260);box-shadow:0 0 18px rgba(150,120,255,.55),inset 0 0 0 1px rgba(255,215,130,.75)}
.kf.fx-fireworks::before,.kf.fx-fireworks::after{inset:auto;top:50%;width:70px;height:70px;margin:-35px;background:${SPARK('#ff4d8d')} 0 0/100% 100%;left:22%;animation:kfBang 1.500s ease-out infinite}
.kf.fx-fireworks::after{background-image:${SPARK('#ffd23b')};left:80%;animation-delay:-.7s}
.kf.fx-fireworks .ic{color:#ffe27a;filter:drop-shadow(0 0 6px #ffb020);animation:kfPop 1.500s ease-out infinite}
@keyframes kfBang{0%{transform:scale(.1);opacity:0}12%{opacity:1}70%{opacity:.85}100%{transform:scale(1.150) rotate(18deg);opacity:0}}
@keyframes kfPop{0%{transform:scale(.7)}18%{transform:scale(1.200)}45%,100%{transform:none}}

/* Thunder God */
.kf.fx-thunder{background:linear-gradient(90deg,#07060f,#1c1838 50%,#3b2f7a);box-shadow:0 0 20px rgba(255,214,70,.5),inset 0 0 0 1px rgba(255,232,140,.75);animation:kfStorm 2.200s steps(1) infinite}
.kf.fx-thunder::before{background:${BOLTS} 0 0/150px 100% repeat-x;opacity:0;animation:kfZap 2.200s steps(1) infinite}
.kf.fx-thunder::after{background:radial-gradient(ellipse 40px 16px at 50% 0,rgba(120,120,190,.75),transparent 72%) 0 0/58px 100% repeat-x;animation:kfRoll 3s linear infinite}
.kf.fx-thunder .ic{color:#ffe36b;filter:drop-shadow(0 0 7px #ffc21a)}
@keyframes kfStorm{0%,8%,14%,62%,100%{filter:none}5%,65%{filter:brightness(1.700)}}
@keyframes kfRoll{from{background-position:0 0}to{background-position:58px 0}}

/* Black Hole */
.kf.fx-blackhole{background:#04020a;box-shadow:0 0 20px rgba(255,140,50,.5),inset 0 0 0 1px rgba(255,180,110,.6)}
.kf.fx-blackhole::before{inset:auto;left:50%;top:50%;width:230px;height:230px;margin:-115px;background:conic-gradient(from 0deg,transparent,#ff7a1a 12%,#ffe0a0 18%,transparent 34%,#a03cff 50%,transparent 62%,#ff4d6a 76%,#ffd08a 82%,transparent);border-radius:50%;-webkit-mask:radial-gradient(circle,transparent 13%,#000 17%,transparent 70%);mask:radial-gradient(circle,transparent 13%,#000 17%,transparent 70%);animation:kfTurn 1.900s linear infinite}
.kf.fx-blackhole::after{inset:auto;left:50%;top:50%;width:38px;height:38px;margin:-19px;border-radius:50%;background:#000;box-shadow:0 0 0 2px #ffd9a0,0 0 14px 3px #ff8a2a}
.kf.fx-blackhole .ic{color:#ffd9a0;filter:drop-shadow(0 0 6px #ff7a1a);animation:kfTurn 2.600s linear infinite}
.kf.fx-blackhole .n{text-shadow:0 0 5px #000,0 1px 3px #000,0 0 2px #000}

/* Comic */
.kf.fx-comic{background:linear-gradient(90deg,#ffe13b,#ffb81f);box-shadow:0 0 0 3px #11131d,0 5px 0 3px #11131d}
.kf.fx-comic::before{background:${DOTS} 0 0/12px 12px;opacity:.36;-webkit-mask:linear-gradient(100deg,#000,transparent 45%,transparent 60%,#000);mask:linear-gradient(100deg,#000,transparent 45%,transparent 60%,#000)}
.kf.fx-comic::after{background:${RAYS} 50% 50%/170% 100% no-repeat;animation:kfTwinkle .9s steps(2) infinite alternate}
.kf.fx-comic .n{color:#11131d!important;font-weight:900;font-style:italic;text-shadow:none;border-bottom:4px solid var(--nc)}
.kf.fx-comic .ic{color:#ff2f4e;width:26px;height:26px;filter:drop-shadow(0 0 0 #11131d) drop-shadow(1px 2px 0 #11131d);animation:kfPow 1s ease-out infinite}
.kf.fx-comic .bar{box-shadow:none}.kf.fx-comic .ex{color:#b3001e}
@keyframes kfPow{0%{transform:scale(.7) rotate(-14deg)}22%{transform:scale(1.350) rotate(9deg)}45%,100%{transform:none}}

/* Meteor */
.kf.fx-meteor{background:radial-gradient(circle,#fff 0 .8px,transparent 1.500px) 5px 6px/33px 19px,linear-gradient(90deg,#0a0716,#331233 50%,#8a2a12);box-shadow:0 0 18px rgba(255,110,40,.55),inset 0 0 0 1px rgba(255,190,120,.65)}
.kf.fx-meteor::before{background:linear-gradient(154deg,transparent 46.500%,#ffe9a8 49%,#ff8a1f 50.500%,transparent 54%) no-repeat;background-size:46% 210%;animation:kfFall 1.500s ease-in infinite}
.kf.fx-meteor::after{background:radial-gradient(ellipse 60px 26px at 78% 110%,rgba(255,200,90,.95),rgba(255,90,20,.65) 45%,transparent 75%);animation:kfGlow 1.500s ease-in infinite}
.kf.fx-meteor .ic{color:#ffd08a;filter:drop-shadow(0 0 7px #ff6a1a)}
@keyframes kfFall{0%{background-position:-40% -90%;opacity:0}15%{opacity:1}55%{background-position:130% 150%;opacity:1}60%,100%{background-position:130% 150%;opacity:0}}
@keyframes kfGlow{0%,48%{opacity:.15}56%{opacity:1}100%{opacity:.15}}

/* Phoenix */
.kf.fx-phoenix{background:linear-gradient(90deg,#3a0408,#b3240a 50%,#ff9a1f);box-shadow:0 0 20px rgba(255,150,40,.65),inset 0 0 0 1px rgba(255,235,160,.8)}
.kf.fx-phoenix::before{background:${FEATHER} 0 6px/60px 40px repeat-x;animation:kfFeather 1.900s ease-in-out infinite alternate;opacity:.72;transform-origin:50% 100%}
.kf.fx-phoenix::after{background:radial-gradient(circle,#ffe08a 0 1.400px,transparent 2.200px) 0 0/23px 31px,radial-gradient(circle,#fff3c0 0 1.100px,transparent 1.800px) 11px 7px/29px 23px;animation:kfEmber 1.500s linear infinite}
.kf.fx-phoenix .ic{color:#fff0b0;width:24px;height:24px;filter:drop-shadow(0 0 7px #ffb020);animation:kfFlap .8s ease-in-out infinite alternate}
.kf.fx-phoenix .n{text-shadow:0 1px 3px #3a0408,0 0 3px #3a0408}
@keyframes kfFeather{from{transform:skewX(-9deg) scaleY(.8)}to{transform:skewX(9deg) scaleY(1.100)}}
@keyframes kfFlap{from{transform:scaleX(.72) translateY(1px)}to{transform:scaleX(1.120) translateY(-1px)}}

/* Samurai Cut */
.kf.fx-slash{background:linear-gradient(90deg,#08040a,#2a0412 50%,#8f0a26);box-shadow:0 0 20px rgba(255,40,80,.55),inset 0 0 0 1px rgba(255,150,170,.7)}
.kf.fx-slash::before{background:linear-gradient(118deg,transparent 47%,#ff2a4d 48.500%,#fff 49.300% 50.700%,#ff2a4d 51.500%,transparent 53%) no-repeat,linear-gradient(64deg,transparent 47.500%,#ff2a4d 49%,#fff 49.500% 50.500%,#ff2a4d 51%,transparent 52.500%) no-repeat;background-size:70% 100%,70% 100%;animation:kfCut 1.900s cubic-bezier(.7,0,.2,1) infinite}
.kf.fx-slash::after{background:${PETAL} 0 0/96px 44px;opacity:.5;animation:kfPetal 3.200s linear infinite}
.kf.fx-slash .ic{color:#fff;width:23px;height:23px;filter:drop-shadow(0 0 6px #ff2a4d);animation:kfScythe 1.900s cubic-bezier(.6,0,.2,1) infinite}
@keyframes kfCut{0%,30%{background-position:-260% 0,360% 0;opacity:0}40%{opacity:1}52%{background-position:50% 0,360% 0}66%{background-position:50% 0,50% 0;opacity:1}100%{background-position:50% 0,50% 0;opacity:0}}

/* Summoning */
.kf.fx-rune{background:radial-gradient(ellipse 60% 140% at 50% 50%,#6a22d9,#27085e 60%,#0d0326);box-shadow:0 0 22px rgba(160,90,255,.65),inset 0 0 0 1px rgba(255,217,138,.8)}
.kf.fx-rune::before{inset:auto;left:50%;top:50%;width:150px;height:150px;margin:-75px;background:${RUNES} 0 0/100% 100%;opacity:.5;animation:kfTurn 5s linear infinite}
.kf.fx-rune::after{background:linear-gradient(90deg,transparent 42%,rgba(255,240,200,.6) 49% 51%,transparent 58%);animation:kfTwinkle .8s ease-in-out infinite alternate}
.kf.fx-rune .ic{color:#ffe7ad;width:23px;height:23px;filter:drop-shadow(0 0 7px #b36bff);animation:kfTurn 3s linear infinite reverse}
.kf.fx-rune .n{text-shadow:0 0 4px #12032e,0 1px 3px #12032e,0 0 2px #12032e}

/* Twister */
.kf.fx-tornado{background:linear-gradient(90deg,#1b2740,#45608a 50%,#9dbbdc);box-shadow:0 0 18px rgba(150,190,235,.6),inset 0 0 0 1px rgba(240,248,255,.75)}
.kf.fx-tornado::before{inset:-6px;background:repeating-linear-gradient(105deg,transparent 0 17px,rgba(255,255,255,.55) 20px 23px,rgba(20,30,55,.35) 24px 27px,transparent 31px 40px);background-size:41.400px 100%;animation:kfWind .5s linear infinite}
.kf.fx-tornado::after{background:radial-gradient(ellipse 16px 11px at 50% 100%,#fff 60%,transparent 66%) 0 0/25px 100% repeat-x;animation:kfRoll2 .8s linear infinite;opacity:.9}
.kf.fx-tornado .ic{color:#fff;width:24px;height:24px;filter:drop-shadow(0 1px 2px #1b2740);animation:kfWobble .5s ease-in-out infinite alternate}
.kf.fx-tornado .n{text-shadow:0 1px 3px #0b1428,0 0 3px #0b1428}
@keyframes kfWind{to{transform:translateX(41.400px)}}@keyframes kfRoll2{to{background-position:25px 0}}@keyframes kfWobble{from{transform:skewX(-14deg)}to{transform:skewX(14deg) translateX(2px)}}

/* Rest in Peace */
.kf.fx-rip{background:radial-gradient(circle at 84% 24%,#fdf6d8 0 8px,rgba(253,246,216,.25) 9px 15px,transparent 16px),linear-gradient(90deg,#120f2b,#2b2759 60%,#4a4488);box-shadow:0 0 18px rgba(150,150,255,.5),inset 0 0 0 1px rgba(190,190,255,.6)}
.kf.fx-rip::before{background:${GRAVES} 0 100%/120px 40px repeat-x;opacity:.65}
.kf.fx-rip::after{background:${GHOST} no-repeat;background-size:24px 27px;animation:kfGhost 3s ease-in-out infinite}
.kf.fx-rip .ic{color:#e6e6ff;width:23px;height:23px;filter:drop-shadow(0 0 5px #7f7fe0)}
.kf.fx-rip .n{text-shadow:0 1px 3px #0c0a20,0 0 3px #0c0a20}
@keyframes kfGhost{0%{background-position:32% 160%;opacity:0}20%{opacity:.95}50%{background-position:52% 40%}80%{opacity:.95}100%{background-position:72% -160%;opacity:0}}

/* Game Over */
.kf.fx-gameover{border-radius:0;background:repeating-linear-gradient(0deg,rgba(255,255,255,.07) 0 2px,transparent 2px 4px),#0a0620;box-shadow:0 0 0 3px #0a0620,0 0 0 6px #ffd23b,0 0 18px rgba(255,61,79,.6);animation:kfEdge .7s steps(2) infinite}
.kf.fx-gameover::before{background:${BLOCKS} 0 0/48px 40px;opacity:.42;animation:kfDropDown 1.400s steps(8) infinite}
.kf.fx-gameover::after{background:linear-gradient(0deg,transparent 40%,rgba(255,255,255,.18) 50%,transparent 60%) 0 0/100% 300%;animation:kfScan 1.800s linear infinite}
.kf.fx-gameover .n{font-family:"Courier New",ui-monospace,monospace;font-weight:900;font-size:19px;line-height:.95;text-transform:uppercase;text-shadow:2px 2px 0 #0a0620,-1px 0 0 #0a0620}
.kf.fx-gameover .ic{color:#ff3d4f;width:24px;height:24px;filter:drop-shadow(2px 2px 0 #0a0620);animation:kfHeart .7s steps(2) infinite}
@keyframes kfEdge{50%{box-shadow:0 0 0 3px #0a0620,0 0 0 6px #ff3d4f,0 0 18px rgba(255,210,59,.6)}}@keyframes kfDropDown{to{background-position:0 40px}}@keyframes kfHeart{50%{transform:scale(1.250)}}

/* Chomp */
.kf.fx-chomp{background:linear-gradient(90deg,#3a0b5e,#7d1a8f 50%,#d23a86);box-shadow:0 0 18px rgba(210,70,190,.6),0 0 0 2px #2a0640;padding-top:14px;padding-bottom:14px}
.kf.fx-chomp::before{background:${TEETH(true, '#fffbe8')} 0 0/28px 14px repeat-x;animation:kfBiteTop 1s cubic-bezier(.6,0,.3,1) infinite}
.kf.fx-chomp::after{background:${TEETH(false, '#efe4bd')} 14px 100%/28px 14px repeat-x;animation:kfBiteLow 1s cubic-bezier(.6,0,.3,1) infinite}
.kf.fx-chomp .ic{color:#fffbe8;width:23px;height:23px;filter:drop-shadow(0 2px 0 #2a0640);animation:kfHeart .5s ease-in-out infinite}
.kf.fx-chomp .n{text-shadow:0 1px 3px #2a0640,0 0 3px #2a0640,0 0 2px #2a0640}
@keyframes kfBiteTop{0%,45%,100%{transform:translateY(-6px)}22%,68%{transform:translateY(1px)}}@keyframes kfBiteLow{0%,45%,100%{transform:translateY(6px)}22%,68%{transform:translateY(-1px)}}

/* Abduction */
.kf.fx-ufo{background:radial-gradient(circle,#fff 0 .8px,transparent 1.500px) 4px 5px/37px 21px,radial-gradient(circle,#bfe9ff 0 .8px,transparent 1.500px) 19px 14px/29px 27px,linear-gradient(90deg,#04101f,#0b3040 55%,#0f6a5c);box-shadow:0 0 18px rgba(80,255,190,.5),inset 0 0 0 1px rgba(150,255,215,.65)}
.kf.fx-ufo::before{background:linear-gradient(180deg,rgba(125,255,200,.9),rgba(125,255,200,.12));clip-path:polygon(46% 0,54% 0,70% 100%,30% 100%);animation:kfBeam 2.400s ease-in-out infinite}
.kf.fx-ufo::after{background:repeating-linear-gradient(0deg,rgba(234,255,242,.75) 0 2px,transparent 2px 11px);clip-path:polygon(46% 0,54% 0,70% 100%,30% 100%);animation:kfLift .5s linear infinite}
.kf.fx-ufo .ic{color:#e4fff3;width:25px;height:25px;filter:drop-shadow(0 0 6px #35e09a);animation:kfHover 1.200s ease-in-out infinite alternate}
.kf.fx-ufo .n{text-shadow:0 1px 3px #021018,0 0 3px #021018}
@keyframes kfBeam{0%,100%{transform:translateX(-7%);opacity:.75}50%{transform:translateX(7%);opacity:1}}@keyframes kfLift{from{background-position:0 11px}to{background-position:0 0}}@keyframes kfHover{from{transform:translateY(2px) rotate(-7deg)}to{transform:translateY(-3px) rotate(7deg)}}

/* Heaven's Sword */
.kf.fx-sword{background:linear-gradient(180deg,#fffdf2,#ffeeb8 40%,#ffd36a 75%,#c98a1e);color:#3a2100;box-shadow:0 0 24px rgba(255,220,120,.85),inset 0 0 0 1px #fff,inset 0 -3px 0 rgba(140,80,0,.4)}
.kf.fx-sword::before{background:repeating-linear-gradient(90deg,transparent 0 26px,rgba(255,255,255,.95) 30px 33px,transparent 37px 52px);-webkit-mask:linear-gradient(180deg,#000,transparent 95%);mask:linear-gradient(180deg,#000,transparent 95%);animation:kfRays 2.600s linear infinite}
.kf.fx-sword::after{background:radial-gradient(circle,#fff 0 1.500px,transparent 2.600px) 3px 4px/37px 23px,radial-gradient(circle,#fff 0 1px,transparent 2px) 19px 13px/29px 19px;animation:kfTwinkle 1s ease-in-out infinite alternate}
.kf.fx-sword .n{color:#3a2100!important;text-shadow:0 1px 0 rgba(255,255,255,.8);border-bottom:3px solid var(--nc);padding-bottom:1px}
.kf.fx-sword .ic{color:#2f56c9;width:25px;height:25px;filter:drop-shadow(0 0 3px #fff) drop-shadow(0 0 5px #fff);animation:kfStab 1.600s cubic-bezier(.7,0,.3,1) infinite}
.kf.fx-sword .bar{box-shadow:none}.kf.fx-sword .ex{color:#7a3d00}
@keyframes kfRays{to{background-position:52px 0}}@keyframes kfStab{0%{transform:rotate(180deg) translateY(16px);opacity:0}25%,85%{transform:rotate(180deg) translateY(-2px);opacity:1}100%{transform:rotate(180deg) translateY(-2px);opacity:0}}

/* Time Stop */
.kf.fx-timestop{background:linear-gradient(90deg,#041c26,#0c4a5c 50%,#2a93a3);box-shadow:0 0 20px rgba(130,235,255,.55),inset 0 0 0 1px rgba(255,225,160,.8)}
.kf.fx-timestop::before{inset:auto;left:50%;top:50%;width:112px;height:112px;margin:-56px;background:${CLOCK} 0 0/100% 100%;opacity:.38;animation:kfTick 3s infinite}
.kf.fx-timestop::after{background:${SHARDS} 50% 50%/100% 100% no-repeat;opacity:0;animation:kfShatter 3s infinite}
.kf.fx-timestop .ic{color:#ffe6ae;filter:drop-shadow(0 0 6px #5fe6ff);animation:kfTick 3s infinite}
.kf.fx-timestop .n{text-shadow:0 1px 3px #03141b,0 0 3px #03141b}
@keyframes kfTick{0%{transform:rotate(0);animation-timing-function:ease-out}55%,100%{transform:rotate(720deg)}}@keyframes kfShatter{0%,55%{opacity:0;transform:none}60%{opacity:1}86%{opacity:.9;transform:none}100%{opacity:0;transform:scale(1.140)}}

/* Death Rose */
.kf.fx-rose{background:linear-gradient(90deg,#1a030c,#5a0a26 50%,#b3214a);box-shadow:0 0 18px rgba(255,70,110,.55),inset 0 0 0 1px rgba(255,175,195,.6)}
.kf.fx-rose::before{background:${VINE} 0 100%/80px 40px repeat-x,${ROSEBUD} 0 0/74px 40px repeat-x;opacity:.8;animation:kfTwinkle2 2.400s ease-in-out infinite alternate}
.kf.fx-rose::after{background:${PETAL} 0 0/96px 44px;opacity:.75;animation:kfPetal 2.800s linear infinite}
.kf.fx-rose .ic{color:#ff6f8f;width:25px;height:25px;filter:drop-shadow(0 0 6px #ff2a55);animation:kfHeart 1.200s ease-in-out infinite}
.kf.fx-rose .n{text-shadow:0 1px 3px #1a030c,0 0 3px #1a030c,0 0 2px #1a030c}
@keyframes kfTwinkle2{from{opacity:.5}to{opacity:.9}}
@media (prefers-reduced-motion:reduce){.kf::before,.kf::after,.kf .ic{animation-duration:12s!important}}
`;
  const st = document.createElement('style'); st.id = 'nrKillFeedCss'; st.textContent = css; document.head.appendChild(st);

  const FX = ['standard', 'inferno', 'voltage', 'glitch', 'gold', 'nebula', 'blossom', 'frost', 'toxic', 'reaper', 'fireworks', 'thunder', 'blackhole', 'comic', 'meteor', 'phoenix',
    'slash', 'rune', 'tornado', 'rip', 'gameover', 'chomp', 'ufo', 'sword', 'timestop', 'rose'];
  function html({ fx, killer, victim, extra = '' }) {
    if (!killer) {
      return `<div class="kf crash" style="--kc:${victim.color}"><i class="bar"></i><span class="n" style="color:${victim.color}">${esc(victim.name)}</span>${ICON.crash}<span class="tag">CRASHED</span></div>`;
    }
    const id = FX.includes(fx) ? fx : 'standard', prem = id !== 'standard';
    return `<div class="kf fx-${id}${prem ? ' prem' : ''}" style="--kc:${killer.color}"><i class="bar"></i>`
      + `<span class="n" style="color:${killer.color};--nc:${killer.color}">${esc(killer.name)}</span>${ICON[id]}`
      + `<span class="n" style="color:${victim.color};--nc:${victim.color}">${esc(victim.name)}</span>${extra}<i class="fl"></i></div>`;
  }

  // ---------------- the same effect in the 3D scene (the race, and the shop when you try one on)
  // colours of its sparks; the second one is the ring on the ground
  const COLORS = {
    inferno: ['#ffd24a', '#ff7a1a', '#ff3b10'], voltage: ['#ffffff', '#8fe6ff', '#2f9bff'], glitch: ['#ff2bd6', '#19fff0', '#ffffff'], gold: ['#ffe27a', '#ffb81f', '#fff6d2'],
    nebula: ['#b36bff', '#ff5fc0', '#5fa8ff', '#ffffff'], blossom: ['#ffb3d1', '#ff6fa8', '#ffe3ee'], frost: ['#ffffff', '#a9e6ff', '#4db8ff'], toxic: ['#b6ff2e', '#5fd00a', '#eaffb0'],
    reaper: ['#35e0ff', '#dffcff', '#1f7fd0'], fireworks: ['#ff4d8d', '#ffd23b', '#4dd2ff', '#7dff6a', '#c78bff'],
    thunder: ['#fff7c2', '#ffd23b', '#9a86ff', '#ffffff'], blackhole: ['#ffb057', '#ff7a2a', '#b45bff', '#fff0d0'], comic: ['#ffe13b', '#ff2f4e', '#ffffff', '#2fb8ff'],
    meteor: ['#ffd98a', '#ff7a1f', '#ff3b10', '#8a5a4a'], phoenix: ['#ffd24a', '#ff8a1f', '#fff0b0', '#ff3b10'],
    slash: ['#ffffff', '#ff2a4d', '#ff8aa0'], rune: ['#c79bff', '#8a3dff', '#ffd76a'], tornado: ['#eaf4ff', '#9fc4ea', '#6f8fb8'], rip: ['#b9d9ff', '#8a8fc0', '#7fe39a'], gameover: ['#ffd23b', '#ff3d4f', '#39d7ff', '#ffffff'],
    chomp: ['#b36bff', '#ff5f9e', '#8a7a90', '#ffffff'], ufo: ['#7dffc8', '#4dffa8', '#eafff2'], sword: ['#ffe9a0', '#ffb52e', '#ffffff'], timestop: ['#a9f0ff', '#ffd98a', '#ffffff'], rose: ['#ff4d6d', '#ff2a55', '#ffb3c4', '#5fe08a'],
  };
  const FACE = { voltage: '#eafaff', frost: '#eafaff', gold: '#ffd23b', fireworks: '#ffd23b' }, emblems = {};
  // the icon as a picture: in colour, with a thick ink line and a glow. Drawn once; ask for it early, so that it is ready in time
  function emblem(THREE, id) {
    if (emblems[id] || !COLORS[id]) return emblems[id];
    const c = document.createElement('canvas'), tex = emblems[id] = new THREE.CanvasTexture(c), [a, b] = COLORS[id]; c.width = c.height = 256; tex.colorSpace = THREE.SRGBColorSpace;
    const draw = (color, done) => { const im = new Image(); im.onload = () => done(im); im.src = 'data:image/svg+xml,' + encodeURIComponent(ICON[id].replace('<svg class="ic"', `<svg xmlns="http://www.w3.org/2000/svg" width="176" height="176" color="${color}"`)); };
    draw('#0a0c16', ink => draw(FACE[id] || a, im => {
      const g = c.getContext('2d'), f = g.createRadialGradient(128, 128, 20, 128, 128, 126); f.addColorStop(0, b + 'cc'); f.addColorStop(0.55, b + '66'); f.addColorStop(1, b + '00'); g.fillStyle = f; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 16; i++) g.drawImage(ink, 40 + Math.cos(i * 0.3927) * 8, 40 + Math.sin(i * 0.3927) * 8); g.drawImage(im, 40, 40); tex.needsUpdate = true;
    }));
    return tex;
  }
  // Comic: a jagged star with dots and a word, three of them
  const comics = [];
  function comic(THREE) {
    if (!comics.length) for (const [word, a, b, turn] of [['POW!', '#ffe13b', '#ff2f4e', -0.13], ['BAM!', '#ff4d5e', '#ffe13b', 0.1], ['BOOM!', '#39c4ff', '#ff3d7f', -0.08]]) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); c.width = 384; c.height = 384; tex.colorSpace = THREE.SRGBColorSpace; g.translate(192, 192); g.lineJoin = 'round';
      const star = (n, r0, r1, s) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const t = i / n * Math.PI + s, r = i % 2 ? r0 : r1 * (0.86 + 0.14 * Math.sin(i * 7.3 + s * 9)); g[i ? 'lineTo' : 'moveTo'](Math.cos(t) * r * 1.04, Math.sin(t) * r * 0.92); } g.closePath(); };
      star(13, 118, 182, 0.2); g.fillStyle = '#0a0c16'; g.lineWidth = 16; g.strokeStyle = '#0a0c16'; g.stroke(); g.fillStyle = b; g.fill(); star(12, 98, 148, 0.5); g.lineWidth = 7; g.stroke(); g.fillStyle = '#fff'; g.fill(); star(12, 88, 134, 0.5); g.fillStyle = a; g.fill();
      g.save(); g.clip(); g.fillStyle = b; for (let y = -140, r = 0; y < 150; y += 13, r++) for (let x = -150 + (r % 2) * 6.5; x < 150; x += 13) { const k = (x + y + 210) / 360; if (k > 0.45) { g.beginPath(); g.arc(x, y, Math.min(6.2, (k - 0.45) * 12), 0, 7); g.fill(); } } g.restore();
      g.rotate(turn); g.transform(1, 0, -0.14, 1, 0, 0); g.font = `italic 900 ${word.length > 4 ? 82 : 96}px "Arial Black", Impact, "Segoe UI", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 26; g.strokeStyle = '#0a0c16'; g.strokeText(word, 6, 9); g.strokeText(word, 0, 2); g.lineWidth = 9; g.strokeStyle = '#fff'; g.strokeText(word, 0, 2); g.fillStyle = b; g.fillText(word, 0, 2);
      comics.push(tex);
    }
    return comics;
  }
  // Big moments: one picture that always looks at the camera, drawn by a small program. p: x -1..1, y 0 (ground) .. 1 (or -1..1 when `free`),
  // t 0..1. w, h: metres, life: seconds, free: not standing on the ground
  const SHOWS = {
    // a bolt out of the sky, striking three times
    thunder: { w: 14, h: 44, life: 0.95, add: true, fs: `
      float k = floor(t * 17.0), on = step(0.28, h1(k + seed)) * step(t, 0.8) + step(t, 0.12), gone = 1.0 - smoothstep(0.35, 1.0, t), y = p.y * 44.0;
      float z = (n1(y * 0.35 + k * 9.0 + seed) - 0.5) * 5.0 + (n1(y * 1.3 + k * 5.0) - 0.5) * 1.8 + (n1(y * 4.0 + k * 3.0) - 0.5) * 0.6; z *= smoothstep(0.0, 5.0, y);
      float x = p.x * 7.0, d = abs(x - z), z2 = z + (n1(y * 0.9 + k * 2.0 + 30.0) - 0.5) * 6.0 * smoothstep(12.0, 30.0, abs(y - 14.0) + 12.0), d2 = abs(x - z2);
      float core = smoothstep(0.42, 0.12, d) + smoothstep(0.2, 0.05, d2) * 0.8, halo = exp(-d * 1.1) * 0.75, foot = exp(-length(vec2(x * 0.7, y * 0.75)) * 0.75) * 1.7;
      vec3 c = vec3(1.0, 0.98, 0.85) * core + vec3(0.95, 0.68, 0.16) * halo + vec3(0.55, 0.4, 1.0) * exp(-d * 0.55) * 0.35; col = vec4((c * min(1.0, on) + vec3(1.0, 0.8, 0.35) * foot * (0.4 + 0.6 * min(1.0, on))) * gone * smoothstep(1.0, 0.82, p.y) * smoothstep(1.0, 0.45, abs(p.x)), 1.0);` },
    // everything falls into it, then it closes
    blackhole: { w: 18, h: 18, y: 3.4, life: 1.5, free: true, fs: `
      float R = 0.3 * smoothstep(0.0, 0.2, t) * (1.0 - smoothstep(0.78, 0.94, t)) + 0.05 * sin(t * 30.0) * smoothstep(0.78, 0.9, t) * step(t, 0.95), r = length(p), a = atan(p.y, p.x), q = r / max(R, 0.001);
      float sw = a * 2.0 + 5.5 / (r + 0.18) - t * 26.0 + seed, arm = pow(0.5 + 0.5 * sin(sw), 2.0) * 0.8 + 0.4 * n1(sw * 1.7 + r * 14.0), disc = smoothstep(1.02, 1.2, q) * smoothstep(3.1, 1.2, q) * arm;
      vec2 e = vec2(p.x, p.y * 3.6 + p.x * 0.75); float er = length(e) / max(R, 0.001), bar = smoothstep(1.15, 1.35, er) * smoothstep(3.3, 1.5, er) * (0.55 + 0.45 * sin(atan(e.y, e.x) * 3.0 - t * 34.0 + er * 3.0)) * step(p.y * 3.6 + p.x * 0.75, 0.0 + 9.0 * step(1.0, q));
      float ring = exp(-abs(q - 1.05) * 16.0), hole = smoothstep(1.03, 0.98, q), end = exp(-r * 9.0) * smoothstep(0.86, 0.93, t) * (1.0 - smoothstep(0.93, 1.0, t)) * 3.0;
      vec3 hot = mix(vec3(0.65, 0.12, 1.0), vec3(1.0, 0.36, 0.06), smoothstep(2.6, 1.5, q)); hot = mix(hot, vec3(1.0, 0.86, 0.55), smoothstep(1.7, 1.05, q));
      float al = clamp(max(max(hole, ring), disc + bar) , 0.0, 1.0) * step(0.004, R); vec3 c = mix(hot * (0.7 + disc), vec3(0.0), hole) + vec3(1.0, 0.85, 0.6) * ring; c = mix(c, vec3(1.0, 0.62, 0.22) * 1.25, clamp(bar, 0.0, 1.0)); col = vec4(c + end, max(al * smoothstep(1.0, 0.8, r), min(1.0, end)));` },
    // a burning rock comes down at an angle, then the ground goes up
    meteor: { w: 30, h: 30, life: 1.35, fs: `
      vec2 q = vec2(p.x * 15.0, p.y * 30.0); float hit = 0.2, f = min(t / hit, 1.0), u = max(0.0, (t - hit) / (1.0 - hit)); vec2 dir = normalize(vec2(-0.42, -1.0)), pos = -dir * (1.0 - f) * 25.0 + vec2(0.0, 0.9), d = q - pos; float al = dot(d, -dir), ac = dot(d, vec2(-dir.y, dir.x)); vec3 c = vec3(0.0); float A = 0.0;
      if (t < hit) { float w = 1.5 * (1.0 - clamp(al / 15.0, 0.0, 1.0)), n = fb(vec2(al * 0.5 - t * 60.0, ac * 1.3)), tail = smoothstep(w, w * 0.3, abs(ac) + n * 0.9) * step(-0.4, al) * smoothstep(15.0, 6.0, al); c = mix(vec3(1.0, 0.16, 0.01), vec3(1.0, 0.8, 0.25), smoothstep(0.75, 0.0, abs(ac) / 1.5 + al * 0.04)); A = tail; float r = length(d) - 1.15 - 0.2 * fb(d * 2.0); float rock = smoothstep(0.08, -0.05, r); c = mix(c, mix(vec3(0.05, 0.015, 0.01), vec3(1.0, 0.32, 0.03), smoothstep(0.52, 0.62, fb(d * 1.6 + 3.0))), rock); A = max(A, max(rock, exp(-max(r, 0.0) * 2.2) * 0.7)); }
      else { float ph = atan(q.y, q.x), R = 13.0 * (1.0 - pow(1.0 - u, 2.6)), r = length(q * vec2(1.0, 1.15)), dome = smoothstep(1.7 * (1.0 - u) + 0.15, 0.0, abs(r - R)) * (1.0 - u); float sp = h1(floor(ph * 7.0) + seed), hgt = (5.0 + 13.0 * sp) * (1.0 - pow(1.0 - min(1.0, u * 2.2), 3.0)) * (1.0 - u * 0.3), jet = smoothstep(0.5, 0.18, abs(fract(ph * 7.0) - 0.5) + r / max(hgt, 0.1) * 0.3) * smoothstep(hgt, hgt * 0.72, r) * (1.0 - smoothstep(0.3, 0.95, u)); float n = fb(q * 0.7 - vec2(0.0, t * 16.0)), ball = smoothstep(0.0, 0.25, (5.2 * (1.0 - pow(1.0 - min(1.0, u * 3.0), 2.0)) - r) * 0.3 + n - 0.45) * (1.0 - smoothstep(0.35, 0.85, u));
        c = mix(vec3(0.9, 0.1, 0.01), vec3(1.0, 0.45, 0.05), n * 1.3); c = mix(c, vec3(1.0, 0.92, 0.6), smoothstep(5.5, 1.0, r + u * 9.0)); c = mix(c, vec3(0.16, 0.06, 0.04), jet * step(ball, 0.3) * 0.75); c = mix(c, vec3(1.0, 0.75, 0.35), dome); A = max(max(ball, jet), dome * 0.85); float fl = exp(-u * 14.0) * exp(-r * 0.4); c = mix(c, vec3(1.0, 0.95, 0.8), fl); A = max(A, fl); }
      col = vec4(c, clamp(A, 0.0, 1.0));` },
    // a bird of fire spreads its wings and rises
    phoenix: { w: 21, h: 17, y: 3.2, rise: 6.5, life: 1.6, free: true, fs: `
      float open = smoothstep(0.02, 0.24, t), flap = sin(t * 15.0) * 0.17 * open, x = abs(p.x) * 10.5, y = p.y * 8.5; vec3 c = vec3(0.0); float A = 0.0;
      for (int k = 0; k < 2; k++) { float fk = float(k); vec2 s = vec2(x - 0.5, y - 0.6 + fk * 0.5); float ang = atan(s.y, s.x), r = length(s), lo = -0.75 - fk * 0.25 - flap, hi = 1.12 + flap * 2.4 - fk * 0.5, u = (ang - lo) / (hi - lo); if (u > 0.0 && u < 1.0) { float n = 9.0 - fk * 2.0, i = floor(u * n), f = abs(fract(u * n) - 0.5) * 2.0, L = (3.2 + 6.4 * pow((i + 0.5) / n, 0.75)) * (0.35 + 0.65 * open) * (1.0 - 0.34 * fk), v = r / L, wide = sqrt(clamp(1.0 - pow(v, 5.0), 0.0, 1.0)) * mix(1.0, 0.72, v), in_ = smoothstep(0.0, 0.12, wide - f) * step(v, 1.0); vec3 g = mix(vec3(1.0, 0.93, 0.6), vec3(1.0, 0.45, 0.04), smoothstep(0.05, 0.6, v)); g = mix(g, vec3(0.85, 0.05, 0.02), smoothstep(0.55, 1.0, v)); g = mix(g, vec3(1.0, 0.85, 0.35), smoothstep(0.22, 0.05, wide - f) * 0.8 + smoothstep(0.12, 0.03, f) * 0.6); g *= 1.0 - fk * 0.25; c = mix(g, c, A); A = max(A, in_); } }
      for (int k = 0; k < 3; k++) { float fk = float(k), z = fk * 0.62 + sin(y * 0.9 + t * 9.0 + fk) * 0.3 * clamp(-y * 0.3, 0.0, 1.0), L = 7.4 - fk * 1.4, v = -y / L, q = abs(x - z * (0.5 + v)), w = 0.42 * sqrt(clamp(v * 6.0, 0.0, 1.0)) * (1.0 - pow(clamp(v, 0.0, 1.0), 3.0)), in_ = smoothstep(0.0, 0.12, w - q) * step(0.0, v) * step(v, 1.0); c = mix(c, mix(vec3(1.0, 0.8, 0.3), vec3(0.95, 0.12, 0.02), v), in_); A = max(A, in_); }
      float sx = p.x * 10.5, xb = sx - 0.6, body = length(vec2(x / 0.8, (y - 0.3) / 1.9)) - 1.0, neck = length(vec2((sx - 0.12) / 0.46, (y - 2.2) / 1.0)) - 1.0, head = length(vec2(sx - 0.15, (y - 3.05) * 1.1)) - 0.62, beak = max(-xb, max(xb - 1.2, abs(y - 3.0 + xb * 0.3) - 0.34 * (1.0 - xb / 1.2))), b = min(min(body * 0.8, neck * 0.5), min(head, beak)), in_ = smoothstep(0.06, -0.06, b);
      vec3 bc = mix(vec3(1.0, 0.55, 0.06), vec3(1.0, 0.95, 0.68), smoothstep(0.75, 0.0, abs(sx + 0.1))); bc = mix(bc, vec3(0.75, 0.1, 0.02), step(beak, 0.0) * step(0.0, xb)); bc = mix(bc, vec3(0.2, 0.0, 0.0), smoothstep(0.16, 0.1, length(vec2(sx - 0.3, y - 3.16)))); c = mix(c, bc, in_); A = max(A, in_);
      for (int k = 0; k < 3; k++) { float fk = float(k), u = (y - 3.35 + fk * 0.16) / (1.9 - fk * 0.35), q = abs(sx + 0.1 + fk * 0.18 + u * (0.35 + fk * 0.5) + u * u * (0.5 + fk * 0.25) - 0.18 * sin(t * 16.0 + u * 3.0) * u), cr = smoothstep(0.0, 0.07, 0.2 * (1.0 - u) + 0.03 - q) * step(0.0, u) * step(u, 1.0); c = mix(c, mix(vec3(1.0, 0.85, 0.35), vec3(1.0, 0.2, 0.03), u), cr * (1.0 - in_)); A = max(A, cr); }
      float burn = fb(vec2(p.x * 7.0, p.y * 5.0 - t * 7.0)); A *= smoothstep(0.0, 0.1, burn - smoothstep(0.62, 1.0, t) * 0.95 + 0.06); float glow = exp(-length(vec2(x * 0.5, y * 0.7)) * 0.6) * 0.5 * (1.0 - t) * smoothstep(1.0, 0.5, max(abs(p.x), abs(p.y))); col = vec4(mix(vec3(1.0, 0.45, 0.08), c, A), max(A, glow));` },
    // from here on they are drawn with shapes: q = metres, put(colour, how much) paints over what is there, S(distance) = inside.
    // floor: a second picture lying on the ground (r: how far it reaches, m)
    // three cuts through the dark, then one round swing
    slash: { w: 27, h: 16, y: 4.6, life: 1.15, free: true, sdf: true, fs: `
      put(vec3(0.03, 0.0, 0.07), smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.36, 0.62, t)) * 0.78 * smoothstep(1.0, 0.5, length(p)));
      for (int k = 0; k < 4; k++) { float fk = float(k), t0 = 0.02 + fk * 0.085, u = (t - t0) / 0.07, a = k == 0 ? -0.55 : k == 1 ? 0.62 : k == 2 ? -0.1 : 1.2; if (u < 0.0) continue; vec2 l = rot(a) * (q - vec2(h1(fk + seed) - 0.5, h1(fk + seed + 4.0) - 0.5) * 2.0); float s = l.x / (k == 3 ? 7.6 : 12.4), on = step(abs(s), 1.0) * step(s, u * 2.0 - 1.0), age = clamp((t - t0) / 0.5, 0.0, 1.0), wd = 0.62 * (1.0 - s * s) * pow(1.0 - age, 1.6);
        put(vec3(1.0, 0.05, 0.25), exp(-abs(l.y) * 1.1) * (1.0 - s * s) * (1.0 - age) * 0.75 * on); put(vec3(1.0, 0.12, 0.3), S(abs(l.y) - wd - 0.14) * on * step(age, 0.98)); put(vec3(1.0), S(abs(l.y) - wd) * on * step(age, 0.98)); }
      { float u = clamp((t - 0.36) / 0.6, 0.0, 1.0), e = 1.0 - pow(1.0 - u, 3.0), r = length(q * vec2(1.0, 1.5) + vec2(0.0, 0.8)), a = atan(q.y * 1.5 + 0.8, q.x), sw = (a + 3.4 - u * 1.4) / 4.4, R = 1.5 + 9.2 * e, th = 2.9 * (1.0 - u) * sin(clamp(sw, 0.0, 1.0) * 3.1416), d = max(r - R, R - th - r), st = n2(vec2(r * 2.4, a * 1.2 + seed)); float on = step(0.36, t) * step(0.0, sw) * step(sw, 1.0);
        put(vec3(0.75, 0.0, 0.16), S(d - 0.18) * on * (1.0 - u * u)); put(mix(vec3(1.0, 0.25, 0.35), vec3(1.0), smoothstep(0.35, 0.95, (r - R + th) / max(th, 0.01)) * 0.8 + st * 0.3), S(d + st * 0.5 * u) * on * (1.0 - u * u)); }
      for (int k = 0; k < 14; k++) { float fk = float(k), r = h1(fk * 3.1 + seed), r2 = h1(fk * 7.7 + seed), u = clamp((t - 0.3 - 0.1 * r) / 0.6, 0.0, 1.0), a = fk * 0.449 * 2.0 + r; vec2 c = vec2(cos(a), sin(a) * 0.7) * (1.0 + 10.0 * r2) * (1.0 - pow(1.0 - u, 2.0)) + vec2(sin(t * 9.0 + fk) * 0.5, -3.5 * u * u), l = rot(t * 12.0 * (r - 0.5) + fk) * (q - c); l.y /= 0.35 + 0.65 * abs(sin(t * 14.0 + fk)); float d = max(length(l - vec2(0.16, 0.0)), length(l + vec2(0.16, 0.0))) - 0.38; put(mix(vec3(1.0, 0.3, 0.45), vec3(1.0, 0.8, 0.86), r), S(d) * step(0.001, u) * (1.0 - smoothstep(0.7, 1.0, u))); }` },
    // a magic circle opens on the ground, light shoots up, and something looks out of it
    rune: { w: 17, h: 30, life: 1.7, sdf: true, fs: `
      float on = smoothstep(0.12, 0.24, t) * (1.0 - smoothstep(0.76, 0.98, t)), W = 4.4 * on, top = smoothstep(30.0, 14.0, q.y), x = abs(q.x), st = n2(vec2(q.x * 2.2, q.y * 0.16 - t * 9.0)); put(vec3(0.42, 0.1, 1.0), exp(-max(x - W, 0.0) * 0.9) * on * 0.5 * top * smoothstep(1.0, 0.7, abs(p.x))); put(mix(vec3(0.3, 0.05, 0.85), vec3(0.75, 0.5, 1.0), st), S(x - W) * top * 0.86); put(vec3(1.0, 0.96, 0.85), smoothstep(W, W * 0.82, x) * smoothstep(W * 0.68, W * 0.84, x) * top); put(vec3(0.85, 0.68, 1.0), smoothstep(0.62, 0.86, st) * S(x - W) * top * 0.8);
      for (int k = 0; k < 4; k++) { float yk = mod(float(k) * 6.5 + t * 26.0, 26.0), d = abs(length(vec2(q.x / (W + 1.1), (q.y - yk) / 0.95)) - 1.0) * 0.95 - 0.09; put(vec3(1.0, 0.78, 0.35), S(d) * on * smoothstep(26.0, 12.0, yk)); }
      { vec2 g = vec2(q.x, q.y - t * 15.0) / vec2(1.25, 1.7), i = floor(g), f = fract(g) - 0.5; float r = h2(i + floor(seed)), gl = min(abs(abs(f.x) - 0.18 * step(0.5, h1(r * 9.0))) , abs(abs(f.y) - 0.24 * step(0.4, h1(r * 5.0)))) - 0.045; put(vec3(1.0, 0.85, 0.5), S(max(gl, bx(f, vec2(0.24, 0.3)))) * step(0.72, r) * step(W * 0.9, x) * on * top * smoothstep(8.2, 6.0, x)); }
      float o = smoothstep(0.3, 0.42, t) * (1.0 - smoothstep(0.66, 0.72, t)); o *= 1.0 - 0.95 * smoothstep(0.02, 0.0, abs(t - 0.53)); vec2 e = q - vec2(0.0, 9.5); float lid = 2.1 * o * (1.0 - pow(abs(e.x) / 3.9, 2.0)), d = max(abs(e.y) - lid, abs(e.x) - 3.9), ir = length(e - vec2(0.7 * sin(t * 17.0), 0.0)); if (o > 0.02) { put(vec3(0.06, 0.0, 0.14), S(d - 0.35)); put(vec3(1.0, 0.95, 0.75), S(d)); put(mix(vec3(1.0, 0.75, 0.1), vec3(0.95, 0.12, 0.3), smoothstep(0.5, 1.7, ir)), S(max(ir - 1.75, d))); put(vec3(0.04, 0.0, 0.08), S(max(abs(e.x - 0.7 * sin(t * 17.0)) - 0.4 * (1.0 - abs(e.y) / 1.9), d))); }`,
      floor: { r: 9.5, fs: `float g = smoothstep(0.0, 0.16, t) * (1.0 + 0.12 * smoothstep(0.8, 1.0, t)), a = t * 2.4, fade = 1.0 - smoothstep(0.82, 1.0, t); vec2 m = p * 9.5 / max(g, 0.01); float r = length(m), an = atan(m.y, m.x); put(vec3(0.16, 0.0, 0.42), S(r - 8.6) * 0.6);
        vec2 u = rot(a) * m, v = rot(a + 0.7854) * m, w = rot(-a * 1.6) * m; float d = min(min(abs(r - 8.6) - 0.13, abs(r - 7.2) - 0.07), min(abs(r - 3.1) - 0.1, abs(r - 1.2) - 0.08)); d = min(d, min(abs(max(abs(u.x), abs(u.y)) - 5.05) - 0.09, abs(max(abs(v.x), abs(v.y)) - 5.05) - 0.09)); float k = (an + a) * 3.8197, kr = h1(floor(k) + 3.0), kf = fract(k) - 0.5; d = min(d, max(min(abs(kf) - 0.07, abs(abs(r - 7.9) - 0.3 * kr) - 0.07), abs(abs(r - 7.9)) - 0.45) + step(0.36, abs(kf)) * 9.0); float k2 = (atan(w.y, w.x)) * 2.5465; d = min(d, max(abs(fract(k2) - 0.5) * 0.9 - 0.16, abs(r - 2.15) - 0.55));
        put(vec3(0.6, 0.2, 1.0), exp(-max(d, 0.0) * 3.5) * 0.75 * step(r, 9.2)); put(mix(vec3(1.0, 0.82, 0.4), vec3(1.0, 0.95, 1.0), 0.5 + 0.5 * sin(an * 3.0 - t * 30.0)), S(d)); A *= fade;` } },
    // a twister picks everything up and moves on
    tornado: { w: 20, h: 25, life: 1.8, sdf: true, fs: `
      float up = smoothstep(0.0, 0.2, t), gone = 1.0 - smoothstep(0.74, 1.0, t), H = 23.0 * up, y = q.y; vec3 ink = vec3(0.03, 0.05, 0.12);
      for (int pass = 0; pass < 2; pass++) { if (pass == 1) { float cx = sin(y * 0.3 + t * 9.0) * (0.3 + 0.055 * y) + (t - 0.4) * 3.0, R = (0.8 + 0.17 * y + 0.0065 * y * y) * (0.4 + 0.6 * up), x = q.x - cx, sd = x > 0.0 ? 1.0 : -1.0, rag = 0.4 * n2(vec2(y * 1.5 - t * 24.0 * sd, sd * 4.0 + seed)) * (0.4 + 0.07 * y), d = max(abs(x) - R - rag, y - H + 1.6 * n1(q.x * 1.2 + t * 20.0)), th = asin(clamp(x / (R + 0.4), -1.0, 1.0)); float b1 = fract(y * 0.36 + th * 0.42 + t * 7.0 + 0.3 * n1(y * 0.8)), b2 = n2(vec2(th * 2.0 + t * 26.0, y * 0.75));
            put(ink, S(d - 0.16) * gone); vec3 c = mix(vec3(0.2, 0.28, 0.42), vec3(0.58, 0.7, 0.84), smoothstep(-1.0, 0.5, -th) * 0.65 + b2 * 0.4); c = mix(c, vec3(0.96, 0.99, 1.0), smoothstep(0.7, 0.82, b1) * smoothstep(1.0, 0.93, b1)); c = mix(c, ink, smoothstep(0.62, 0.68, b1) * smoothstep(0.72, 0.69, b1) * 0.8); put(c, S(d) * gone * 0.96); }
        for (int k = 0; k < 7; k++) { float fk = float(k), ph = t * (24.0 - fk) + fk * 2.4, yy = min(H, 1.5 + fk * 2.7 + 1.6 * sin(t * 6.0 + fk)), front = step(0.0, sin(ph)); if (int(front) != pass) continue; float cx = sin(yy * 0.3 + t * 9.0) * (0.3 + 0.055 * yy) + (t - 0.4) * 3.0, R = (0.8 + 0.17 * yy + 0.0065 * yy * yy) * 1.4 + 0.6; vec2 l = rot(ph * 1.3 + fk) * (q - vec2(cx + cos(ph) * R, yy)); float d = k == 1 || k == 4 ? abs(length(l) - 0.62) - 0.17 : k == 2 ? max(abs(l.x) - 0.8 + abs(l.y) * 0.4, abs(l.y) - 0.3) : bx(l, vec2(0.62 - 0.05 * fk, 0.2 + 0.05 * mod(fk, 3.0))); put(ink, S(d - 0.13) * gone); put(k == 1 || k == 4 ? vec3(0.16, 0.19, 0.28) : k == 2 ? vec3(1.0, 0.3, 0.2) : k == 0 || k == 5 ? vec3(0.95, 0.65, 0.25) : vec3(0.35, 0.85, 0.95), S(d) * gone); } }
      for (int k = 0; k < 9; k++) { float fk = float(k), a = fk * 0.7 + t * 8.0, r = 0.9 + 0.5 * h1(fk + seed); vec2 c = vec2((t - 0.4) * 3.0 + cos(a) * (2.4 + 2.2 * up), 0.55 + 0.35 * sin(a * 1.7)); float d = length(q - c) - r * up; put(ink, S(d - 0.12) * gone * 0.8); put(mix(vec3(0.62, 0.72, 0.86), vec3(0.95, 0.98, 1.0), smoothstep(-0.6, 0.7, (q.y - c.y) / r)), S(d) * gone); }` },
    // a gravestone drops out of the sky, and a small ghost floats away
    rip: { w: 19, h: 20, life: 2, sdf: true, fs: `
      q /= 1.45; px /= 1.45;
      float f = min(t / 0.12, 1.0), a = max(0.0, t - 0.12), wob = 0.3 * exp(-a * 26.0) * cos(a * 70.0) * step(0.12, t), gone = 1.0 - smoothstep(0.88, 1.0, t); vec3 ink = vec3(0.05, 0.04, 0.1); vec2 s = vec2(q.x / (1.0 + wob), (q.y - (1.0 - f * f) * 16.0) / (1.0 - wob)); s = rot(0.05) * s;
      { float u = clamp(a / 0.22, 0.0, 1.0); for (int k = 0; k < 8; k++) { float fk = float(k), sd = mod(fk, 2.0) * 2.0 - 1.0; vec2 c = vec2(sd * (1.6 + 4.2 * (1.0 - pow(1.0 - u, 2.0)) * (0.5 + 0.5 * h1(fk))), 0.4 + 1.3 * h1(fk + 5.0) * u); put(vec3(0.82, 0.84, 0.95), S(length(q - c) - 1.0 * (1.0 - u) * (0.6 + 0.6 * h1(fk + 2.0))) * step(0.12, t)); } }
      float d = min(bx(s - vec2(0.0, 1.55), vec2(2.05, 1.75)), length(s - vec2(0.0, 3.25)) - 2.05), d3 = min(bx(s - vec2(0.45, 1.55), vec2(2.05, 1.75)), length(s - vec2(0.45, 3.25)) - 2.05), pl = bx(s - vec2(0.15, 0.3), vec2(2.9, 0.42)); put(ink, S(min(min(d, d3), pl) - 0.2) * gone); put(vec3(0.3, 0.29, 0.42), S(d3) * gone);
      vec3 st = mix(vec3(0.5, 0.5, 0.64), vec3(0.78, 0.79, 0.9), smoothstep(0.5, 5.0, s.y - s.x * 0.5)); st *= 0.9 + 0.18 * n2(s * 3.0 + seed); st = mix(st, vec3(0.93, 0.94, 1.0), smoothstep(-0.28, -0.16, d) * step(s.x, 0.6)); st = mix(st, ink, S(abs(s.x - 1.0 - (n1(s.y * 2.2 + seed) - 0.5) * 1.0) - 0.055 * smoothstep(1.8, 3.6, s.y)) * step(1.8, s.y)); put(st, S(d) * gone);
      { vec2 l = s - vec2(0.0, 3.35); float R = min(min(bx(l + vec2(1.32, 0.0), vec2(0.13, 0.62)), max(abs(length(l + vec2(1.12, -0.27)) - 0.26) - 0.12, -(l.x + 1.3))), sg(l, vec2(-1.1, 0.0), vec2(-0.78, -0.56)) - 0.12), I = bx(l + vec2(0.12, 0.0), vec2(0.13, 0.62)), P = min(bx(l - vec2(0.52, 0.0), vec2(0.13, 0.62)), max(abs(length(l - vec2(0.72, 0.25)) - 0.27) - 0.12, -(l.x - 0.54))), tx = min(min(R, I), P); tx = min(tx, bx(l + vec2(0.0, 1.35), vec2(1.15, 0.07))); tx = min(tx, bx(l + vec2(0.0, 1.75), vec2(0.8, 0.07))); put(vec3(0.95, 0.95, 1.0), S(tx - 0.03 + 0.04 * 0.0) * 0.5 * gone); put(vec3(0.16, 0.14, 0.27), S(length(vec2(0.0)) + tx) * gone); }
      put(vec3(0.4, 0.39, 0.54) + vec3(0.2) * step(0.45, s.y), S(pl) * gone); for (int k = 0; k < 9; k++) { float fk = float(k), gx = -3.2 + fk * 0.8, gh = 0.8 + 0.6 * h1(fk + 1.0), gd = abs(q.x - gx - 0.15 * q.y * sin(fk * 2.0 + t * 5.0)) * 0.9 - 0.2 * (1.0 - q.y / gh); put(ink, S(gd - 0.08) * step(q.y, gh + 0.1) * step(0.12, t) * gone); put(vec3(0.25, 0.85, 0.45), S(gd) * step(q.y, gh) * step(0.12, t) * gone); }
      float g = clamp((t - 0.26) / 0.7, 0.0, 1.0); if (g > 0.0) { float k = smoothstep(0.0, 0.16, g), al = 1.0 - smoothstep(0.72, 1.0, g); vec2 c = vec2(-2.6 * sin(g * 4.6) * g - 0.4, 3.4 + 8.2 * g), l = rot(0.25 * sin(t * 13.0)) * (q - c) / (1.15 * k); float bd = min(length(l - vec2(0.0, 0.35)) - 1.05, max(abs(l.x) - 1.05, max(l.y - 0.35, -l.y - 1.25 + 0.24 * sin(l.x * 7.5 + t * 34.0)))), ar = min(length((l - vec2(1.2, 0.05 + 0.18 * sin(t * 30.0))) * vec2(0.8, 1.3)), length((l - vec2(-1.2, 0.05 - 0.18 * sin(t * 30.0))) * vec2(0.8, 1.3))) - 0.34, gd = min(bd, ar);
        put(vec3(0.45, 0.85, 1.0), exp(-max(gd, 0.0) * 2.0) * 0.45 * al); put(vec3(0.1, 0.18, 0.4), S(gd - 0.13) * al); put(mix(vec3(0.62, 0.86, 1.0), vec3(1.0), smoothstep(-1.1, 0.7, l.y)), S(gd) * al * 0.96); float ey = min(length((l - vec2(0.38, 0.5)) * vec2(1.25, 0.8)), length((l - vec2(-0.38, 0.5)) * vec2(1.25, 0.8))) - 0.2, mo = length((l - vec2(0.0, -0.05)) * vec2(1.0, 0.8)) - 0.2; put(vec3(0.08, 0.1, 0.28), S(min(ey, mo)) * al); put(vec3(1.0, 0.55, 0.7), S(min(length((l - vec2(0.72, 0.12)) * vec2(0.7, 1.2)), length((l - vec2(-0.72, 0.12)) * vec2(0.7, 1.2))) - 0.14) * al * 0.8); float ha = abs(length((l - vec2(0.0, 1.78)) * vec2(1.0, 3.0)) - 0.72) - 0.17; put(vec3(0.5, 0.25, 0.0), S(ha - 0.12) * al); put(vec3(1.0, 0.85, 0.3), S(ha) * al); }` },
    // eight bits: a burst of blocks, then the two words nobody wants to read
    gameover: { w: 19, h: 15, y: 4.6, life: 1.9, free: true, sdf: true, fs: `
      float g = 0.36; vec2 P = floor(q / g), F = fract(q / g); float cell = step(0.06, min(min(F.x, 1.0 - F.x), min(F.y, 1.0 - F.y)) + px * 0.0), end = max(0.0, (t - 0.74) / 0.26);
      { float u = min(1.0, t / 0.3), R = 25.0 * (1.0 - pow(1.0 - u, 2.4)), r = length(P + 0.5), ph = h2(P + floor(seed)); put(ph < 0.3 ? vec3(1.0, 0.9, 0.2) : ph < 0.6 ? vec3(1.0, 0.3, 0.15) : ph < 0.85 ? vec3(1.0) : vec3(0.2, 0.9, 1.0), step(abs(r - R), 5.5 * (1.0 - u) + 0.5) * step(ph * 0.8, 1.0 - u) * step(u, 0.99) * cell); }
      float fall = floor(end * end * 46.0 * (0.5 + h1(P.x + seed))); vec2 Q = P + vec2(0.0, fall); float pop = step(0.12, t), pw = floor(17.0 * smoothstep(0.1, 0.18, t)); if (abs(Q.x + 0.5) < pw && Q.y > -11.0 && Q.y < 9.0 && pop > 0.5) { float bd = step(pw - 1.0, abs(Q.x + 0.5)) + step(Q.y, -10.0) + step(8.0, Q.y); put(bd > 0.0 ? (fract((Q.x + Q.y) * 0.125 - t * 6.0) < 0.5 ? vec3(1.0, 0.82, 0.15) : vec3(1.0, 0.25, 0.3)) : vec3(0.03, 0.02, 0.1), (bd > 0.0 ? cell : 0.86) * (1.0 - smoothstep(0.55, 1.0, end))); }
      for (int sh = 0; sh < 2; sh++) { vec2 T = Q - (sh == 0 ? vec2(1.0, -1.0) : vec2(0.0)); float row = T.y >= 1.0 ? 0.0 : 1.0, ty = T.y - (row < 0.5 ? 1.0 : -7.0), tx = T.x + 13.0, li = floor(tx / 6.6), lx = floor(tx - li * 6.6), n = li + row * 4.0, t0 = 0.2 + n * 0.035, dropd = floor(max(0.0, 1.0 - (t - t0) / 0.06) * 10.0); ty = floor((ty - dropd) ); if (t > t0 && li >= 0.0 && li < 4.0 && lx < 5.0 && ty >= 0.0 && ty < 5.0) { uint b = n < 0.5 ? 16272943u : n < 1.5 ? 15269425u : n < 2.5 ? 18732593u : n < 3.5 ? 33061407u : n < 4.5 ? 15255086u : n < 5.5 ? 18400580u : n < 6.5 ? 33061407u : 32045649u; float on = float((b >> uint(int(ty) * 5 + 4 - int(lx))) & 1u); put(sh == 0 ? vec3(0.45, 0.02, 0.2) : mix(vec3(1.0, 0.35, 0.25), vec3(1.0, 0.95, 0.4), ty / 4.0) * (0.8 + 0.2 * step(0.35, fract(t * 7.0))), on * (sh == 0 ? 1.0 : 0.25 + 0.75 * cell) * (1.0 - smoothstep(0.55, 1.0, end))); } }
      { vec2 T = Q - vec2(-4.0, 10.0 + floor(1.9 * abs(sin(t * 16.0)))); if (T.x >= 0.0 && T.x < 8.0 && T.y >= 0.0 && T.y < 8.0 && t > 0.24) { int row = 7 - int(T.y); uvec2 b = uvec2(0x3C7EDBDBu, 0x663C2400u); uint bits = row < 4 ? (b.x >> uint((3 - row) * 8)) : (b.y >> uint((7 - row) * 8)); float on = float((bits >> uint(7 - int(T.x))) & 1u); put(on > 0.5 ? vec3(0.95, 0.95, 1.0) : vec3(0.03, 0.02, 0.1), (on > 0.5 ? cell : step(1.0, T.y) * step(2.0, T.x) * step(T.x, 5.0)) * (1.0 - smoothstep(0.55, 1.0, end))); } }` },
    // something huge comes out of the ground, bites, chews and is gone
    chomp: { w: 19, h: 17, life: 1.6, sdf: true, fs: `
      float rise = smoothstep(0.0, 0.13, t) * (1.0 - smoothstep(0.78, 0.96, t)), snap = smoothstep(0.24, 0.285, t), chew = smoothstep(0.36, 0.42, t) * (1.0 - smoothstep(0.66, 0.74, t)), o = max(1.0 - snap, chew * 0.45 * (0.5 + 0.5 * sin((t - 0.36) * 62.0))), sq = 0.16 * exp(-max(0.0, t - 0.285) * 24.0) * step(0.285, t) * cos((t - 0.285) * 60.0); vec3 ink = vec3(0.06, 0.02, 0.12), skin = vec3(0.45, 0.16, 0.85);
      for (int k = 0; k < 10; k++) { float fk = float(k), r = h1(fk * 3.0 + seed), u = t / (0.42 + 0.2 * r), a = 0.5 + 2.2 * (fk + r) / 10.0; vec2 c = vec2(cos(a) * 15.0 * u, sin(a) * 17.0 * u - 20.0 * u * u), l = rot(fk + t * 14.0 * (r - 0.5)) * (q - c); float d = max(abs(l.x) * 0.9 + abs(l.y) * 0.5, abs(l.y)) - 0.35 - 0.55 * h1(fk + 9.0); put(ink, S(d - 0.13)); put(mix(vec3(0.35, 0.25, 0.4), vec3(0.62, 0.5, 0.6), step(0.0, l.y)), S(d)); }
      vec2 m = vec2(q.x / (6.3 * (1.0 + sq)), q.y / (6.3 * (1.0 - sq)) + (1.0 - rise) * 2.6 - 0.02); m = rot(0.05 * sin(t * 40.0) * chew) * m; float ha = abs(m.x), top = 1.52 + 0.14 * o, X = m.x, Y = m.y;
      { float hy = Y - top + 0.16, hn = max(abs(ha - 0.72 - hy * 0.25 - hy * hy * 0.8) - 0.16 * (1.0 - hy / 0.7), max(-hy - 0.3, hy - 0.7)); put(ink, S((hn - 0.03) * 6.0)); put(mix(vec3(1.0, 0.9, 0.65), vec3(0.6, 0.35, 0.25), step(0.5, fract(hy * 6.0 + ha))), S(hn * 6.0)); }
      { float sp = max(abs(fract(X * 4.4) - 0.5) / 4.4 - 0.1 * (1.0 - (Y - top + 0.03) / 0.3), max(abs(X) - 0.52, top - 0.12 - Y)); put(ink, S((sp - 0.025) * 6.0)); put(vec3(1.0, 0.3, 0.55), S(sp * 6.0)); }
      vec2 e = vec2(ha / 1.16, (Y - 0.3) / (Y > 0.3 ? top - 0.3 : 1.2)); float hd = (pow(pow(e.x, 3.0) + pow(abs(e.y), 3.0), 0.3333) - 1.0) * 0.85; put(ink, S((hd - 0.035) * 6.0)); vec3 sk = mix(skin * 0.55, skin * 1.25, smoothstep(0.2, 1.5, Y - ha * 0.3)); vec2 sg_ = m / 0.24, sc = floor(sg_); sk = mix(sk, vec3(0.25, 0.07, 0.6), smoothstep(0.04, -0.04, length(fract(sg_) - 0.5) - 0.38 * h2(sc)) * step(0.45, h2(sc + 4.0))); sk = mix(sk, vec3(0.8, 0.6, 1.0), smoothstep(-0.12, -0.05, hd) * smoothstep(0.4, 1.3, Y) * 0.7); put(sk, S(hd * 6.0));
      float mw = 1.0, arc = sqrt(max(0.0, 1.0 - X * X / (mw * mw))), up = 0.62 + (0.02 + 0.52 * o) * arc, lo = 0.62 - (0.04 + 0.5 * o) * arc, gap = up - lo, md = max(max(Y - up, lo - Y), ha - mw + 0.03); put(ink, S((md - 0.075) * 6.0)); put(vec3(0.95, 0.35, 0.65), S((md - 0.045) * 6.0)); vec3 mo = mix(vec3(0.5, 0.02, 0.16), vec3(0.1, 0.0, 0.06), smoothstep(0.0, 0.5, Y - lo)); mo = mix(mo, vec3(1.0, 0.35, 0.45), S((length(vec2(X * 0.6, (Y - lo) * 1.5)) - 0.34) * 6.0)); put(mo, S(md * 6.0));
      float n = 4.0, u1 = abs(fract(X * n) - 0.5) * 2.0, u2 = abs(fract(X * n + 0.5) - 0.5) * 2.0, l1 = min(0.36 * (0.75 + 0.4 * h1(floor(X * n) + 3.0)), max(gap, 0.13)), l2 = min(0.32 * (0.75 + 0.4 * h1(floor(X * n + 0.5) + 8.0)), max(gap, 0.13)), a1 = (u1 + (up - Y) / l1 - 1.0) * 0.12, a2 = (u2 + (Y - lo) / l2 - 1.0) * 0.12; put(ink, S(max(a2 - 0.022, md) * 6.0)); put(vec3(0.9, 0.84, 0.66), S(max(a2, md) * 6.0)); put(ink, S(max(a1 - 0.022, md) * 6.0)); put(vec3(1.0, 0.98, 0.9), S(max(a1, md) * 6.0));
      { vec2 ec = vec2(ha - 0.4, Y - top + 0.24); float ed = length(ec * vec2(1.0, 1.1)) - 0.2, happy = chew; put(ink, S((ed - 0.04) * 6.0)); vec3 ey = mix(vec3(1.0, 0.95, 0.4), vec3(1.0, 0.55, 0.1), smoothstep(0.02, 0.2, length(ec))); ey = mix(ey, ink, S((abs(ec.x) - 0.045 * (1.0 - abs(ec.y) * 4.4)) * 6.0)); put(ey, S(ed * 6.0)); put(skin * 0.6, S(ed * 6.0) * step(0.02 - 0.55 * ec.x, ec.y - 0.02)); put(skin * 0.8, S(ed * 6.0) * happy * step(ec.y, -0.04 + 0.6 * ec.x * ec.x * 4.0)); }
      { float u = (t - 0.275) / 0.13; if (u > 0.0 && u < 1.0) { vec2 c = q - vec2(0.0, 4.0); float an = atan(c.y, c.x), r = length(c), ray = step(0.55, h1(floor(an * 5.1) + seed)); put(vec3(1.0, 0.95, 0.7), ray * S(abs(fract(an * 5.1) - 0.5) * r * 0.2 - 0.22 * (1.0 - u)) * step(6.6 + 1.5 * u, r) * step(r, 7.2 + 4.0 * u)); } }`,
      floor: { r: 9, fs: `float u = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.86, 1.0, t)), r = length(p) * 9.0, a = atan(p.y, p.x), R = (6.4 + 0.9 * (n1(a * 5.0 + 20.0) - 0.5)) * u; put(vec3(0.28, 0.22, 0.34), S(r - R - 0.8 * u)); put(vec3(0.03, 0.01, 0.06), S(r - R)); float ck = abs(fract(a * 1.75 + 0.15 * n1(r * 1.2)) - 0.5) * r * 0.55; put(vec3(0.05, 0.02, 0.09), S(ck - 0.16 * (1.0 - r / 8.8)) * step(r, 8.8 * u));` } },
    // a visitor takes the wreck along
    ufo: { w: 25, h: 20, life: 2.1, sdf: true, fs: `
      float in_ = smoothstep(0.0, 0.17, t), out_ = smoothstep(0.8, 0.95, t), beam = smoothstep(0.18, 0.26, t) * (1.0 - smoothstep(0.7, 0.76, t)), gone = 1.0 - smoothstep(0.93, 0.99, t); vec3 ink = vec3(0.03, 0.05, 0.13); vec2 c = vec2(9.0 * pow(1.0 - in_, 2.0) - 8.0 * out_ * out_, 10.6 + 4.0 * (1.0 - in_) + 6.0 * out_ * out_ + 0.35 * sin(t * 24.0)); float tilt = 0.35 * (1.0 - in_) + 0.45 * out_ + 0.05 * sin(t * 17.0), sc = 1.0 - 0.75 * out_;
      { float y = q.y, w = mix(5.2, 1.7, clamp(y / c.y, 0.0, 1.0)) * (0.3 + 0.7 * beam), d = max(abs(q.x - c.x * y / c.y) - w, y - c.y), e = abs(q.x - c.x * y / c.y) / w; put(mix(vec3(0.35, 1.0, 0.75), vec3(0.9, 1.0, 0.8), 0.4 * (1.0 - e)), S(d) * beam * (0.34 + 0.3 * smoothstep(0.75, 1.0, e))); float rg = fract(y * 0.24 - t * 9.0), cu = y + e * e * 0.8, r2 = fract(cu * 0.24 - t * 9.0); put(vec3(0.85, 1.0, 0.9), smoothstep(0.78, 0.9, r2) * smoothstep(1.0, 0.95, r2) * S(d) * beam * 0.7);
        float u = clamp((t - 0.24) / 0.46, 0.0, 1.0); vec2 b = rot(t * 11.0) * (q - vec2(0.7 * sin(t * 14.0), 1.6 + 7.6 * u * u)) / (1.35 - 0.95 * u); float wh = min(abs(length(b - vec2(1.25, -0.4)) - 0.62), abs(length(b - vec2(-1.25, -0.4)) - 0.62)) - 0.17, fr = min(min(sg(b, vec2(-1.25, -0.4), vec2(-0.1, 0.15)), sg(b, vec2(-0.1, 0.15), vec2(0.95, 0.55))), min(sg(b, vec2(0.95, 0.55), vec2(1.25, -0.4)), sg(b, vec2(-0.9, 0.55), vec2(0.7, 0.45)) - 0.12)) - 0.17, bk = min(wh, fr); float on = step(0.02, u) * step(u, 0.97); put(vec3(0.9, 1.0, 0.85), S(bk - 0.2) * on); put(vec3(0.04, 0.08, 0.16), S(bk) * on);
        for (int k = 0; k < 6; k++) { float fk = float(k), v = fract(t * 2.6 + fk * 0.37); vec2 pc = rot(t * 9.0 + fk) * (q - vec2((h1(fk + seed) - 0.5) * 7.0 * (1.0 - v), 9.6 * v)); put(vec3(0.1, 0.3, 0.3), S(bx(pc, vec2(0.28, 0.17) * (1.0 - 0.5 * v))) * beam); } }
      vec2 l = rot(tilt) * (q - c) / (sc * 1.12); float dm = max(length((l - vec2(0.0, 0.95)) * vec2(1.0, 0.95)) - 2.25, -l.y + 0.2), ds = (length(l * vec2(1.0, 3.35)) - 5.2) * 0.36, bt = (length((l + vec2(0.0, 1.0)) * vec2(1.0, 2.4)) - 2.4) * 0.5; put(vec3(0.4, 1.0, 0.8), exp(-max(min(ds, dm), 0.0) * 1.5) * 0.4 * gone); put(ink, S(min(min(dm, ds), bt) - 0.2) * gone); put(vec3(0.3, 0.9, 0.7) * (0.6 + 0.4 * beam), S(bt) * gone);
      put(mix(vec3(0.2, 0.5, 0.75), vec3(0.65, 0.95, 1.0), smoothstep(0.0, 2.4, l.y - l.x * 0.4)), S(dm) * gone); { vec2 al = l - vec2(0.15 * sin(t * 12.0), 1.95); float hd = length(al * vec2(1.0, 0.82) - vec2(0.0, 0.1 * al.x * al.x)) - 0.78; put(ink, S(hd - 0.1) * S(dm) * gone); put(vec3(0.5, 0.95, 0.35), S(hd) * S(dm) * gone); vec2 ay = vec2(abs(al.x) - 0.33, al.y - 0.05); float ey = length(rot(0.5) * ay * vec2(1.9, 1.0)) - 0.3; put(ink, S(ey) * gone); put(vec3(1.0), S(length(ay - vec2(-0.02, 0.12)) - 0.07) * gone); put(ink, S(max(abs(length(al - vec2(0.0, -0.32)) - 0.18) - 0.035, al.y + 0.36)) * gone); }
      put(vec3(1.0), S(max(abs(length((l - vec2(0.0, 0.95)) * vec2(1.0, 0.95)) - 1.92) - 0.07, max(-l.x - 1.6, l.x + 0.5))) * step(1.7, l.y) * 0.8 * gone); put(mix(vec3(0.42, 0.46, 0.62), vec3(0.88, 0.92, 1.0), smoothstep(-1.2, 1.0, l.y)), S(ds) * gone); put(vec3(0.3, 0.33, 0.48), S(max(abs(l.y + 0.12 + l.x * l.x * 0.012) - 0.05, ds)) * gone); { float lx = l.x / 1.25, li = floor(lx + 0.5); vec2 lp = vec2((lx - li) * 1.25, l.y + 0.62 - li * li * 0.045); float ld = length(lp) - 0.27, on = step(0.5, fract(li * 0.34 - t * 9.0)); if (abs(li) < 3.5) { put(ink, S(ld - 0.09) * gone); put(mix(vec3(0.55, 0.12, 0.2), li == 0.0 || abs(li) == 2.0 ? vec3(1.0, 0.9, 0.3) : vec3(1.0, 0.35, 0.5), on), S(ld) * gone); } }
      { float z = smoothstep(0.86, 0.95, t) * (1.0 - smoothstep(0.95, 1.0, t)); vec2 s = rot(-0.72) * (q - vec2(-7.4, 16.6)); put(vec3(0.8, 1.0, 0.95), max(S(max(abs(s.x) - 2.6 * z, abs(s.y) - 0.12 * z)), S(max(abs(s.y) - 2.6 * z, abs(s.x) - 0.12 * z))) * step(0.01, z)); }`,
      floor: { r: 6.6, fs: `float beam = smoothstep(0.18, 0.26, t) * (1.0 - smoothstep(0.7, 0.76, t)), r = length(p) * 6.6; put(vec3(0.5, 1.0, 0.8), S(r - 5.4) * 0.4 * beam); put(vec3(0.85, 1.0, 0.9), S(abs(r - 5.4) - 0.14) * beam); float w = fract(1.0 - r / 5.4 + t * 7.0); put(vec3(0.85, 1.0, 0.9), S(r - 5.4) * smoothstep(0.8, 0.95, w) * 0.6 * beam);` } },
    // a sword as tall as a house falls from the sky
    sword: { w: 12, h: 26, life: 1.6, sdf: true, fs: `
      q /= 0.7; px /= 0.7;
      float hit = 0.13, f = min(t / hit, 1.0), a = max(0.0, t - hit), oy = (1.0 - f) * 34.0, dis = smoothstep(0.6, 0.98, t); vec2 s = vec2(q.x + 0.12 * exp(-a * 16.0) * sin(a * 160.0) * q.y * 0.3, q.y - oy); vec3 ink = vec3(0.1, 0.05, 0.02);
      if (t < hit) put(vec3(1.0, 0.92, 0.6), exp(-abs(q.x) * 1.1) * 0.8 * step(0.0, s.y)); float la = exp(-abs(q.x) * 0.55) * smoothstep(34.0, 10.0, q.y) * exp(-a * 7.0) * step(hit, t); put(vec3(1.0, 0.85, 0.45), la * 0.85);
      float bw = 1.35 - 0.012 * s.y + 0.0 * a, blade = max(abs(s.x) - bw, s.y - 15.0), gy = s.y - 15.4 - 0.05 * s.x * s.x, wing = max(abs(gy) - 0.62 * (1.0 - abs(s.x) / 6.2) - 0.1, abs(s.x) - 5.4), fe = max(max(abs(fract(abs(s.x) * 0.95) - 0.5) / 0.95 - 0.3, abs(s.x) - 5.2), max(-gy, gy - 0.3 - abs(s.x) * 0.52)); fe = max(fe, 1.1 - abs(s.x)); float grip = max(abs(s.x) - 0.42, abs(s.y - 18.2) - 2.6), pom = length(s - vec2(0.0, 21.4)) - 0.95, gem = length((s - vec2(0.0, 15.5)) * vec2(1.0, 0.85)) - 0.85, all_ = min(min(min(blade, wing), min(grip, pom)), min(fe, gem));
      float nz = fb(vec2(q.x * 0.9, q.y * 0.55 - t * 3.0)), burn = q.y / 24.0 * 0.45 + nz * 0.65 - dis * 1.25 + 0.05, keep = smoothstep(0.0, 0.03, burn), emb = smoothstep(0.1, 0.0, burn) * keep; put(vec3(1.0, 0.8, 0.35), exp(-max(all_, 0.0) * 1.5) * 0.55 * (1.0 - dis)); put(ink, S(all_ - 0.17) * keep);
      vec3 st = s.x < 0.0 ? vec3(0.97, 0.98, 1.0) : vec3(0.62, 0.7, 0.88); st = mix(st, vec3(1.0), smoothstep(bw - 0.32, bw - 0.2, abs(s.x)) * 0.8); float ru = max(abs(s.x) - 0.34, abs(s.y - 7.6) - 6.4), ry = fract(s.y * 0.62), rk = h1(floor(s.y * 0.62) + floor(seed)), gl = S(min(abs(abs(s.x) - (rk < 0.5 ? (ry - 0.25) * 0.45 : (0.75 - ry) * 0.45)) - 0.05, max(abs(ry - (rk < 0.3 ? 0.5 : 0.78)) * 1.6 - 0.07, abs(s.x) - 0.2))) * step(0.16, ry) * step(ry, 0.86); st = mix(st, vec3(1.0, 0.62, 0.12), S(ru)); st = mix(st, vec3(1.0, 1.0, 0.85), S(ru + 0.03) * gl * (0.55 + 0.45 * sin(s.y * 1.3 - t * 40.0))); st += 0.5 * smoothstep(0.55, 0.0, abs(s.y - 15.0 + mod(a * 60.0, 26.0) + s.x)); put(st, S(blade) * keep);
      put(mix(vec3(0.85, 0.5, 0.1), vec3(1.0, 0.93, 0.6), smoothstep(-0.2, 2.6, gy)), S(fe) * keep); put(ink, S(abs(fe) - 0.06) * keep * 0.7); put(mix(vec3(0.2, 0.22, 0.5), vec3(0.4, 0.5, 0.95), step(0.5, fract(s.y * 0.9 + s.x * 0.5))), S(grip) * keep); put(mix(vec3(0.85, 0.48, 0.08), vec3(1.0, 0.9, 0.5), step(0.0, gy)), S(min(wing, pom)) * keep); put(ink, S(gem - 0.14) * keep); put(mix(vec3(0.1, 0.55, 1.0), vec3(0.85, 1.0, 1.0), smoothstep(0.7, 0.0, length(s - vec2(-0.25, 15.85)))), S(gem) * keep); put(vec3(1.0, 0.95, 0.7), emb * S(all_ - 0.1));
      { float u = clamp(a / 0.3, 0.0, 1.0), r = length(vec2(q.x, q.y * 1.6)), an = atan(q.y, q.x); put(vec3(1.0, 0.95, 0.75), exp(-r * 0.5) * exp(-a * 11.0) * step(hit, t)); for (int k = 0; k < 9; k++) { float fk = float(k), rr = h1(fk * 2.0 + seed), b = 0.35 + 2.45 * (fk + 0.5) / 9.0, v = a / 0.4; vec2 c = vec2(cos(b) * 10.0 * v * (0.6 + rr), sin(b) * 13.0 * v - 14.0 * v * v), l = rot(fk + t * 12.0) * (q - c); float d = abs(l.x) + abs(l.y) * 0.6 - 0.5 - 0.4 * rr; put(ink, S(d - 0.12) * step(hit, t)); put(mix(vec3(0.55, 0.5, 0.55), vec3(0.85, 0.8, 0.8), step(0.0, l.y)), S(d) * step(hit, t)); } }`,
      floor: { r: 10, fs: `float a = max(0.0, t - 0.13), u = min(1.0, a / 0.12), r = length(p) * 10.0, an = atan(p.y, p.x), fade = (1.0 - smoothstep(0.75, 1.0, t)) * step(0.13, t), k = an * 1.4324 + 0.32 * (n1(r * 0.9 + floor(an * 1.4324 + 4.5) * 7.0) - 0.5), cr = abs(fract(k) - 0.5) * r * 0.7 - 0.3 * (1.0 - r / (9.5 * u + 0.01)); cr = min(cr, r - 1.9 * u); put(vec3(1.0, 0.6, 0.15), exp(-max(cr, 0.0) * 2.2) * step(r, 9.8 * u) * 0.6 * fade); put(vec3(0.2, 0.08, 0.02), S(cr - 0.12) * step(r, 9.6 * u) * fade); put(vec3(1.0, 0.93, 0.6), S(cr) * step(r, 9.4 * u) * fade); float w = min(1.0, a / 0.35); put(vec3(1.0, 0.95, 0.8), S(abs(r - 9.6 * w) - 0.45 * (1.0 - w)) * step(0.13, t) * step(w, 0.99));` } },
    // a clock runs wild, stops, and breaks
    timestop: { w: 25, h: 23, y: 8.4, life: 1.9, free: true, sdf: true, fs: `
      float grow = smoothstep(0.0, 0.14, t), k = grow * (1.0 + 0.12 * sin(grow * 3.14)), stop_ = 0.5, brk = max(0.0, (t - 0.6) / 0.4), gone = 1.0 - smoothstep(0.55, 1.0, brk); vec3 ink = vec3(0.08, 0.05, 0.12); vec2 m = q / max(k, 0.01);
      if (brk > 0.0) { float a = atan(m.y, m.x), si = mod(floor((a + 3.14159) * 1.750704 + 0.35 * n1(length(m) * 0.5)), 11.0), ri = step(3.6 + 0.8 * h1(si), length(m)), ca = (si + 0.5) / 1.750704 - 3.14159; vec2 dir = vec2(cos(ca), sin(ca)); float sp = 0.35 + 0.65 * h1(si * 3.0 + ri * 7.0); vec2 off = dir * (0.35 + 6.0 * sp * brk * brk + ri * 2.0 * brk) * step(0.0, brk) + vec2(0.0, -4.0 * brk * brk * sp); m -= off; float a2 = atan(m.y, m.x), s2 = mod(floor((a2 + 3.14159) * 1.750704 + 0.35 * n1(length(m) * 0.5)), 11.0); if (s2 != si) { m = vec2(99.0); } }
      float r = length(m), an = atan(m.x, m.y); put(vec3(0.3, 0.85, 1.0), exp(-abs(r - 7.6) * 0.8) * 0.4 * grow * (1.0 - brk) * smoothstep(1.0, 0.8, length(p))); put(ink, S(r - 7.75) * gone); float teeth = r - 7.4 - 0.0 * an; put(mix(vec3(0.8, 0.48, 0.12), vec3(1.0, 0.88, 0.5), 0.5 + 0.5 * sin(an * 2.0 + 0.8 + t * 3.0)), S(teeth) * gone); put(ink, S(r - 6.55) * gone); put(mix(vec3(1.0, 0.97, 0.86), vec3(0.86, 0.78, 0.66), smoothstep(1.0, 6.5, r)), S(r - 6.4) * gone);
      { float h = an * 1.9099, i = floor(h + 0.5), f = (h - i) / 1.9099 * r, big = step(0.5, 1.0 - abs(sign(mod(i, 3.0)))); put(ink, S(max(abs(f) - 0.11 - 0.14 * big, abs(r - 5.45) - 0.45 - 0.2 * big)) * gone); float h2_ = an * 9.5493, f2 = (fract(h2_ + 0.5) - 0.5) / 9.5493 * r; put(ink, S(max(abs(f2) - 0.045, abs(r - 6.05) - 0.17)) * gone); float gr = r - 2.55 - 0.16 * clamp(sin(an * 16.0 + min(t, stop_) * 40.0) * 2.5, -1.0, 1.0), gi = max(gr, 1.8 - r); put(vec3(0.78, 0.62, 0.42), S(gi) * 0.75 * gone); }
      { float tt = min(t, stop_) / stop_, spin = 1.0 - pow(1.0 - tt, 2.0), a1 = spin * 44.0, a2 = spin * 44.0 / 6.0 + 0.6; a1 += 0.12 * exp(-max(0.0, t - stop_) * 40.0) * sin((t - stop_) * 160.0) * step(stop_, t); vec2 h1_ = rot(a1) * m, h2_ = rot(a2) * m; float d1 = max(abs(h1_.x) - 0.2 * (1.0 - h1_.y / 7.4) - 0.05, max(-h1_.y - 1.3, h1_.y - 5.6)), d2 = max(abs(h2_.x) - 0.36 * (1.0 - h2_.y / 5.4) - 0.05, max(-h2_.y - 1.0, h2_.y - 3.7)); float bl = 0.16 * (1.0 - tt) * step(t, stop_); put(vec3(0.75, 0.1, 0.2), smoothstep(0.9, 0.0, abs(mod(atan(m.x, m.y) - a1 + 6.2832 * 20.0, 6.2832) - 5.7) ) * S(r - 5.6) * (1.0 - tt) * 0.45); put(ink, S(min(d1, d2)) * gone); put(vec3(0.85, 0.12, 0.25), S(d1 + 0.07) * gone); put(ink, S(r - 0.62) * gone); put(vec3(1.0, 0.85, 0.45), S(r - 0.42) * gone); }
      { float u = clamp((t - stop_) / 0.09, 0.0, 1.0), a = atan(m.y, m.x), kk = (a + 3.14159) * 1.750704 + 0.35 * n1(r * 0.5), cr = abs(fract(kk) - 0.5); cr = (0.5 - cr) / 1.75 * r - 0.05; put(vec3(0.75, 0.97, 1.0), S(cr) * S(r - 7.4 * u) * step(stop_, t) * gone); float w = clamp((t - stop_) / 0.2, 0.0, 1.0), rr = length(q); put(vec3(0.7, 0.95, 1.0), S(abs(rr - 10.0 * w) - 0.5 * (1.0 - w)) * step(stop_, t) * step(w, 0.99)); put(vec3(0.9, 1.0, 1.0), exp(-abs(t - stop_) * 60.0) * 0.6 * S(rr - 7.7)); }` },
    // it grows out of the wreck, opens, and falls apart
    rose: { w: 17, h: 19, life: 2, sdf: true, fs: `
      float gr = smoothstep(0.0, 0.2, t), op = smoothstep(0.14, 0.5, t), fall = smoothstep(0.66, 1.0, t), gone = 1.0 - smoothstep(0.84, 1.0, t); vec3 ink = vec3(0.12, 0.0, 0.05); float H = 9.5 * gr, sx = 0.7 * sin(q.y * 0.42) * (q.y / 9.5), dy = q.y - H;
      { float st = max(abs(q.x - sx) - 0.3, dy), i = floor(q.y / 1.7), sd = mod(i, 2.0) * 2.0 - 1.0, ty = (fract(q.y / 1.7) - 0.5) * 1.7, tx = (q.x - sx) * sd - 0.25, tn = max(max(abs(ty - tx * 0.35) - 0.3 * (1.0 - tx / 0.85), -tx), dy + 0.8); put(vec3(0.0, 0.07, 0.04), S(min(st, tn) - 0.15) * gone); put(mix(vec3(0.04, 0.3, 0.14), vec3(0.3, 0.75, 0.3), smoothstep(0.25, -0.25, q.x - sx)), S(min(st, tn)) * gone);
        for (int k = 0; k < 3; k++) { float fk = float(k), s = k == 1 ? -1.0 : 1.0, g = smoothstep(0.12 + fk * 0.05, 0.3 + fk * 0.05, t), y0 = 2.0 + fk * 2.0; vec2 l = q - vec2(0.7 * sin(y0 * 0.42) * y0 / 9.5, y0); l.x *= s; l = rot(0.5 + 0.08 * sin(t * 9.0 + fk)) * l / max(g, 0.01); float x = l.x / 4.0, hw = 0.95 * sin(clamp(x, 0.0, 1.0) * 3.1416) * (1.15 - 0.55 * x) + 0.09 * abs(fract(l.x * 1.7) - 0.5), d = max(abs(l.y) - hw, max(-l.x, l.x - 4.0)); put(vec3(0.0, 0.07, 0.04), S((d - 0.16)) * gone * step(0.01, g)); put(mix(vec3(0.05, 0.36, 0.15), vec3(0.25, 0.68, 0.28), step(0.0, l.y)) * (0.85 + 0.25 * step(0.5, fract(l.x * 1.3 - abs(l.y) * 0.9))), S(d) * gone * step(0.01, g)); } }
      vec2 c = vec2(0.7 * sin(H * 0.42) * H / 9.5, H + 0.6), m = q - c; float R = mix(1.3, 5.6, op) * gr, an = atan(m.y, m.x), r = length(m * vec2(1.0, 1.08)) / max(R, 0.01), al = gone;
      for (int k = 0; k < 5; k++) { float a = float(k) * 1.2566 + 0.6; vec2 l = rot(-a) * m; float d = max(abs(l.y) - 0.75 * (1.0 - l.x / (R * 1.28 + 0.01)), max(-l.x, l.x - R * 1.28)); put(vec3(0.0, 0.07, 0.04), S(d - 0.14) * al); put(vec3(0.08, 0.45, 0.18), S(d) * al); }
      float turn = (1.0 - op) * 2.6, eat = 1.0 - fall * 1.1, ed = r - (1.0 + 0.075 * sin(an * 5.0 + turn * 2.0) + 0.03 * sin(an * 9.0 + 2.0)) * eat; put(ink, S((ed - 0.03) * R) * al * step(0.02, eat)); float sp = (an + turn) * 0.4775 + log(r + 0.05) * mix(2.6, 1.7, op), fs = fract(sp), ps = floor(sp); vec3 dk = vec3(0.32, 0.0, 0.08), md = vec3(0.92, 0.05, 0.2), li = vec3(1.0, 0.55, 0.62), co = mix(dk, md, smoothstep(0.02, 0.6, fs)); co = mix(co, li, smoothstep(0.72, 0.98, fs) * 0.9); co = mix(co, ink, smoothstep(0.1, 0.0, fs) * smoothstep(0.04, 0.16, r)); co = mix(co, dk, smoothstep(0.32, 0.02, r) * 0.5); co *= 0.86 + 0.2 * smoothstep(-0.8, 0.8, (m.y - m.x * 0.5) / max(R, 0.01)); put(co, S(ed * R) * al * step(0.02, eat));
      for (int k = 0; k < 12; k++) { float fk = float(k), rr = h1(fk * 4.0 + seed), u = clamp((t - 0.62 - 0.12 * rr) / 0.38, 0.0, 1.0), a = fk * 0.5236 + rr; if (u <= 0.0) continue; vec2 pc = c + vec2(cos(a), sin(a) * 0.8) * (3.4 + 3.6 * u) + vec2(1.1 * sin(u * 9.0 + fk), -6.5 * u * u), l = rot(a + u * 5.0 * (rr - 0.5)) * (q - pc); l.y /= 0.4 + 0.6 * abs(cos(u * 8.0 + fk)); float d = max(length(l - vec2(0.45, 0.0)), length(l + vec2(0.45, 0.0))) - 1.1; put(ink, S(d - 0.11) * (1.0 - u * u)); put(mix(md, li, smoothstep(-0.8, 0.8, l.x)), S(d) * (1.0 - u * u)); }
      { float gx = 0.0; for (int k = 0; k < 6; k++) { float fk = float(k), v = fract(t * 1.1 + fk * 0.37), a = fk * 1.9; vec2 pc = c + vec2(cos(a), sin(a)) * (R * 0.4 + 5.0 * v), l = q - pc; gx = max(gx, exp(-abs(l.x) * 9.0 - abs(l.y) * 2.2) + exp(-abs(l.y) * 9.0 - abs(l.x) * 2.2) - v); } put(vec3(1.0, 0.9, 0.8), clamp(gx, 0.0, 1.0) * op * (1.0 - fall)); }` },
  };
  const NOISE = `float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); } float h2(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); } float n1(float x){ float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.0), f * f * (3.0 - 2.0 * f)); }
      float n2(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); } float fb(vec2 q){ return n2(q) * 0.55 + n2(q * 2.1 + 3.0) * 0.3 + n2(q * 4.3 + 7.0) * 0.15; }`;
  const SHAPES = `vec3 C = vec3(0.0); float A = 0.0, px = 0.02; float S(float d){ return smoothstep(px, -px, d); } void put(vec3 q, float k){ k = clamp(k, 0.0, 1.0); float o = k + A * (1.0 - k); C = mix(C, q, k / max(o, 0.0001)); A = o; }
      mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, s, -s, c); } float bx(vec2 q, vec2 b){ q = abs(q) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); } float sg(vec2 q, vec2 a, vec2 b){ vec2 d = b - a; return length(q - a - d * clamp(dot(q - a, d) / dot(d, d), 0.0, 1.0)); }`;
  const ground = s => `vP = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(at + vec3(position.x, 0.0, -position.y) * size.x, 1.0);`, upright = s => `vP = position.xy; vec4 c = viewMatrix * vec4(at, 1.0); vec3 up = ${s.free ? 'vec3(0.0, 1.0, 0.0)' : 'normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)'}, side = normalize(cross(up, vec3(0.0, 0.0, 1.0)));
      gl_Position = projectionMatrix * vec4(c.xyz + side * position.x * size.x * 0.5 + up * ${s.free ? 'position.y * size.y * 0.5' : '(position.y * 0.5 + 0.5) * size.y'}, 1.0);`;
  const showMat = (THREE, s, floor) => new THREE.ShaderMaterial({
    uniforms: { at: { value: new THREE.Vector3() }, size: { value: new THREE.Vector2(s.w || s.r, s.h || s.r) }, t: { value: 0 }, seed: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, ...(s.add ? { blending: THREE.AdditiveBlending } : {}),
    vertexShader: `uniform vec3 at; uniform vec2 size; varying vec2 vP; void main(){ ${floor ? ground(s) : upright(s)} }`,
    fragmentShader: `uniform float t, seed; varying vec2 vP; ${NOISE} ${s.sdf || floor ? SHAPES : ''}
      void main(){ vec2 p = ${s.free || floor ? 'vP' : 'vec2(vP.x, vP.y * 0.5 + 0.5)'}; vec4 col = vec4(0.0); ${floor ? `px = clamp(0.7 * length(fwidth(vP)) * ${s.r.toFixed(1)}, 0.01, 0.4);` : s.sdf ? `vec2 q = p * vec2(${(s.w / 2).toFixed(2)}, ${(s.free ? s.h / 2 : s.h).toFixed(2)}); px = clamp(0.7 * fwidth(vP.x) * ${(s.w / 2).toFixed(2)}, 0.01, 0.4);` : ''}
      ${s.fs} ${s.sdf || floor ? `col = vec4(C, A${floor ? '' : ` * smoothstep(1.0, 0.94, abs(vP.x)) * smoothstep(1.0, 0.95, ${s.free ? 'abs(vP.y)' : 'vP.y'})`}); /* soft edges */` : ''} if (col.a < 0.004) discard; gl_FragColor = col; }` });      // (colours are written as they should look: no conversion)
  // emblems popping out of explosions, each with a ring running along the ground: fire(id, x, y, z, size), move(dt) every frame. At most six at once.
  // ready(ids): makes them while the page is loading (hidden) -> the pictures these effects need
  function pops(THREE, scene) {
    const list = [], shows = []; let geo = null, flat = null;
    const stage = id => { let q = shows.find(o => o.id === id && o.t >= 1); if (!q && shows.length < 6) { flat = flat || new THREE.PlaneGeometry(2, 2); const f = SHOWS[id].floor, sheet = (s, low, k) => { const m = new THREE.Mesh(flat, showMat(THREE, s, low)); m.frustumCulled = false; m.visible = false; m.renderOrder = k; m.raycast = () => {}; scene.add(m); return m; }; q = { id, t: 1, mesh: sheet(SHOWS[id], false, 4), floor: f ? sheet(f, true, 3) : null }; shows.push(q); } return q; };
    const play = (q, dt) => { const s = SHOWS[q.id], u = q.mesh.material.uniforms; q.t += dt / s.life; u.t.value = Math.min(0.999, q.t); u.at.value.set(q.x, q.y + ((s.y || 0) + (s.rise || 0) * q.t * (2 - q.t)) * q.size, q.z); if (q.floor) { const v = q.floor.material.uniforms; v.t.value = u.t.value; v.at.value.set(q.x, q.y + 0.1, q.z); } if (q.t >= 1) { q.mesh.visible = false; if (q.floor) q.floor.visible = false; } };
    const move = (p, dt) => {
      p.t += dt / 1.25; const t = Math.min(1, p.t), out = 1 - Math.pow(1 - Math.min(1, t * 2.6), 3), k = 1 + 0.16 * Math.sin(Math.min(1, t * 4) * Math.PI), gone = Math.max(0, (t - 0.62) / 0.38), s = p.size;
      p.face.scale.setScalar((0.8 + 5.4 * out) * k * s); p.face.position.y = p.y + (1.6 + 2.6 * out + 1.6 * t) * s; p.face.material.rotation = 0.22 * (1 - out); p.face.material.opacity = p.face.visible ? 1 - gone * gone : 0;
      p.ring.scale.setScalar((1 + 11 * out + 2 * t) * Math.min(1, s)); p.ring.material.opacity = 0.95 * (1 - t) * (1 - t); if (p.t >= 1) p.face.visible = p.ring.visible = false;
    };
    const make = map => {
      geo = geo || new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2);
      const p = { t: 1, face: new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false })), ring: new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true })) };
      p.face.raycast = p.ring.raycast = () => {}; p.face.visible = p.ring.visible = false; scene.add(p.face, p.ring); return p;
    };
    return {
      ready(ids) { for (const id of new Set(ids)) if (SHOWS[id]) stage(id); const maps = [...new Set(ids)].flatMap(id => (id === 'comic' ? comic(THREE) : [emblem(THREE, id)])).filter(Boolean); while (maps.length && list.length < 2) list.push(make(maps[0])); return maps; },
      fire(id, x, y, z, size = 1) {
        const map = id === 'comic' ? comic(THREE)[Math.floor(Math.random() * 3)] : emblem(THREE, id); if (!map) return; let p = list.find(q => q.t >= 1);
        if (!p) {
          if (list.length > 5) return; p = make(map); list.push(p);
        }
        p.t = 0; p.y = y; p.size = id === 'comic' ? size * 1.75 : size; p.face.material.map = map; p.face.material.needsUpdate = true; p.face.position.set(x, y, z); p.ring.position.set(x, Math.max(0.09, y + 0.09), z); p.ring.material.color.set(COLORS[id][1]); p.face.visible = !SHOWS[id]; p.ring.visible = true; move(p, 0);
        if (SHOWS[id]) { const q = stage(id); if (q) { q.t = 0; q.x = x; q.y = Math.max(0, y); q.z = z; q.size = size; q.mesh.material.uniforms.size.value.set(SHOWS[id].w * size, SHOWS[id].h * size); q.mesh.material.uniforms.seed.value = Math.random() * 50; q.mesh.visible = true; if (q.floor) { q.floor.material.uniforms.size.value.setScalar(SHOWS[id].floor.r * size); q.floor.material.uniforms.seed.value = q.mesh.material.uniforms.seed.value; q.floor.visible = true; } play(q, 0); } }
      },
      move(dt) { for (const p of list) if (p.t < 1) move(p, dt); for (const q of shows) if (q.t < 1) play(q, dt); },
    };
  }
  window.NRKillFeed = { html, ICON, FX, COLORS, emblem, pops };
})();
