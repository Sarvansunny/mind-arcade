# Contributing to MindArcade

Thank you for helping grow MindArcade! Our goal is to keep every game **fast, ad-free, offline-friendly, accessible, and dependency-free**.

## Adding a New Mini-Game (5-Minute Guide)

Every game lives in its own file inside `games/` and registers itself with `window.MindArcade.registerGame(...)`.

### 1. Create `games/your-game.js`

Copy this minimal starter template:

```js
(function (global) {
  "use strict";

  const MindArcade = global.MindArcade;
  if (!MindArcade) return;

  MindArcade.registerGame({
    id: "your-game-slug",
    title: "Your Game Title",
    category: "logic", // "memory" | "focus" | "math" | "logic"
    icon: "✨",
    tagline: "One-sentence summary shown on the hub card.",
    description: "Short explanation of the skill trained and rules.",
    controls: "Click / Keys",

    mount(stageEl, api) {
      const { el } = api;
      let score = 0;

      function render() {
        stageEl.innerHTML = "";
        const panel = el("div", { className: "game-panel" }, [
          el("div", { className: "intro-box" }, [
            el("h3", { text: "Your Game Title" }),
            el("p", { text: "Explain the rules clearly here." }),
            el("button", {
              type: "button",
              className: "btn-primary",
              text: "Finish Sample Round (+100)",
              onClick: () => {
                score += 100;
                api.playTone("success");
                api.saveScore(score);
                render();
              }
            })
          ])
        ]);
        stageEl.appendChild(panel);
      }

      render();

      // Return a cleanup function to clear timers & event listeners on exit
      return () => {
        // clearInterval / clearTimeout / document.removeEventListener
      };
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
```

### 2. Load your script in `index.html`

Add a `<script defer src="games/your-game.js"></script>` tag right alongside the other game scripts (before `js/app.js`).

### 3. Available `api` Helpers inside `mount(stageEl, api)`

- `api.el(tag, attrs, children)` — Safe DOM element builder (`text` sets `textContent` to avoid XSS).
- `api.saveScore(score)` — Records the session, updates local high score & daily streak, and returns `{ isNewBest, bestScore, plays, totalPlays, dayStreak }`.
- `api.getBestScore()` — Returns the current game's local best score.
- `api.playTone(type)` — Plays a subtle synthesized Web Audio chime (`"click"`, `"success"`, `"levelup"`, `"error"`, `"gameover"`) when sound is enabled.
- `api.formatTime(seconds)` — Formats seconds as `m:ss`.
- `api.backToHub()` — Navigates back to the game hub.

### 4. Checklist Before Opening a PR

- [ ] Works offline with zero external network calls or build steps.
- [ ] Cleans up all `setTimeout`, `setInterval`, and `document` event listeners in the cleanup function returned by `mount`.
- [ ] Supports keyboard navigation and works cleanly in both dark and light themes.
- [ ] `node tests/verify.mjs` passes.
