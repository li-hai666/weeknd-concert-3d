# After Hours til Dawn — Interactive 3D Stadium Concert

<p align="center">
  <b>English</b> | <a href="./README.zh-CN.md">简体中文</a> · <a href="https://weeknd-concert-3d.vercel.app/"><b>Play Live Demo →</b></a>
</p>

<p align="center">
  <img src="./cover-16x9.png" alt="After Hours til Dawn 3D Concert" width="100%" />
</p>

An interactive, browser-based **3D WebGL (Three.js + Vite)** stadium concert experience inspired by *The Weeknd's After Hours til Dawn Tour*. Walk in from the concrete stadium tunnel (with real-time acoustic muffling that opens up into roaring stadium sound), roam the floor, climb onto the runway to meet the performer under the giant golden statue, switch across 9 cinematic cameras, and operate an independent live lighting, laser, and pyro desk.

> **Want to recreate YOUR favorite artist's concert tour?**
> This project was built using the open-source AI Agent Skill **[concert-replicator](https://github.com/li-hai666/concert-replicator)** — install it to build any 3D concert stage from photos or live clips!

---

## Highlights

- **Immersive Tunnel Walk-In**: Realistic low-pass tunnel acoustics that smoothly open up as you step out into the 60,000-seat stadium bowl.
- **Playable Floor & Stage**: Walk/sprint across the standing pit, climb the front B-stage stairs, and run down the main catwalk right up to the articulated 3D performer.
- **Independent Live Show Control Desk**:
  - **Pyro (`G` / `Q`)**: Detached rising-fireball ("jellyfish") 3D volumetric flames — switch between `Hub Only`, `All Stage`, or `Off`.
  - **Lasers (`E`)**: Full-arena elliptical perimeter ground lasers shooting skyward + overhead laser fans — `Rainbow` (multi-color), `White`, or `Off`.
  - **Sky Lights (`L`)**: 4 left + 4 right wide-beam front-stage searchlights — `Strobe`, `Steady`, or `Off`.
  - **Climax Mode (`H`)**: One-key full drop (all-stage pyro + full-arena rainbow lasers + sky strobes + jumping crowd).
- **9 Camera Views (`V` / `1`–`9`)**: Third-person, First-person, Stand, Drone (tunnel fly-through → statue leg pass → stadium orbit), Wide, Pit, Wing, Orbit, and Reverse.
- **Real-Time A/V Sync**: Drop in any local concert `.mp4` — the LED jumbotrons play your video while Web Audio spectral-flux onset detection drives beats, flames, crowd jumping, and dynamic arena lighting colors.
- **Director Mode**: Built-in choreographed showcase (`?director=afterhours`) and automated 1080p FFmpeg recorder (`scripts/record-afterhours.mjs`).

---

## Quick Start

```bash
git clone https://github.com/li-hai666/weeknd-concert-3d.git
cd weeknd-concert-3d
npm install
npm run dev
```

Open `http://localhost:5173` in your browser and click **Enter**.

### Using Your Own Concert Video (Optional)

No copyrighted audio or video is included in this repository.
- Click **"Choose video"** on the entry gate (or drop any `.mp4` at `public/show.mp4`) to play live footage on the stadium LED screens with real-time beat & color sync.
- Without a video, the built-in Web Audio synthesizer automatically drives the show.

---

## Controls

| Key | Action |
| :--- | :--- |
| `W A S D` / Arrows | Move |
| `Shift` | Sprint |
| `Space` | Jump |
| `F` | Cheer (raise arm / wristband) |
| `C` / `Ctrl` | Crouch |
| `V` / `1`–`9` | Switch camera views (`4` = Drone) |
| `H` | Toggle **Climax Mode** (all FX on) |
| `M` | Cycle show mode (`Auto` / `Climax` / `Manual`) |
| `G` | Cycle **Pyro** (`Hub Only` / `All Stage` / `Off`) |
| `Q` (hold) | Manual fire pyro |
| `E` | Cycle **Lasers** (`Rainbow` / `White` / `Off`) |
| `L` | Cycle **Sky Lights** (`Strobe` / `Steady` / `Off`) |
| `R` | Cycle color theme |
| `T` | Strobe flash |
| `U` | Toggle clean HUD-free mode |

---

## Build Your Own 3D Concert

Check out **[li-hai666/concert-replicator](https://github.com/li-hai666/concert-replicator)** — a reusable AI Agent Skill for Claude Code, Antigravity, Cursor, and Codex that guides the end-to-end creation of custom 3D stadium concerts in Three.js + Vite.

---

## Disclaimer

This is an unofficial, non-commercial **fan tribute** project created solely for WebGL / Three.js technical exploration and learning. It is not affiliated with, endorsed by, or sponsored by The Weeknd, XO Records, or Hajime Sorayama. No copyrighted music, concert recordings, or third-party reference photographs are distributed in this repository.
