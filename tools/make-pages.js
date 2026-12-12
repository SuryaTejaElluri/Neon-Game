// Builds the guide pages (guides.html, power-ups.html, arena.html, game-modes.html, trails-and-crashes.html,
// garage.html, updates.html) from the content below, with the same header, footer and style as the other
// info pages (assets/pages/page.css). Run: node tools/make-pages.js   (then commit the .html files)
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

const NAV = [['/', 'Play'], ['how-to-play.html', 'How to Play'], ['tips.html', 'Tips'], ['guides.html', 'Guides'], ['about.html', 'About'], ['contact.html', 'Contact']];
const FOOT = [['/', 'Play'], ['how-to-play.html', 'How to Play'], ['tips.html', 'Tips'], ['guides.html', 'Guides'], ['updates.html', 'Updates'], ['about.html', 'About'], ['contact.html', 'Contact'], ['privacy.html', 'Privacy Policy']];
const GUIDE_FILES = ['power-ups.html', 'arena.html', 'game-modes.html', 'trails-and-crashes.html', 'garage.html', 'updates.html'];

function page({ file, title, desc, h1, lead, body, navOn = 'guides.html' }) {
  const nav = NAV.map(([h, t]) => `    <a href="${h}"${h === navOn ? ' class="on"' : ''}>${t}</a>`).join('\n');
  const foot = FOOT.map(([h, t]) => `<a href="${h}">${t}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6292993031372344"
     crossorigin="anonymous"></script>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} – Turbo Trails</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="https://turbotrails.online/${file}">
<link rel="icon" type="image/png" sizes="32x32" href="assets/logo/icon-32.png">
<link rel="icon" type="image/png" sizes="192x192" href="assets/logo/icon-192.png">
<link rel="stylesheet" href="assets/pages/page.css">
</head>
<body>
<header>
  <a href="/"><img src="assets/logo/logo.png" alt="Turbo Trails"></a>
  <nav>
${nav}
  </nav>
</header>
<main>
<h1>${h1}</h1>
<p class="lead">${lead}</p>
${body.trim()}
</main>
<footer>
  <span>&copy; 2026 <span class="gname">Turbo Trails</span></span>
  ${foot}
</footer>
<script src="config.js"></script>
<script>
// keep the game name in one place (config.js)
(function(){var n=window.GAME_CONFIG&&GAME_CONFIG.name;if(!n)return;
document.querySelectorAll('.gname').forEach(function(e){e.textContent=n;});
document.title=document.title.replace('Turbo Trails',n);})();
</script>
</body>
</html>
`;
}

const more = (skip) => `<h2>More guides</h2>
<ul>
${GUIDE_FILES.filter(f => f !== skip).map(f => `<li><a href="${f}">${PAGES.find(p => p.file === f).h1}</a></li>`).join('\n')}
<li><a href="tips.html">Tips &amp; Strategy Guide</a></li>
</ul>
<p><a class="play" href="/">Play Turbo Trails now</a></p>`;

const PAGES = [
// ------------------------------------------------------------------ power-ups
{ file: 'power-ups.html', title: 'Power-Ups Guide: Speed, Jump, Invincible, Trail Cutter, Decoy, Magnet and Ghost Trail',
  desc: 'Everything about the seven Turbo Trails power-ups: where they appear, how long they last, and the best moments to use Speed, Jump, Invincible, Trail Cutter, Decoy, Magnet and Ghost Trail.',
  h1: 'Power-Ups Guide', lead: 'Seven power-ups can turn a race around: <b style="color:#ffd60a">Speed</b>, <b style="color:#39ff88">Jump</b>, <b style="color:#b77bff">Invincible</b>, <b style="color:#ff4d6d">Trail Cutter</b>, <b style="color:#36e3ff">Decoy</b>, <b style="color:#ff9b1c">Magnet</b> and <b style="color:#9b7bff">Ghost Trail</b>. This guide explains where they appear, exactly what each one does, and how good riders use them.',
  body: `
<h2>Where power-ups appear</h2>
<div class="card">
<p>Every arena has three power-up spots, all on the long line that runs through the middle of the arena. One sits right in the gap between the two big middle ramps, and the other two sit further out, one on each side. You can see a spot from far away: it is a glowing ring on the floor with a coloured beam of light and a floating icon.</p>
<p>Ride through the ring to collect what it holds. The spot then goes dark and comes back <b>8 seconds</b> later, holding the next power in the cycle. So if you take a Speed, the same spot will offer a different power next time. Watching the spots tells you what your rivals could be holding.</p>
<p>The middle spot is the most contested place in the arena. Riders reach it from both ends, and the ramps on either side make it a busy crossing. The two outer spots are quieter and safer, especially early in a round.</p>
</div>

<h2>The rules</h2>
<ul>
<li><b>One at a time.</b> You can hold a single power. Riding through another spot while you already hold one does nothing, so the spot stays for someone else.</li>
<li><b>Use it with <kbd>E</kbd>.</b> The power panel at the bottom of the screen shows what you are holding. Press <kbd>E</kbd> to fire it.</li>
<li><b>Crash and it is gone.</b> A power you have not used is lost when you crash. Holding one forever is a waste.</li>
<li><b>Not during the spawn shield.</b> For the first 1.5 seconds after you respawn you are protected, but you cannot fire a power until the shield ends.</li>
<li><b>Everyone sees it.</b> When another rider uses a power, it shows on your screen at once: a Speed rider pulls away, a Jump rider takes off, an Invincible rider glows inside a purple bubble, a Magnet rider sends orange rings rolling in.</li>
</ul>

<h2><span style="color:#ffd60a">Speed</span></h2>
<div class="card">
<p><b>What it does:</b> for 4 seconds your bike surges up to 230 km/h, much faster than normal riding (158 km/h cruising, 187 km/h with the accelerator held). A rush of speed lines fills the screen while it lasts.</p>
<p><b>The catch:</b> the faster you go, the wider you turn. At full Speed you need far more room to change direction, so a boosted rider who runs out of open space is in real danger.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>The cut-off.</b> Ride alongside a rival, fire Speed, get a clear bike-length ahead, then turn across their path. Your trail appears right in front of them.</li>
<li><b>The escape.</b> When two trails are closing in on both sides, Speed gets you out of the gap before it shuts.</li>
<li><b>The race to a spot.</b> Two riders heading for the same power-up? The one with Speed gets there first.</li>
</ul>
</div>

<h2><span style="color:#39ff88">Jump</span></h2>
<div class="card">
<p><b>What it does:</b> your bike hops into the air for about a second. While you are high enough, trails and other bikes pass beneath you: you simply fly over them. Your own trail follows you up, and the part laid high in the air floats over other riders too, so it cannot hit them.</p>
<p><b>A useful trick:</b> you can fire Jump while you are already flying off a ramp. The new hop carries on from the height you are at, so it keeps you up longer.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>The emergency exit.</b> Boxed in with a wall straight ahead? Jump over it. This is the power that saves the most lives, so many good riders keep it for exactly this moment.</li>
<li><b>Crossing a busy area.</b> Hop over a tangle of trails to reach open space on the other side.</li>
</ul>
<p><b>Timing:</b> fire it just before you reach the wall, not too early. The hop is short, so if you jump a long way out, you can come down right on top of the trail you wanted to clear.</p>
</div>

<h2><span style="color:#b77bff">Invincible</span></h2>
<div class="card">
<p><b>What it does:</b> for 4 seconds you are wrapped in a glowing purple bubble and trails cannot stop you. You can ride straight through any wall, and riding into another bike will not crash you either.</p>
<p><b>What it does not do:</b> the arena barrier still bounces you back, and your own trail still counts as a wall for everyone else. When the 4 seconds end, you are as fragile as anyone, so plan where you will be when the bubble fades.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>Break out.</b> Trapped in a pocket of trails? Ride straight out through the side.</li>
<li><b>Hunt.</b> Chase a rival without fearing their trail, get in front of them, and cut them off before the bubble ends.</li>
<li><b>Take the middle.</b> The centre spot is dangerous. Invincible lets you cross it while others are cautious.</li>
</ul>
</div>

<h2><span style="color:#ff4d6d">Trail Cutter</span></h2>
<div class="card">
<p><b>What it does:</b> fires a red pulse straight ahead that erases every trail in a strip in front of you, about 34 metres long and 9 metres wide. It works on any trail, rivals' and your own. The erased pieces are gone for good, so the gap stays open for everyone.</p>
<p><b>Three pulses:</b> one Trail Cutter holds 3 pulses. Press <kbd>E</kbd> for each one. The power panel shows how many you have left (×3, ×2), and a pulse you have not fired is lost if you crash.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>Escape a trap.</b> Boxed in with a wall straight ahead? Fire the Cutter just before you reach it and ride through the hole.</li>
<li><b>Open a short cut.</b> Cut through a long wall instead of riding all the way around it.</li>
</ul>
<p><b>Timing:</b> the strip starts at your bike and reaches 34 metres ahead, so you can fire it a little early, but not from far away. Remember your rivals can use the same hole.</p>
</div>

<h2><span style="color:#36e3ff">Decoy</span></h2>
<div class="card">
<p><b>What it does:</b> a copy of your bike peels off to the more open side and rides on its own for 8 seconds, repeating the steering you did in the last few seconds. It looks exactly like you and shows on the minimap.</p>
<p><b>Its trail is real.</b> Any other rider who hits the decoy's trail crashes, and the kill counts for you. You can ride straight through your own decoy's trail, and the decoy rides through yours. It turns away from the barrier and ramps, and vanishes early only if it hits someone else's trail.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>Shake a chaser.</b> Fire it when someone is right behind you, then turn hard the other way. They have to guess which one is really you.</li>
<li><b>Bluff.</b> A rider who thinks you are coming at them may turn away and give you room.</li>
<li><b>Build a wall.</b> The decoy's trail kills, so send it across a rival's path and close the gap from the other side.</li>
</ul>
</div>

<h2><span style="color:#ff9b1c">Magnet</span></h2>
<div class="card">
<p><b>What it does:</b> for 3 seconds, every rider within about 65 metres is pulled hard toward the trail right behind you. The pull is strongest close up, and a rider who does not fight it is dragged into your trail in about a second and a half. Their screen flashes MAGNET PULL, and they have to steer against it.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>Drag a rival into your trail.</b> Fire it when someone is riding close beside you or just behind you.</li>
<li><b>Break a cut-off.</b> A rival trying to get in front of you gets pulled back toward your tail instead.</li>
</ul>
<p><b>If it is used on you:</b> steer away firmly for the full 3 seconds and do not ride straight. The pull ends as soon as you are out of range, or when you jump or turn invincible.</p>
</div>

<h2><span style="color:#9b7bff">Ghost Trail</span></h2>
<div class="card">
<p><b>What it does:</b> for 4 seconds, the trail you lay is invisible on everyone else's screen. It is still a real wall: anyone who rides into it crashes, and the kill is yours. On your own screen it looks normal, so you know where it is. It isn't on the minimap either.</p>
<p><b>Best uses:</b></p>
<ul>
<li><b>Lay a trap.</b> Cut across the path a rival is about to take. They see open space.</li>
<li><b>Box someone in.</b> Ride around a rival who thinks the way out is clear.</li>
</ul>
<p><b>If it is used on you:</b> watch where the rider goes while the badge above them shows the ghost. A trail is always right behind a bike, even when you can't see it.</p>
</div>

<h2>Quick comparison</h2>
<div class="card">
<table>
<tr><td><b style="color:#ffd60a">Speed</b></td><td>4 seconds · up to 230 km/h · wider turns · best for attacking and racing to spots</td></tr>
<tr><td><b style="color:#39ff88">Jump</b></td><td>About 1 second in the air · fly over trails and bikes · best as an emergency escape</td></tr>
<tr><td><b style="color:#b77bff">Invincible</b></td><td>4 seconds · ride through trails and bikes · barrier still bounces you · best for breaking out and hunting</td></tr>
<tr><td><b style="color:#ff4d6d">Trail Cutter</b></td><td>3 pulses · each erases trails in a strip 34 m ahead · best for escaping traps</td></tr>
<tr><td><b style="color:#36e3ff">Decoy</b></td><td>8 seconds · a copy of you rides off · its trail kills rivals (the kill is yours) · you pass through it safely</td></tr>
<tr><td><b style="color:#ff9b1c">Magnet</b></td><td>3 seconds · pulls riders within 65 m hard toward your trail · best for close fights</td></tr>
<tr><td><b style="color:#9b7bff">Ghost Trail</b></td><td>4 seconds · your trail is invisible to everyone else but still kills · best for traps</td></tr>
</table>
</div>
` },

// ------------------------------------------------------------------ arena
{ file: 'arena.html', title: 'Arena Guide: Frozen Harbor, Ramps, Warp Gates and Pillars',
  desc: 'A tour of the Turbo Trails arena: how big it is, the giant middle ramps, the corner ramps, the warp gates, the bouncing barrier and the best routes for every stage of a round.',
  h1: 'Arena Guide', lead: 'Knowing the arena is half the battle. This guide walks through the Frozen Harbor arena: its size, its ramps, its barrier and how riders use each part of it.',
  body: `
<h2>Frozen Harbor</h2>
<div class="card">
<p>Every match takes place at <b>Frozen Harbor</b>: a square arena of smooth ice on a snowy night, under green and violet northern lights, with a lighthouse, snow-covered houses and pine trees around the edge. Snow drifts down while you ride (you can turn the weather off with the Low graphics setting).</p>
<p>The look is only scenery. What matters for the race is the flat ice floor, the barrier around the edge, the five ramps and the three power-up spots.</p>
</div>

<h2>How big is it?</h2>
<div class="card">
<p>The arena grows with the number of riders, so a small match never feels empty and a full one never feels cramped:</p>
<table>
<tr><td>2 to 3 riders</td><td>424 metres across</td></tr>
<tr><td>4 riders</td><td>492 metres across</td></tr>
<tr><td>5 to 6 riders</td><td>560 metres across</td></tr>
<tr><td>Practice</td><td>680 metres across, extra room to learn in</td></tr>
</table>
<p>At normal cruising speed you cross the smallest arena in about ten seconds. The minimap in the bottom-right corner shows the whole arena, every rider and every power-up spot, so glance at it often.</p>
</div>

<h2>The big middle ramps</h2>
<div class="card">
<p>The centre of the arena is the landmark everyone remembers: two huge wedge ramps facing each other across a 30-metre gap. Their high lips stand 9 metres tall.</p>
<p>Ride straight up either ramp and the lip kicks you up to at least 137 km/h, then launches you across the gap and over the other ramp. The flight is short and sharp: about a second and a half, peaking around 13 metres above the ice, with a quick backflip on the way. While you are that high, trails and bikes below cannot touch you, which makes the middle ramps the biggest escape route in the arena. Land clean and you get a short burst of speed.</p>
<ul>
<li><b>Go up the slope, not the side.</b> The tall sides and the high front faces of the ramps are solid. Ride into them and you bounce off.</li>
<li><b>Look before you leap.</b> Where you land is decided the moment you leave the lip. A jump into a crowded area can drop you straight into trouble.</li>
<li><b>The gap is a power-up spot.</b> One of the three power-ups sits right between the two lips, so the middle is always busy.</li>
</ul>
</div>

<h2>The corner ramps</h2>
<div class="card">
<p>Each corner has a smaller pair of ramps, facing along the diagonal toward the middle. Their lips are 3 metres high and the hop lasts about a second. They are perfect for slipping over a single trail when a rider is chasing you into a corner, which is exactly where the barrier makes you most vulnerable.</p>
</div>

<h2>Warp gates</h2>
<div class="card">
<p>Two stone portals face each other across the arena, one against the middle of the west fence and one against the east fence, each with a swirling purple vortex inside. Each portal stands on a solid stone platform, and a ramp runs up to it from the arena. The platform is closed on every side, so you bounce off it like the barrier, and the only way into a ring is the jump off its ramp. Fly through and you come out of the ring on the opposite fence, still in the air, heading back into the arena, and land about 50 metres in.</p>
<p>The ramp lines you up with the ring as you take off, so any jump from it goes through. Your trail breaks at the gate: the trail you left before the ring stays where it was, and a new one starts at the far ring. Nobody can crash on the jump in between. Gates are a great escape when you are boxed in against the fence, and a sneaky way to appear behind a rival.</p>
</div>

<h2>The bridge</h2>
<div class="card">
<p>A raised bridge crosses the middle of the arena from west to east, 6 metres up, with a slope at each end. Ride up a slope and you're on the deck. Riders on the bridge and riders on the ground below never touch each other or each other's trails, so it's a way to cross the middle over everyone's walls. Steer off the side and you drop to the ground.</p>
<p>The bridge doesn't last. Ten seconds after the first rider gets on, it collapses. Its edges turn orange, then flash red for the last three seconds. Anyone still on it falls to the ground unhurt, and every trail laid on the deck goes with it. Twenty seconds later it rises again.</p>
</div>

<h2>The barrier</h2>
<div class="card">
<p>A glowing barrier runs around the whole arena. It is not deadly: ride into it and you bounce back toward the centre, losing some speed. Right after a hard bounce your own trail is harmless for a moment, so you will not crash into the wall of light you just laid along it.</p>
<p>The danger of the barrier is that it limits where you can turn. A rider who chases you along the edge can trap you between their trail and the barrier. Keep some distance from the edge unless you are using it on purpose.</p>
</div>

<h2>Reading the arena in a round</h2>
<div class="grid">
<div class="card"><b>The start</b><br>Riders spawn spread around the arena, facing in. Most head for the middle. Taking a quieter outer lane first, and grabbing an outer power-up, is usually the safer opening.</div>
<div class="card"><b>The middle game</b><br>Trails fade after a few seconds, so the arena keeps opening up again. Use the minimap to find the emptiest region and move there before it fills.</div>
<div class="card"><b>The final duel</b><br>With two riders left, control the centre: the ramps and the middle power-up give you two ways out, while your rival has to commit to one side.</div>
</div>
` },

// ------------------------------------------------------------------ modes
{ file: 'game-modes.html', title: 'Game Modes: Quick Play, Rooms and Practice',
  desc: 'How Turbo Trails matches work: Quick Play rounds, private rooms with Kills or Timer goals, the Crown, joining a match in progress, and offline Practice against AI riders.',
  h1: 'Game Modes', lead: 'Turbo Trails has three ways to play: Quick Play for an instant match, private rooms for playing with friends, and Practice for learning on your own. Here is how each one works.',
  body: `
<h2>Quick Play</h2>
<div class="card">
<p>Press <b>Quick Play</b> in the lobby and you are placed in an open public room. When the race starts, any empty seats are filled with computer-controlled riders, so there are always six bikes in the arena.</p>
<p><b>How a match is won:</b> Quick Play is played in <b>rounds</b>. Everyone starts together after a 3-2-1 countdown. When you crash, you are out for the rest of that round and watch the others. The last rider still riding wins the round. The first rider to win <b>5 rounds</b> wins the match.</p>
<p>Because one crash ends your round, Quick Play rewards careful riding: staying alive matters more than chasing kills.</p>
</div>

<h2>Private rooms</h2>
<div class="card">
<p>Press <b>Create Room</b> to make your own room. You get a four-letter code. Share it with friends, and they type it into the lobby to join. A room holds up to <b>6 riders</b>. Private rooms are people only: no computer riders are added.</p>
<p>The player who created the room is the <b>host</b>. The host picks the match type, presses Start when everyone is ready, and can end the race early for everyone if needed.</p>
<p>Private rooms use <b>respawns</b>: when you crash you come back into the arena about 2.5 seconds later, protected by a 1.5-second spawn shield. Every crash into another rider's trail gives that rider a kill. There are two match types:</p>
<div class="grid">
<div class="card"><b>Kills</b><br>The first rider to reach the kill target wins. The host chooses 5, 10, 15 or 20 kills.</div>
<div class="card"><b>Timer</b><br>Ride for a set time: 3, 5 or 10 minutes. The rider with the most kills when the clock reaches zero wins.</div>
</div>
<p><b>Joining late:</b> a friend who arrives after the race has started can still join a Kills or Timer match with the room code, as long as there is a free seat. They see the arena exactly as it is and ride in a moment later.</p>
</div>

<h2>The Crown</h2>
<div class="card">
<p>In Kills and Timer matches, the rider in the lead wears a glowing gold <b>crown</b>. You can spot them by the crown and its faint beam of light above their bike, by the crown next to their name on the scoreboard, and by the gold ring around their dot on the minimap.</p>
<p>Knocking out the crown holder is worth <b>3 kills</b> instead of 1, and the crown moves to you. Otherwise the crown goes to whoever has the most kills; on a tie, it stays where it is. A banner tells everyone when the crown changes hands.</p>
<p>The crown turns the leader into a target. If you have it, ride carefully: everyone is hunting you. If you are behind, catching the leader is the fastest way back into the match.</p>
</div>

<h2>Practice</h2>
<div class="card">
<p><b>Practice</b> is a private match against five computer riders, right in your browser. It is the best place to learn the controls, try the ramps and test each power-up without pressure.</p>
<ul>
<li>It plays in rounds, like Quick Play: last rider standing wins the round, first to 5 rounds wins.</li>
<li>The arena is extra large (680 metres across), so there is room to experiment.</li>
<li>If you crash early, the rest of the round plays out faster so you are not left waiting.</li>
<li>Opening the settings pauses a practice match. (Online races keep going, since other people are riding.)</li>
</ul>
</div>

<h2>Starting a race</h2>
<div class="card">
<p>When a race starts, a loading screen appears while the game loads every rider's bike and prepares the graphics. The countdown only begins once every player's game is ready, so nobody starts the race still loading. If someone is slow, the ready players see who they are waiting for.</p>
<p>If your connection drops in the middle of a race, the game reconnects by itself and puts you back in the same room. You ride again after the normal respawn wait.</p>
</div>

<h2>Which mode should I play?</h2>
<table>
<tr><td><b>New to the game</b></td><td>Start with Practice, then try Quick Play.</td></tr>
<tr><td><b>Playing with friends</b></td><td>Create a room. Kills for a quick match, Timer for a longer session.</td></tr>
<tr><td><b>Want a challenge</b></td><td>Quick Play: one life per round makes every decision count.</td></tr>
</table>
` },

// ------------------------------------------------------------------ trails & crashes
{ file: 'trails-and-crashes.html', title: 'Rules: Light Trails, Crashes and Kills',
  desc: 'The exact rules of Turbo Trails: how long light trails last, what makes you crash, how kills and crown kills are counted, close calls, the kill cam, spawn shields, jumps over trails and fair play online.',
  h1: 'Light Trails, Crashes and Kills', lead: 'The whole game is built on one idea: every bike leaves a wall of light, and walls end runs. This page explains the exact rules, so you always know why a crash happened.',
  body: `
<h2>Your light trail</h2>
<div class="card">
<p>Every bike lays a glowing ribbon of light behind it as it rides. The ribbon is solid: it is a wall for everyone, including you.</p>
<p><b>Trails fade.</b> A piece of trail lasts about <b>5 seconds</b> and then disappears from its far end. So every bike drags a wall roughly as long as the distance it covers in five seconds, and the arena keeps opening up as old trail fades away. Faster riders leave longer walls.</p>
<p>Trails come in many looks (flames, frost, galaxy, circuit lines and more), but the look is only decoration. Every trail is the same wall in the game, so no style gives an advantage.</p>
</div>

<h2>What makes you crash</h2>
<ul>
<li><b>Riding into any trail.</b> The front of your bike touching any wall of light ends your run. That includes other riders' trails and your own.</li>
<li><b>Riding into another bike.</b> Two bikes that touch both crash.</li>
</ul>
<p>And what does <i>not</i> crash you:</p>
<ul>
<li><b>The barrier.</b> The arena edge bounces you back. For a short moment after a hard bounce, your own trail is harmless, so you will not hit the trail you laid right along the barrier.</li>
<li><b>Ramp sides.</b> The tall sides and fronts of ramps are solid, but they bounce you off instead of ending your run.</li>
<li><b>Trails below you in the air.</b> While you are high up in a jump, trails and bikes underneath cannot touch you. In the same way, trail laid high up in a jump floats over other riders: they ride underneath it.</li>
</ul>

<h2>Kills</h2>
<div class="card">
<p>If you crash into another rider's trail, that rider gets the kill. The kill feed in the top-right corner shows it as <i>Killer ✕ Victim</i>. Crashing into your own trail, or into another bike, counts as a crash with no kill for anyone.</p>
<p>In Kills and Timer matches, kills are the score. In Quick Play and Practice, rounds are the score, but kills are still counted and shown on the scoreboard.</p>
<p><b>Crown kills:</b> in Kills and Timer matches, knocking out the rider who wears the crown counts as 3 kills, and the kill feed marks it with a crown and +3. See <a href="game-modes.html">Game Modes</a> for how the crown works.</p>
<p><b>Bounty:</b> knock out 3 riders in a row without crashing and there's a bounty on you. A red +1 appears next to your name, and whoever takes you out gets 1 extra kill. At 6 in a row it goes up to +2. Any crash resets your streak.</p>
</div>

<h2>Trail fights</h2>
<div class="card">
<p>When you ride straight through a trail on the ground, with Invincible or during your spawn shield, you burn a hole about 5 metres wide in it. The newer trail wins. Anyone can ride through that hole afterwards, so you can open an escape route for yourself or break a wall someone built around you.</p>
</div>

<h2>Steering in the air</h2>
<div class="card">
<p>You can steer during a jump from a ramp or the Jump power. A glowing ring on the ground shows where you'll land if you keep steering the way you are, so you can land right across a rival's path. Warp gate jumps are the exception: your bike stays lined up with the ring until you're through it.</p>
</div>

<h2>Close calls</h2>
<div class="card">
<p>Skim past a rival's light trail without touching it, closer than about a metre and a half, and you get a <b>CLOSE CALL</b>: a short burst of speed, up to about 209 km/h for just over a second. That is faster than full throttle, but slower than the Speed power.</p>
<p>Close calls in quick succession build a combo (x2, x3 ...). Riding alongside the same wall pays only once: pull away and come back in for the next one. Your own trail does not count, and neither do close calls while you are jumping, invincible or protected by the spawn shield, because then there is no risk. If you hit the trail a moment later, it was not a close call.</p>
</div>

<h2>Kill cam</h2>
<div class="card">
<p>When you crash, a short replay shows you what happened: who got you and how. It plays the last moments before the crash in widescreen, follows your bike, then cuts to a camera placed beside the crash, slowing down for the moment of impact. In Kills and Timer matches it always finishes before you respawn, so you never lose riding time.</p>
<p>Press <b>Space</b> to skip a replay. You can turn the kill cam off under <b>Settings</b>, in the lobby or during a race.</p>
</div>

<h2>Protection</h2>
<div class="grid">
<div class="card"><b>Spawn shield</b><br>After every respawn you have 1.5 seconds of protection: trails and bikes cannot hurt you. You cannot fire a power during the shield.</div>
<div class="card"><b>Jump</b><br>While you are high in the air, from a ramp or the Jump power, you fly over trails and bikes.</div>
<div class="card"><b>Invincible</b><br>For 4 seconds you ride straight through trails and other bikes. The barrier still bounces you.</div>
</div>
<p>A <b>Trail Cutter</b> pulse erases trail pieces for good: no one can crash on an erased piece, and the gap is open for every rider. A <b>Decoy</b>'s trail is as deadly as a real one for everyone except the rider who sent it, and a crash on it counts as that rider's kill.</p>

<h2>Respawning</h2>
<p>In private rooms (Kills and Timer), a crash takes you out for about 2.5 seconds, then you come back at a safe spot away from other riders and trails, with your spawn shield on. In Quick Play and Practice there is no respawn within a round: a crash means you watch until the next round starts. In Practice you do not have to wait: press <b>Enter</b> (or SKIP ROUND) to race through to the end of the round, or <b>R</b> (or RESTART) to start the match again.</p>

<h2>Fair play online</h2>
<div class="card">
<p>Online, every player's game shows the other riders where they are right now, not where they were a moment ago. Each game predicts where the other bikes are by the time their data arrives, so what you see matches what is really happening as closely as possible.</p>
<p>The game server is the final judge. It checks every rider's path against every trail, judged by the moment things actually happened, not by which message arrived first. Two riders who cut through each other's newest trail at almost the same instant are both judged correctly, and protection from Jump, Invincible and the spawn shield lasts exactly as long as it should.</p>
</div>
` },

// ------------------------------------------------------------------ garage
{ file: 'garage.html', title: 'Garage Guide: Bikes, Outfits, Trails, Kill Effects and Rewards',
  desc: 'All about customising your Turbo Trails rider: 25 bikes, caps, jackets, 18 light-trail styles and 6 kill feed effects, plus how XP, levels, Volts and the daily Free Spin work.',
  h1: 'Garage Guide', lead: 'Your bike, your outfit and your light trail are yours to choose. This guide covers everything in the Inventory, and how you earn new items, XP and Volts.',
  body: `
<h2>Looks, not power</h2>
<div class="card">
<p>Everything in the garage is cosmetic. Every bike has the same speed and handling, and every trail style is the same wall in the game. A brand-new player and a level-50 veteran ride with exactly the same abilities, so matches are decided by skill alone. Pick what you like the look of.</p>
<p>Open the <b>Inventory</b> in the lobby to change your gear. Your bike and rider are shown on the stage in the lobby, and other players see your choices in the room and in the race.</p>
</div>

<h2>Bikes</h2>
<div class="card">
<p>There are <b>25 bikes</b>, from classic sport bikes to the completely silly. A few examples:</p>
<ul>
<li><b>Storm</b>, the white and teal starter bike with blade fairings, and <b>Crimson</b>, a red racer with flame decals.</li>
<li><b>Nightfall</b>, a black stealth bike with violet lines, and <b>Phantom</b>, a smooth teardrop shell with covered wheels.</li>
<li><b>Titan</b>, a heavy muscle bike with chrome pipes, and <b>Dragster</b>, with a giant rear slick and exposed engine.</li>
<li>Animal bikes: <b>Raptor</b> the dinosaur, <b>Bamboo</b> the panda, <b>Finbite</b> the shark, <b>Kitsune</b> the fox and <b>Leaper</b> the frog.</li>
<li>Fun builds: <b>Inferno</b> the fire engine, <b>Champion</b> the wrestler, <b>Arcane</b> the wizard and <b>Saucer</b> the alien.</li>
</ul>
</div>

<h2>Your rider's outfit</h2>
<div class="card">
<p>Your rider is <b>Kai</b>, the lead racer with white hair and a teal visor band. Make Kai your own with a cap and a jacket:</p>
<ul>
<li><b>10 caps</b>, including a Snapback, a Beanie, a horned Viking helm, a gem-set Crown, a glowing Mohawk, a Top Hat, a Cowboy hat, a Propeller beanie, Cat Ears and a Pirate tricorn.</li>
<li><b>10 jackets</b>, including a leather Bomber, a Varsity jacket, a Racer jacket with glow stripes, a Hoodie, a big orange Puffer, a Tuxedo, a Hawaiian shirt, a spiked Punk vest, a Windbreaker and Samurai armour.</li>
</ul>
<p>You also pick your <b>colour</b>. It tints your bike, your name on the scoreboard and, for most styles, your light trail.</p>
</div>

<h2>Light trails</h2>
<div class="card">
<p>There are <b>18 trail styles</b> in four rarities:</p>
<table>
<tr><td><b>Common</b></td><td>Classic Neon, Pulse</td></tr>
<tr><td><b>Rare</b></td><td>Circuit, Frost, Rainbow, Speed Lines, Hex Shield, Prism</td></tr>
<tr><td><b>Epic</b></td><td>Blaze, Lightning, Glitch, Plasma, Magma, Helix</td></tr>
<tr><td><b>Legendary</b></td><td>Galaxy, Sakura, Aurora, Void Rift</td></tr>
</table>
<p>Some styles shed particles as you ride: Blaze throws embers, Sakura drops cherry petals, Plasma throws sparks. The common and rare styles are yours when you create an account. Epic and legendary styles are won from the daily Free Spin.</p>
</div>

<h2>Kill feed effects</h2>
<div class="card">
<p>Every knockout shows up in the kill feed on the left of the screen, under the scoreboard. A <b>kill feed effect</b> changes how <i>your</i> knockouts look there, on every player's screen. Pick one in the <b>KILL FX</b> tab of the Inventory.</p>
<table>
<tr><td><b>Standard</b></td><td>A clean glass card with a bar in your colour.</td></tr>
<tr><td><b style="color:#ff6a1a">Inferno</b> (epic)</td><td>The card is on fire, with licking flames and rising embers.</td></tr>
<tr><td><b style="color:#3ad1ff">Voltage</b> (epic)</td><td>Crackling electric arcs and a charged blue glow.</td></tr>
<tr><td><b style="color:#ff2bd6">Glitch</b> (epic)</td><td>Scanlines, colour split and broken signal slices.</td></tr>
<tr><td><b style="color:#e5a413">Gold Rush</b> (legendary)</td><td>Polished gold with a light sweep and sparkles.</td></tr>
<tr><td><b style="color:#b77bff">Nebula</b> (legendary)</td><td>Drifting nebula clouds, twinkling stars and a passing comet.</td></tr>
</table>
<p>The effects are cosmetic only. All six are available to every player.</p>
</div>

<h2>XP and levels</h2>
<div class="card">
<p>Signed-in players earn XP for every match they finish, and every <b>100 XP</b> is a new level, shown in the star next to your name.</p>
<table>
<tr><td>Online match</td><td>10 XP, plus 25 more if you win</td></tr>
<tr><td>Practice match</td><td>5 XP, plus 10 more if you win</td></tr>
</table>
<p>Your last ten matches are saved in your match history, so you can see how you have been doing.</p>
</div>

<h2>Volts and the Free Spin</h2>
<div class="card">
<p><b>Volts</b> are the game's coins. You earn 5 Volts for each online match (20 for a win) and 1 for each practice match (5 for a win).</p>
<p>Once every 24 hours, signed-in players get a <b>Free Spin</b> of the prize wheel. The wheel has eight segments: 25, 50, 100 or 250 Volts, an epic trail, a legendary trail, any bike, or an outfit item (a cap or jacket). If you win an item you already own, you get Volts instead, so a spin is never wasted.</p>
</div>

<h2>Accounts</h2>
<p>You can play as a guest with no sign-up at all. Signing in with email or Google saves your profile (colour, bike, outfit, trail), your inventory, XP, Volts and match history, so they follow you to any computer. See the <a href="privacy.html">Privacy Policy</a> for what is stored.</p>
` },

// ------------------------------------------------------------------ updates
{ file: 'updates.html', title: 'Update Log', navOn: '',
  desc: 'What is new in Turbo Trails: a log of updates to online play, the arena, power-ups, the garage and the website.',
  h1: 'Update Log', lead: 'Turbo Trails is updated regularly. Here is what has changed recently, newest first.',
  body: `
<h2>December 13, 2026</h2>
<div class="card">
<p><b>The bridge, bounties, trail fights and Ghost Trail</b></p>
<ul>
<li>Just two warp gates now, on the west and east fences, facing each other. They're rebuilt as stone portals with a swirling vortex.</li>
<li>The ramps are rebuilt as wooden plank decks on steel frames, and the bridge as a concrete road on steel girders. No more neon.</li>
<li>A raised bridge across the middle: ride over everyone's trails, but it collapses 10 seconds after the first rider gets on.</li>
<li>Bounty: 3 kills in a row puts a price on your head, worth +1 extra kill to whoever stops you (+2 at 6 in a row).</li>
<li>Trail fights: ride through a trail with Invincible or your spawn shield and you burn a hole in it.</li>
<li>New power-up, Ghost Trail: your trail is invisible to everyone else for 4 seconds.</li>
<li>A landing marker shows where you'll touch down when you steer in the air.</li>
</ul>
<p><b>A deadlier Decoy, name tags and power badges</b></p>
<ul>
<li>The Decoy now rides for 8 seconds, and its trail is real: rivals who hit it crash, and the kill is yours. You ride through your own decoy's trail safely.</li>
<li>Every rider has their name above their bike.</li>
<li>When a rider uses a power, a badge above them shows which one and how long it has left.</li>
<li>Fixed riders getting stuck in the gap between the two halves of a ramp: hitting a ramp's inner wall now slides you out of the open side instead of bouncing you back and forth.</li>
<li>A smaller scoreboard.</li>
</ul>
<p><b>New in the arena: warp gates</b></p>
<ul>
<li>Warp gates hang against the fence: jump off the ramp in front of one, fly through, and come out of the ring on the opposite fence.</li>
<li>Each gate stands on a closed platform at the top of its ramp, so you can't get stuck behind the ramp.</li>
<li>The boost strips and ice pillars are gone, leaving the arena floor clear.</li>
</ul>
<p><b>New scoreboard and kill feed</b></p>
<ul>
<li>The scoreboard shows each rider's place, colour, kills and rounds won in clear columns.</li>
<li>The kill feed moved to the left, under the scoreboard, with bigger cards.</li>
</ul>
<p><b>Kill feed effects</b></p>
<ul>
<li>Choose how your knockouts look in everyone's kill feed: Inferno, Voltage, Glitch, Gold Rush or Nebula. Find them in the new KILL FX tab of the Inventory.</li>
</ul>
<p><b>Power-up changes</b></p>
<ul>
<li>Trail Cutter now reaches 34 metres and holds 3 pulses.</li>
<li>Magnet pulls harder and from further away (65 metres).</li>
</ul>
<p><b>Snow spray</b></p>
<ul>
<li>On High and Medium graphics, the back tyre kicks up powder as you ride on snow, spraying out when you carve a turn.</li>
</ul>
<p><b>Practice</b></p>
<ul>
<li>Out of a round? Press Enter to skip to the end of it, or R to restart the match, instead of watching the computer riders.</li>
</ul>
</div>

<h2>December 12, 2026</h2>
<div class="card">
<p><b>The Crown</b></p>
<ul>
<li>In Kills and Timer matches, the rider in the lead now wears a glowing crown, shown above their bike, on the scoreboard and on the minimap.</li>
<li>Knocking out the crown holder is worth 3 kills, and the crown moves to whoever did it.</li>
</ul>
<p><b>Kill cam</b></p>
<ul>
<li>When you crash, a short widescreen replay shows who got you and how, with a slow-motion view of the impact.</li>
<li>Press Space to skip it, or turn it off in Settings.</li>
</ul>
<p><b>Close calls</b></p>
<ul>
<li>Skim past a rival's trail without touching it for a CLOSE CALL and a short burst of speed. Chain them for a combo.</li>
</ul>
<p><b>Three new power-ups</b></p>
<ul>
<li><b>Trail Cutter</b> fires a pulse that erases a short strip of trail in front of you, to escape a trap.</li>
<li><b>Decoy</b> sends a fake copy of your bike riding off, repeating your last few seconds of steering, to confuse chasers.</li>
<li><b>Magnet</b> pulls nearby riders toward your trail for 3 seconds.</li>
</ul>
<p><b>Emotes</b></p>
<ul>
<li>Press 1 to 4 to show GG, NICE!, OOPS or CATCH ME! above your bike. Everyone in the race sees it.</li>
</ul>
<p><b>Faster ramp jumps</b></p>
<ul>
<li>The big middle ramps now launch you in a short, punchy arc instead of a long floating one, with a quicker flip, chevrons streaming up the ramp, sparks at take-off, a hard landing with a burst of snow, and a speed boost when you land.</li>
</ul>
<p><b>First-person view</b></p>
<ul>
<li>Press V during a race to switch between the chase camera and a first-person view from the rider's seat. Your choice is remembered, and you can also set it under Settings.</li>
</ul>
</div>

<h2>December 10, 2026</h2>
<div class="card">
<p><b>Loading screen and faster loading</b></p>
<ul>
<li>A new loading screen: a spinning bike wheel in your colour rolls along a track and lays a light trail as the game loads, with game tips underneath.</li>
<li>The game now loads every rider's bike and prepares all the graphics before a race, so the first seconds of a race no longer stutter.</li>
<li>The countdown starts only once every player is ready. Players who are ready see who they are waiting for.</li>
<li>Pages and 3D models now download much smaller and are reused by your browser between visits, so the lobby and races open faster.</li>
</ul>
<p><b>Online play</b></p>
<ul>
<li>Other riders are now shown where they really are at this moment, not slightly in the past. Positions on two players' screens now agree to within about half a metre.</li>
<li>The newest piece of a rival's trail now counts on your screen too, and protection after Jump, Invincible and respawns ends exactly when it should.</li>
<li>A rival's Speed boost shows up on your screen instantly.</li>
<li>If your connection drops, the game reconnects by itself and puts you back in the same race.</li>
</ul>
<p><b>Gameplay</b></p>
<ul>
<li>The jump off the big middle ramps is lower: it now peaks around 13 metres instead of 20, while still clearing the far ramp.</li>
<li>The keyboard controls panel now disappears as soon as a match starts.</li>
</ul>
</div>

<h2>December 8–9, 2026</h2>
<div class="card">
<ul>
<li>New free-for-all room modes: <b>Kills</b> (first to a kill target) and <b>Timer</b> (most kills when time runs out).</li>
<li>Friends can join a Kills or Timer match that is already running, using the room code.</li>
<li>New arena: <b>Frozen Harbor</b>, with an ice floor, northern lights, a lighthouse and snowfall.</li>
<li>The arena edge is now a barrier you bounce off instead of a deadly wall.</li>
<li>New ramps: a giant pair in the middle of the arena and a small pair in each corner.</li>
<li>New Tips &amp; Strategy Guide and Contact pages, and a new helmet icon for the browser tab.</li>
</ul>
</div>

<h2>December 6, 2026</h2>
<div class="card">
<ul>
<li>In-game settings: graphics quality (Low, Medium, High), frame-rate limit, FPS counter, sound on/off and volume.</li>
<li>Kill feed and kill counts, including in Practice.</li>
<li>A purple bubble effect for the Invincible power, and a speed-line rush effect for Speed.</li>
<li>A bigger Practice arena.</li>
<li>A new candy cartoon look for the lobby, settings, inventory and Free Spin.</li>
<li>Smoother online riders and fairer trail hits.</li>
</ul>
</div>

<h2>December 4–5, 2026</h2>
<div class="card">
<ul>
<li>The game got its name, <b>Turbo Trails</b>, and its logo.</li>
<li>Accounts: sign in with email or Google to save your profile, inventory, levels and match history.</li>
<li>The daily <b>Free Spin</b> and <b>Volts</b> coins.</li>
<li>18 light-trail styles, from Classic Neon to Void Rift.</li>
<li>Power-ups: Speed, Jump and Invincible.</li>
<li>A recorded engine sound whose pitch follows your speed.</li>
<li>A 1.5-second spawn shield after every respawn.</li>
<li>How to Play, About and Privacy pages.</li>
</ul>
</div>

<p>Have an idea or found a bug? Tell us on the <a href="contact.html">Contact page</a>.</p>
` },
];

// ------------------------------------------------------------------ guides hub
const HUB = { file: 'guides.html', title: 'Game Guides',
  desc: 'All Turbo Trails guides in one place: power-ups, the arena, game modes, trail and crash rules, bikes and rewards, tips and the update log.',
  h1: 'Game Guides', lead: 'Everything you need to know about Turbo Trails, from your first race to winning tight duels. Pick a guide below.',
  body: `
<div class="grid">
<div class="card"><b><a href="how-to-play.html">How to Play</a></b><br>The controls and the basics of your first race. Start here if you are new.</div>
<div class="card"><b><a href="tips.html">Tips &amp; Strategy</a></b><br>How good riders think: cutting off rivals, avoiding traps and choosing the right moment to strike.</div>
<div class="card"><b><a href="power-ups.html">Power-Ups</a></b><br>Where the seven power-ups appear, exactly what they do and when to use each one.</div>
<div class="card"><b><a href="arena.html">The Arena</a></b><br>A tour of Frozen Harbor: arena sizes, the giant middle ramps, the corner ramps and the barrier.</div>
<div class="card"><b><a href="game-modes.html">Game Modes</a></b><br>Quick Play rounds, private rooms with Kills or Timer goals, the Crown, joining late, and Practice.</div>
<div class="card"><b><a href="trails-and-crashes.html">Trails, Crashes &amp; Kills</a></b><br>The exact rules: how long trails last, what crashes you, how kills count and how protection works.</div>
<div class="card"><b><a href="garage.html">Garage &amp; Rewards</a></b><br>Bikes, outfits and light-trail styles, plus XP, levels, Volts and the daily Free Spin.</div>
<div class="card"><b><a href="updates.html">Update Log</a></b><br>What is new in the game, newest first.</div>
</div>

<h2>What is Turbo Trails?</h2>
<div class="card">
<p>Turbo Trails is a free 3D light-bike battle game that runs in your web browser, with nothing to download or install. Up to six riders race around an icy arena, and every bike leaves a glowing wall of light behind it. Ride into any wall and you crash. The goal is to stay alive longer than everyone else, and to steer your rivals into your trail.</p>
<p>Matches are short and fast. You can play a quick public match against other players and computer riders, create a private room for friends with a four-letter code, or practise offline against five AI riders. Power-ups, giant ramps and a bouncing barrier keep every round different.</p>
</div>
<p><a class="play" href="/">Play Turbo Trails now</a></p>
` };

for (const p of PAGES) p.body += '\n' + more(p.file);
for (const p of [HUB, ...PAGES]) fs.writeFileSync(path.join(ROOT, p.file), page(p));
console.log('wrote', [HUB, ...PAGES].map(p => p.file).join(', '));
