(function (global) {
  "use strict";

  const MindArcade = global.MindArcade;
  if (!MindArcade) return;

  function levelConfig(level) {
    if (level <= 2) return { gridSize: 3, targets: 2 + level, revealMs: 1150 };
    if (level <= 5) return { gridSize: 4, targets: 3 + level, revealMs: 1250 };
    if (level <= 9) return { gridSize: 5, targets: 4 + level, revealMs: 1400 };
    return { gridSize: 6, targets: Math.min(18, 5 + level), revealMs: 1550 };
  }

  function pickTargets(totalCells, count) {
    const indices = Array.from({ length: totalCells }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = indices[i];
      indices[i] = indices[j];
      indices[j] = tmp;
    }
    return new Set(indices.slice(0, count));
  }

  MindArcade.registerGame({
    id: "echo-grid",
    title: "Echo Grid",
    category: "memory",
    icon: "🧩",
    tagline: "Memorize shifting tile patterns across expanding grids.",
    description: "Watch the highlighted tiles briefly light up, then recreate the exact pattern from memory. Grids grow larger as your level rises.",
    controls: "Click / Tap tiles",

    mount(stageEl, api) {
      const { el } = api;
      let destroyed = false;
      const timers = new Set();

      let state = {
        phase: "intro",
        level: 1,
        score: 0,
        lives: 3,
        targets: new Set(),
        found: new Set(),
        wrongCell: null,
        locked: true,
        statusText: "Get ready to memorize.",
        statusTone: ""
      };

      function schedule(fn, ms) {
        const id = global.setTimeout(() => {
          timers.delete(id);
          if (!destroyed) fn();
        }, ms);
        timers.add(id);
        return id;
      }

      function clearTimers() {
        timers.forEach((id) => global.clearTimeout(id));
        timers.clear();
      }

      function startLevel(level) {
        clearTimers();
        const cfg = levelConfig(level);
        const totalCells = cfg.gridSize * cfg.gridSize;
        state.phase = "memorize";
        state.level = level;
        state.targets = pickTargets(totalCells, cfg.targets);
        state.found = new Set();
        state.wrongCell = null;
        state.locked = true;
        state.statusText = `Memorize ${cfg.targets} tiles...`;
        state.statusTone = "";
        render();

        schedule(() => {
          state.phase = "recall";
          state.locked = false;
          state.statusText = `Select all ${state.targets.size} tiles (${state.targets.size - state.found.size} left).`;
          render();
        }, cfg.revealMs);
      }

      function startNewGame() {
        api.playTone("click");
        state.score = 0;
        state.lives = 3;
        startLevel(1);
      }

      function finishGame() {
        clearTimers();
        state.phase = "summary";
        state.locked = true;
        const result = api.saveScore(state.score);
        api.playTone("gameover");
        render(result);
      }

      function handleTileClick(index) {
        if (state.phase !== "recall" || state.locked) return;
        if (state.found.has(index)) return;

        if (state.targets.has(index)) {
          state.found.add(index);
          state.wrongCell = null;
          api.playTone("click");

          if (state.found.size === state.targets.size) {
            state.locked = true;
            const gained = state.level * 50 + state.lives * 10;
            state.score += gained;
            state.statusText = `Level ${state.level} cleared! +${gained} pts`;
            state.statusTone = "good";
            api.playTone("levelup");
            render();
            schedule(() => startLevel(state.level + 1), 850);
          } else {
            const remaining = state.targets.size - state.found.size;
            state.statusText = `Nice! ${remaining} tile${remaining === 1 ? "" : "s"} left.`;
            state.statusTone = "";
            render();
          }
        } else {
          state.lives -= 1;
          state.wrongCell = index;
          api.playTone("error");

          if (state.lives <= 0) {
            state.locked = true;
            state.statusText = "Out of lives! Revealing pattern...";
            state.statusTone = "bad";
            state.phase = "reveal-end";
            render();
            schedule(finishGame, 1100);
          } else {
            state.statusText = `Missed tile! ${state.lives} ${state.lives === 1 ? "life" : "lives"} remaining.`;
            state.statusTone = "bad";
            render();
          }
        }
      }

      function render(summaryResult) {
        stageEl.innerHTML = "";
        const panel = el("div", { className: "game-panel" });

        if (state.phase === "intro") {
          panel.appendChild(
            el("div", { className: "intro-box" }, [
              el("h3", { text: "Echo Grid — Visual Working Memory" }),
              el("p", {
                text: "Tiles will flash briefly on the grid. Wait for the flash to end, then click every tile that lit up. You have 3 lives."
              }),
              el("div", { className: "action-row" }, [
                el("button", {
                  type: "button",
                  className: "btn-primary",
                  text: "Start Training",
                  onClick: startNewGame
                })
              ])
            ])
          );
          stageEl.appendChild(panel);
          return;
        }

        if (state.phase === "summary") {
          const res = summaryResult || { bestScore: api.getBestScore(), isNewBest: false };
          panel.appendChild(
            el("div", { className: "summary-box" }, [
              el("h3", { text: res.isNewBest ? "New Personal Best!" : "Session Complete" }),
              el("p", {
                text: `You reached Level ${state.level} with a final score of ${state.score} points.`
              }),
              el("div", { className: "hud-row", style: "width:100%" }, [
                el("div", { className: "hud-box" }, [el("small", { text: "Score" }), el("strong", { text: String(state.score) })]),
                el("div", { className: "hud-box" }, [el("small", { text: "Level Reached" }), el("strong", { text: String(state.level) })]),
                el("div", { className: "hud-box" }, [el("small", { text: "Best Score" }), el("strong", { text: String(res.bestScore) })])
              ]),
              el("div", { className: "action-row" }, [
                el("button", { type: "button", className: "btn-primary", text: "Play Again", onClick: startNewGame }),
                el("button", { type: "button", className: "btn-secondary", text: "Back to Hub", onClick: api.backToHub })
              ])
            ])
          );
          stageEl.appendChild(panel);
          return;
        }

        const cfg = levelConfig(state.level);
        const totalCells = cfg.gridSize * cfg.gridSize;

        panel.appendChild(
          el("div", { className: "hud-row" }, [
            el("div", { className: "hud-box" }, [el("small", { text: "Level" }), el("strong", { text: String(state.level) })]),
            el("div", { className: "hud-box" }, [el("small", { text: "Score" }), el("strong", { text: String(state.score) })]),
            el("div", { className: "hud-box" }, [el("small", { text: "Lives" }), el("strong", { text: "♥".repeat(state.lives) || "0" })])
          ])
        );

        panel.appendChild(
          el("div", {
            className: `status-banner ${state.statusTone}`.trim(),
            text: state.statusText
          })
        );

        const grid = el("div", {
          className: "echo-grid",
          style: `grid-template-columns: repeat(${cfg.gridSize}, 1fr);`
        });

        for (let i = 0; i < totalCells; i += 1) {
          const isTarget = state.targets.has(i);
          const isFound = state.found.has(i);
          const isWrong = state.wrongCell === i;
          let cls = "echo-tile";

          if ((state.phase === "memorize" || state.phase === "reveal-end") && isTarget) {
            cls += " lit";
          } else if (isFound) {
            cls += " correct";
          } else if (isWrong) {
            cls += " wrong";
          }

          grid.appendChild(
            el("button", {
              type: "button",
              className: cls,
              disabled: state.locked || isFound,
              "aria-label": `Grid tile ${i + 1}`,
              onClick: () => handleTileClick(i)
            })
          );
        }

        panel.appendChild(grid);
        stageEl.appendChild(panel);
      }

      render();

      return () => {
        destroyed = true;
        clearTimers();
      };
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
