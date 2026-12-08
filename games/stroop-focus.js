(function (global) {
  "use strict";

  const MindArcade = global.MindArcade;
  if (!MindArcade) return;

  const COLORS = [
    { id: "red", label: "Red", hex: "#ef4444" },
    { id: "blue", label: "Blue", hex: "#3b82f6" },
    { id: "green", label: "Green", hex: "#10b981" },
    { id: "yellow", label: "Yellow", hex: "#f59e0b" }
  ];

  function createRound(roundNumber) {
    const wordObj = COLORS[Math.floor(Math.random() * COLORS.length)];
    // Strongly favor mismatching ink vs word so the Stroop effect stays engaging
    const otherColors = COLORS.filter((c) => c.id !== wordObj.id);
    const inkObj = Math.random() < 0.85
      ? otherColors[Math.floor(Math.random() * otherColors.length)]
      : wordObj;

    // After round 5, occasionally flip the rule to train cognitive flexibility
    const rule = roundNumber > 5 && Math.random() < 0.38 ? "word" : "ink";
    const answerId = rule === "ink" ? inkObj.id : wordObj.id;

    return {
      wordLabel: wordObj.label.toUpperCase(),
      inkHex: inkObj.hex,
      rule,
      answerId
    };
  }

  MindArcade.registerGame({
    id: "chroma-focus",
    title: "Chroma Focus",
    category: "focus",
    icon: "🎯",
    tagline: "Beat the Stroop effect under time pressure and rule shifts.",
    description: "A color word appears in a conflicting ink color. Follow the active rule—match either the INK COLOR or the WORD MEANING—as fast and accurately as you can in 45 seconds.",
    controls: "Keys 1–4 or Click",

    mount(stageEl, api) {
      const { el, formatTime } = api;
      let destroyed = false;
      let intervalId = null;

      let state = {
        phase: "intro",
        timeLeft: 45,
        score: 0,
        combo: 0,
        rounds: 0,
        correctCount: 0,
        totalReactionMs: 0,
        roundShownAt: 0,
        current: null,
        feedback: "Follow the highlighted rule above the card.",
        feedbackTone: ""
      };

      function stopTimer() {
        if (intervalId !== null) {
          global.clearInterval(intervalId);
          intervalId = null;
        }
      }

      function nextRound() {
        state.rounds += 1;
        state.current = createRound(state.rounds);
        state.roundShownAt = Date.now();
      }

      function finishGame() {
        stopTimer();
        state.phase = "summary";
        const result = api.saveScore(state.score);
        api.playTone("gameover");
        render(result);
      }

      function startGame() {
        stopTimer();
        api.playTone("click");
        state = {
          phase: "play",
          timeLeft: 45,
          score: 0,
          combo: 0,
          rounds: 0,
          correctCount: 0,
          totalReactionMs: 0,
          roundShownAt: Date.now(),
          current: null,
          feedback: "Match the rule shown above!",
          feedbackTone: ""
        };
        nextRound();
        render();

        intervalId = global.setInterval(() => {
          if (destroyed) return;
          state.timeLeft -= 1;
          if (state.timeLeft <= 0) {
            state.timeLeft = 0;
            finishGame();
          } else {
            const timerEl = stageEl.querySelector("[data-role='timer']");
            if (timerEl) timerEl.textContent = formatTime(state.timeLeft);
          }
        }, 1000);
      }

      function submitChoice(colorId) {
        if (state.phase !== "play" || !state.current) return;
        const elapsed = Math.max(80, Date.now() - state.roundShownAt);
        state.totalReactionMs += elapsed;

        if (colorId === state.current.answerId) {
          state.combo += 1;
          state.correctCount += 1;
          const speedBonus = elapsed < 900 ? 10 : 0;
          const gained = 20 + Math.min(state.combo, 8) * 5 + speedBonus;
          state.score += gained;
          state.feedback = `Correct! +${gained} pts (${elapsed} ms)`;
          state.feedbackTone = "good";
          api.playTone("success");
        } else {
          state.combo = 0;
          state.score = Math.max(0, state.score - 10);
          state.feedback = "Mismatch! Combo reset (-10 pts)";
          state.feedbackTone = "bad";
          api.playTone("error");
        }

        nextRound();
        render();
      }

      function onKeyDown(event) {
        if (state.phase !== "play") return;
        const idx = ["1", "2", "3", "4"].indexOf(event.key);
        if (idx !== -1) {
          event.preventDefault();
          submitChoice(COLORS[idx].id);
        }
      }

      global.document.addEventListener("keydown", onKeyDown);

      function render(summaryResult) {
        stageEl.innerHTML = "";
        const panel = el("div", { className: "game-panel" });

        if (state.phase === "intro") {
          panel.appendChild(
            el("div", { className: "intro-box" }, [
              el("h3", { text: "Chroma Focus — Attention & Impulse Control" }),
              el("p", {
                text: "Your brain reads words faster than it names ink colors. Watch the rule pill carefully—sometimes you'll match the INK COLOR, and later it can switch to WORD MEANING."
              }),
              el("div", { className: "action-row" }, [
                el("button", { type: "button", className: "btn-primary", text: "Start 45s Sprint", onClick: startGame })
              ])
            ])
          );
          stageEl.appendChild(panel);
          return;
        }

        if (state.phase === "summary") {
          const totalAnswered = state.rounds > 0 ? state.rounds - 1 : 0;
          const accuracy = totalAnswered > 0 ? Math.round((state.correctCount / totalAnswered) * 100) : 0;
          const avgMs = totalAnswered > 0 ? Math.round(state.totalReactionMs / totalAnswered) : 0;
          const res = summaryResult || { bestScore: api.getBestScore(), isNewBest: false };

          panel.appendChild(
            el("div", { className: "summary-box" }, [
              el("h3", { text: res.isNewBest ? "New Personal Best!" : "Time's Up!" }),
              el("p", {
                text: `You scored ${state.score} points with ${accuracy}% accuracy and an average reaction time of ${avgMs} ms.`
              }),
              el("div", { className: "hud-row", style: "width:100%" }, [
                el("div", { className: "hud-box" }, [el("small", { text: "Score" }), el("strong", { text: String(state.score) })]),
                el("div", { className: "hud-box" }, [el("small", { text: "Accuracy" }), el("strong", { text: `${accuracy}%` })]),
                el("div", { className: "hud-box" }, [el("small", { text: "Avg Reaction" }), el("strong", { text: `${avgMs} ms` })]),
                el("div", { className: "hud-box" }, [el("small", { text: "Best Score" }), el("strong", { text: String(res.bestScore) })])
              ]),
              el("div", { className: "action-row" }, [
                el("button", { type: "button", className: "btn-primary", text: "Play Again", onClick: startGame }),
                el("button", { type: "button", className: "btn-secondary", text: "Back to Hub", onClick: api.backToHub })
              ])
            ])
          );
          stageEl.appendChild(panel);
          return;
        }

        panel.appendChild(
          el("div", { className: "hud-row" }, [
            el("div", { className: "hud-box" }, [
              el("small", { text: "Time" }),
              el("strong", { "data-role": "timer", text: formatTime(state.timeLeft) })
            ]),
            el("div", { className: "hud-box" }, [el("small", { text: "Score" }), el("strong", { text: String(state.score) })]),
            el("div", { className: "hud-box" }, [el("small", { text: "Combo" }), el("strong", { text: `${state.combo}x` })])
          ])
        );

        const ruleLabel = state.current.rule === "ink"
          ? "RULE: Pick the INK COLOR"
          : "RULE: Pick the WORD MEANING";

        panel.appendChild(el("div", { className: "stroop-rule-pill", text: ruleLabel }));

        panel.appendChild(
          el("div", { className: "stroop-card" }, [
            el("div", {
              className: "stroop-word",
              style: `color: ${state.current.inkHex};`,
              text: state.current.wordLabel
            })
          ])
        );

        const grid = el("div", { className: "choice-grid" });
        COLORS.forEach((color, idx) => {
          grid.appendChild(
            el("button", {
              type: "button",
              className: "choice-btn",
              onClick: () => submitChoice(color.id)
            }, [
              el("span", { className: "swatch", style: `background: ${color.hex};` }),
              el("span", { text: color.label }),
              el("span", { className: "key-hint", text: String(idx + 1) })
            ])
          );
        });
        panel.appendChild(grid);

        panel.appendChild(
          el("div", {
            className: `status-banner ${state.feedbackTone}`.trim(),
            text: state.feedback
          })
        );

        stageEl.appendChild(panel);
      }

      render();

      return () => {
        destroyed = true;
        stopTimer();
        global.document.removeEventListener("keydown", onKeyDown);
      };
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
