# Turbo Trails

A 3D light-bike arena game for the browser, built with Three.js, with online multiplayer.
Ride, leave a glowing trail behind you, and make the other riders crash into it.

## Run it locally

Needs [Node.js](https://nodejs.org) 18 or newer. No packages to install.

```
npm start
```

Then open http://localhost:8080. Other devices on the same Wi-Fi can join with the address the server prints.
On Windows you can also double-click `Start Server.bat`.

## Deploy

Any host that runs a Node web server works (Render, Railway, Fly.io, a VPS):

- Start command: `npm start`
- The server reads the `PORT` environment variable.
- Run a single instance: rooms live in the server's memory.

Static-only hosts (GitHub Pages, Netlify) can't run the multiplayer server.

## Project layout

| Path | What it is |
|---|---|
| `index.html` | Lobby: profile, inventory, rooms, map picker |
| `game.html` | The race |
| `config.js` | Game name and settings |
| `js/` | Shared code: catalog, physics (`sim.js`), bikes (`bike.js`), the rider's posture (`rider.js`), maps (`maps.js` has what they share; each map has its own file, `map-harbor.js` and `map-sakura.js`, drawn with `map-kit.js`), ramps and portals (`course.js`), the lobby's arena (`lobby-scene.js`), the six loading screens (`loader.js`, `snap.js` takes the pictures), inventory, shop (`shop.js`), the modes (`dragon.js`, `heist.js`, `survival.js` = the rules, `*-view.js` = the looks), daily challenges (`daily.js` = the rules, `challenges.js` = the screens) |
| `server/server.js` | Web server + multiplayer referee (WebSocket at `/ws`) |
| `models/` | Bikes, riders, outfits (`.glb.js`) and all thumbnails. Companions are code: `js/buddies.js`, their thumbnails come from `node tools/make-buddies.js` |
| `tools/` | The workshop that builds the rider, his outfits, and the painted bikes (`make-models.js`, `workshop/`), guide pages (`make-pages.js`), map thumbnails |
| `blender/build_models.py` | Builds the older bikes in Blender |
| `assets/` | Lobby background, map pictures, the loading screens' pictures (`load/`), the pictures and drawings in the guides (`guide/`), concept art |

## Rebuild the models

The rider, his outfits, and the painted bikes (Thunder, Phoenix, Tidal, Jade, Hazard, Mirage, Reaper, Apex, Mantis, Ion, Warbird, Spectra, Gyro, Zero-G, 8-Bit, Geode, Bushido, Seraph) are drawn in code
in `tools/workshop`: shapes and paint. This builds them and their pictures in a hidden Edge or Chrome, in a few seconds, without Blender:

```
node tools/make-models.js                          everything
node tools/make-models.js thunder rider:kai outfit:shogun  only these
node tools/make-models.js load                     the loading screens' pictures (assets/load/)
```

The other bikes were made in Blender:

```
"<path to>\blender.exe" --background --factory-startup --python blender/build_models.py -- bike:storm
```

## Accounts and Google sign-in

Players can still play as guests. **SIGN IN** (top right of the lobby) lets them create an account with
email + password or **Continue with Google**; their name, colour, bike, rider, outfit and map are then
saved to the account and come back on any device.

- Server code: `server/auth.js` (API at `/api/*`), `server/db.js` (storage), `server/schema.sql` (tables).
- Tables: `users`, `profiles` (saved picks + level/xp/coins/wins), `sessions`, `inventory` (items each player owns),
  `match_history` (newest 10 matches per player), `daily_progress` (today's challenges per player). The server
  creates/updates them on start; nothing to run by hand.
- Items: a catalog item (js/catalog.js) has a `rarity`, and without a `price` it belongs to everyone, guests too. Give it a `price` (Volts) and
  it is sold in the shop and can be won on the Free Spin wheel; a row in `inventory` makes it the player's.
- Daily challenges: three a day from the lists in `js/daily.js`, the same for everyone, new at midnight UTC. The server
  counts online races itself and pays the Volts; the race page reports practice (which pays at most 50 Volts a day).
- Match history: online matches are saved by the server when a match ends (guests are skipped);
  practice matches are sent by the race page. Rewards: online 10 XP (+25 for a win), practice 5 XP (+10); level = 1 + XP / 100.
- Without `DATABASE_URL` (e.g. at home) accounts live in memory and vanish when the server stops.

### Railway variables (game service)

| Variable | Value |
|---|---|
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (reference to the Postgres service) |
| `GOOGLE_CLIENT_ID` | the Client ID from Google Cloud (ends in `.apps.googleusercontent.com`) |

### Google Cloud setup (once)

1. https://console.cloud.google.com → create a project (e.g. "Turbo Trails").
2. **Google Auth Platform → Branding** (OAuth consent screen): app name, support email, audience **External**.
3. **Clients → Create client → Web application**.
4. **Authorized JavaScript origins**: `https://neon-game-production.up.railway.app`, `http://localhost:8080`, `http://localhost`.
   No redirect URI is needed (the button uses a popup).
5. Copy the **Client ID** into Railway's `GOOGLE_CLIENT_ID`. The client secret is not used.
6. While the app is in *Testing*, only the test users you add can sign in; press **Publish app** to open it to everyone.

Local test with Google: `$env:GOOGLE_CLIENT_ID="…"; npm start`
