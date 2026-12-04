# Neon Rush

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
| `js/` | Shared code: catalog, physics (`sim.js`), bikes, maps, inventory |
| `server/server.js` | Web server + multiplayer referee (WebSocket at `/ws`) |
| `models/` | Bikes, riders, caps, jackets (`.glb.js`) and their thumbnails |
| `blender/build_models.py` | Builds every model and thumbnail in Blender |
| `tools/` | Map thumbnail renderer |
| `assets/` | Lobby background, map pictures, concept art |

## Rebuild the models

```
"<path to>\blender.exe" --background --factory-startup --python blender/build_models.py
```

Add `-- bike:hornet cap:pirate` (etc.) to build only some items.
