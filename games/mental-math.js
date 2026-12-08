(function (global) {
  "use strict";

  const MindArcade = global.MindArcade;
  if (!MindArcade) return;

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function buildChoices(answer) {
    const set = new Set([answer]);
    const offsets = [-10, -4, -3, -2, -1, 1, 2, 3, 4, 10];
    let guard = 0;
    while (set.size < 4 && guard < 40) {
      guard += 1;
      const delta = offsets[Math.floor(Math.random() * offsets.length)];
      const candidate = answer + delta;
      if (candidate >= 0 && candidate !== answer) {
        set.add(candidate);
      }
    }
    while (set.size < 4) {
      set.add(answer + set.size + 1);
    }
    return shuffle(Array.from(set));
  }

  function generateQuestion(streak) {
    let a, b, answer, prompt;

    if (streak < 4) {
      if (Math.random() < 0.55) {
        a = randInt(6, 45);
        b = randInt(4, 38);
        answer = a + b;
        prompt = `${a} + ${b} = ?`;
      } else {
        a = randInt(15, 65);
        b = randInt(4, a - 1);
        answer = a - b;
        prompt = `${a} − ${b} = ?`;
      }
    } else if (streak < 10) {
      const pick = Math.random();
      if (pick < 0.35) {
        a = randInt(3, 14);
        b = randInt(3, 12);
        answer = a * b;
        prompt = `${a} × ${b} = ?`;
      } else if (pick < 0.65) {
        b = randInt(3, 12);
        answer = randInt(3, 15);
        a = b * answer;
        prompt = `${a} ÷ ${b} = ?`;
      } else {
        a = randInt(25, 110);
        b = randInt(14, 75);
        answer = a + b;
        prompt = `${a} + ${b} = ?`;
      }
    } else {
      const pick = Math.random();
      if (pick < 0.4) {
        // Missing operand multiplication
        a = randInt(4, 15);
        answer = randInt(3, 14);
        const product = a * answer;
        prompt = `${a} × ? = ${product}`;
      } else if (pick < 0.75) {
        // Missing operand addition
        answer = randInt(12, 65);
        b = randInt(14, 58);
        const sum = answer + b;
        prompt = `? + ${b} = ${sum}`;
      } else {
        a = randInt(6, 16);
        b = randInt(4, 15);
        answer = a * b;
        prompt = `${a} × ${b} = ?`;
      }
    }

    return {
      prompt,
      answer,
      choices: buildChoices(answer)
    };
  }

  MindArcade.registerGame({
    id: "quantum-math",
    title: "Quantum Math",
    category: "math",
    icon: "⚡",
    tagline: "Adaptive 60-second mental arithmetic & missing-operand sprint.",
    description: "Solve arithmetic problems as quickly as you can. Build a streak to unlock multiplication, division, and missing-operand equations.",
    controls: "Type + Enter or Click",

    mount(stageEl, api) {
      const { el, formatTime } = api;
      let destroyed = false;
      let intervalId = null;

      let state = {
        phase: "intro",
        timeLeft: 60,
        score: 0,
        streak: 0,
        bestStreak: 0,
        solved: 0,
        attempts: 0,
        question: null,
        feedback: "Type your answer or tap one of the choices below.",
        feedbackTone: ""
      };

      function stopTimer() {
        if (intervalId !== null) {
          global.clearInterval(intervalId);
          intervalId = null;
        }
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
          timeLeft: 60,
          score: 0,
          streak: 0,
          bestStreak: 0,
          solved: 0,
          attempts: 0,
          question: generateQuestion(0),
          feedback: "Type your answer or tap one of the choices below.",
          feedbackTone: ""
        };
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

      function handleAnswer(rawVal) {
        if (state.phase !== "play" || !state.question) return;
        const parsed = Number(String(rawVal).trim());
        if (!Number.isFinite(parsed) || String(rawVal).trim() === "") return;

        state.attempts += 1;
        if (parsed === state.question.answer) {
          state.streak += 1;
          state.bestStreak = Math.max(state.bestStreak, state.streak);
          state.solved += 1;
          const gained = 25 + Math.min(state.streak, 10) * 5;
          state.score += gained;
          state.feedback = `Correct! +${gained} pts`;
          state.feedbackTone = "good";
          api.playTone("success");
        } else {
          state.streak = 0;
          state.feedback = `Oops — ${state.question.prompt.replace("?", String(state.question.answer))}`;
          state.feedbackTone = "bad";
          api.playTone("error");
        }

        state.question = generateQuestion(state.streak);
        render();
      }

      function render(summaryResult) {
        stageEl.innerHTML = "";
        const panel = el("div", { className: "game-panel" });

        if (state.phase === "intro") {
          panel.appendChild(
            el("div", { className: "intro-box" }, [
              el("h3", { text: "Quantum Math — Adaptive Mental Arithmetic" }),
              el("p", {
                text: "You have 60 seconds to solve as many equations as possible. Higher streaks unlock multiplication, division, and missing-number puzzles."
              }),
              el("div", { className: "action-row" }, [
                el("button", { type: "button", className: "btn-primary", text: "Start 60s Sprint", onClick: startGame })
              ])
            ])
          );
          stageEl.appendChild(panel);
          return;
        }

        if (state.phase === "summary") {
          const accuracy = state.attempts > 0 ? Math.round((state.solved / state.attempts) * 100) : 0;
          const res = summaryResult || { bestScore: api.getBestScore(), isNewBest: false };
          panel.appendChild(
            el("div", { className: "summary-box" }, [
              el("h3", { text: res.isNewBest ? "New Personal Best!" : "Sprint Complete" }),
              el("p", {
                text: `You solved ${state.solved} ${state.solved === 1 ? "problem" : "problems"} with ${accuracy}% accuracy and a top streak of ${state.bestStreak}.`
              }),
              el("div", { className: "hud-row", style: "width:100%" }, [
                el("div", { className: "hud-box" }, [el("small", { text: "Score" }), el("strong", { text: String(state.score) })]),
                el("div", { className: "hud-box" }, [el("small", { text: "Solved" }), el("strong", { text: String(state.solved) })]),
                el("div", { className: "hud-box" }, [el("small", { text: "Best Streak" }), el("strong", { text: String(state.bestStreak) })]),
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
            el("div", { className: "hud-box" }, [el("small", { text: "Streak" }), el("strong", { text: `${state.streak}x` })])
          ])
        );

        panel.appendChild(el("div", { className: "math-prompt", text: state.question.prompt }));

        const inputEl = el("input", {
          type: "number",
          inputmode: "numeric",
          className: "math-input",
          placeholder: "?",
          "aria-label": "Enter your numeric answer"
        });

        const form = el("form", {
          className: "math-form",
          onSubmit: (event) => {
            event.preventDefault();
            handleAnswer(inputEl.value);
          }
        }, [
          inputEl,
          el("button", { type: "submit", className: "btn-primary", style: "width:auto;", text: "Submit" })
        ]);
        panel.appendChild(form);

        const choicesGrid = el("div", { className: "math-choices" });
        state.question.choices.forEach((choice) => {
          choicesGrid.appendChild(
            el("button", {
              type: "button",
              className: "choice-btn",
              text: String(choice),
              onClick: () => handleAnswer(choice)
            })
          );
        });
        panel.appendChild(choicesGrid);

        panel.appendChild(
          el("div", {
            className: `status-banner ${state.feedbackTone}`.trim(),
            text: state.feedback
          })
        );

        stageEl.appendChild(panel);
        inputEl.focus();
      }

      render();

      return () => {
        destroyed = true;
        stopTimer();
      };
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
