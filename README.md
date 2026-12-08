# MindArcade

> **Ad-free, offline-friendly open-source brain & focus mini-games for memory, attention, mental math, and pattern logic.**

MindArcade is a lightweight, zero-dependency web playground built to help people sharpen cognitive focus without ads, accounts, paywalls, or trackers. Open `index.html` directly in any modern browser—or deploy it to GitHub Pages in seconds.

## Included Games

| Game | Category | Cognitive Skill | Controls |
| :--- | :--- | :--- | :--- |
| **Echo Grid** | Memory | Visual working memory & spatial recall | Click / Tap tiles |
| **Chroma Focus** | Focus | Attention control & Stroop rule-switching | Keys `1`–`4` or Click |
| **Quantum Math** | Math | Adaptive mental arithmetic & missing-operand speed | Type + `Enter` or Click |
| **Logic Matrix** | Logic | Non-verbal 3×3 visual pattern deduction | Keys `1`–`4` or Click |

## Why MindArcade?

- **100% Client-Side & Offline-Ready**: Zero build steps, zero external CDNs, zero fonts or audio fetched over the network. Works offline and even directly via `file://`.
- **Privacy First**: High scores, session counts, and daily focus streaks stay strictly in your browser's `localStorage`.
- **Accessible & Calm UI**: Dark and light theme toggle, keyboard navigation (`Esc` returns to hub, `1`–`4` quick answers), synthesized Web Audio chimes with mute toggle, and `prefers-reduced-motion` support.
- **Built for Contributors**: Every game is a single self-contained file registered with `MindArcade.registerGame(...)`.

## Quick Start

### Option 1: Open directly
Clone the repository and open `index.html` in your browser.

### Option 2: Run a local static server
```bash
git clone https://github.com/<your-username>/mind-arcade.git
cd mind-arcade
python -m http.server 8080
```
Then visit `http://localhost:8080`.

### Run Automated Verification Tests
Requires Node.js 18+ (no `npm install` needed):
```bash
node tests/verify.mjs
```

## Deploy to GitHub Pages

1. Push this repository to GitHub.
2. Open **Settings → Pages**.
3. Set **Source** to **Deploy from a branch**, select `main` and `/ (root)`, and click **Save**.
4. Your public MindArcade site will be live within a minute.

## Project Structure

```text
mind-arcade/
├── index.html              # App shell and game script loader
├── css/
│   └── styles.css          # Theme variables, responsive layout, game UI styles
├── js/
│   ├── registry.js         # Game registry, localStorage stats, Web Audio helper
│   └── app.js              # Hub view, category filters, stage router
├── games/
│   ├── memory-grid.js      # Echo Grid
│   ├── stroop-focus.js     # Chroma Focus
│   ├── mental-math.js      # Quantum Math
│   └── pattern-logic.js    # Logic Matrix
├── tests/
│   └── verify.mjs          # Zero-dependency Node verification suite
├── CONTRIBUTING.md         # Guide & template to add a new mini-game
└── LICENSE                 # MIT License
```

## Contributing

Contributions are warmly welcomed—especially new brain/focus mini-games, accessibility improvements, and translations. See [CONTRIBUTING.md](CONTRIBUTING.md) for the 5-minute game starter template.

## License

[MIT](LICENSE)
