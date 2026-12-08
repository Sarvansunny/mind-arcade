(function (global) {
  "use strict";

  const MindArcade = global.MindArcade;
  if (!MindArcade) return;

  const SHAPES = ["circle", "square", "triangle", "diamond"];
  const COLORS = [
    { id: "indigo", hex: "#6366f1", label: "indigo" },
    { id: "emerald", hex: "#10b981", label: "green" },
    { id: "amber", hex: "#f59e0b", label: "amber" }
  ];
  const FILLS = ["solid", "outline", "ring"];
  const COUNTS = [1, 2, 3];

  function randChoice(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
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

  function cellKey(cell) {
    return `${cell.shape}|${cell.color.id}|${cell.fill}|${cell.count}`;
  }

  // Rule mode returns a 3x3 array of { shape, color, fill, count } plus an explanation
  function generateMatrixPuzzle(round) {
    const shapes3 = shuffle(SHAPES).slice(0, 3);
    const colors3 = shuffle(COLORS);
    const fills3 = shuffle(FILLS);
    const counts3 = shuffle(COUNTS);

    const useColorShift = round >= 3;
    const useFillShift = round >= 5;
    const diagonalMode = round >= 7 && Math.random() < 0.5;

    const matrix = [];
    for (let r = 0; r < 3; r += 1) {
      const row = [];
      for (let c = 0; c < 3; c += 1) {
        const shape = diagonalMode ? shapes3[(r + c) % 3] : shapes3[c];
        const count = counts3[(r + c) % 3];
        const color = useColorShift ? colors3[r] : colors3[0];
        const fill = useFillShift ? fills3[(r + 2 * c) % 3] : fills3[0];
        row.push({ shape, color, fill, count });
      }
      matrix.push(row);
    }

    const answer = matrix[2][2];
    const answerKey = cellKey(answer);

    const explanationParts = [
      diagonalMode
        ? "Each row and column contains all 3 shapes."
        : "Each column keeps the same shape.",
      "Item counts (1, 2, 3) cycle across every row and column."
    ];
    if (useColorShift) explanationParts.push("Each row shares one color.");
    if (useFillShift) explanationParts.push("Fill style cycles across each row.");

    // Build 3 guaranteed unique distractors
    const options = [answer];
    const seen = new Set([answerKey]);
    let guard = 0;
    while (options.length < 4 && guard < 80) {
      guard += 1;
      const candidate = {
        shape: Math.random() < 0.6 ? randChoice(shapes3) : answer.shape,
        color: useColorShift && Math.random() < 0.45 ? randChoice(colors3) : answer.color,
        fill: useFillShift && Math.random() < 0.45 ? randChoice(fills3) : answer.fill,
        count: Math.random() < 0.6 ? randChoice(COUNTS) : answer.count
      };
      const k = cellKey(candidate);
      if (!seen.has(k)) {
        seen.add(k);
        options.push(candidate);
      }
    }

    return {
      matrix,
      answer,
      answerKey,
      options: shuffle(options),
      explanation: explanationParts.join(" ")
    };
  }

  function renderShapeSvg(cell) {
    const positionsByCount = {
      1: [[50, 50]],
      2: [[33, 50], [67, 50]],
      3: [[50, 30], [31, 67], [69, 67]]
    };
    const size = cell.count === 1 ? 26 : cell.count === 2 ? 15 : 13;
    const coords = positionsByCount[cell.count] || positionsByCount[1];
    const stroke = cell.color.hex;
    const fill = cell.fill === "solid" ? cell.color.hex : "none";

    const nodes = coords.map(([cx, cy]) => {
      let mainShape = "";
      if (cell.shape === "circle") {
        mainShape = `<circle cx="${cx}" cy="${cy}" r="${size}" fill="${fill}" stroke="${stroke}" stroke-width="4" />`;
      } else if (cell.shape === "square") {
        const x = cx - size;
        const y = cy - size;
        const w = size * 2;
        mainShape = `<rect x="${x}" y="${y}" width="${w}" height="${w}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="4" />`;
      } else if (cell.shape === "triangle") {
        const p1 = `${cx},${cy - size}`;
        const p2 = `${cx - size},${cy + size}`;
        const p3 = `${cx + size},${cy + size}`;
        mainShape = `<polygon points="${p1} ${p2} ${p3}" fill="${fill}" stroke="${stroke}" stroke-width="4" stroke-linejoin="round" />`;
      } else {
        const p1 = `${cx},${cy - size}`;
        const p2 = `${cx + size},${cy}`;
        const p3 = `${cx},${cy + size}`;
        const p4 = `${cx - size},${cy}`;
        mainShape = `<polygon points="${p1} ${p2} ${p3} ${p4}" fill="${fill}" stroke="${stroke}" stroke-width="4" stroke-linejoin="round" />`;
      }

      if (cell.fill === "ring") {
        const innerR = Math.max(3, Math.round(size * 0.34));
        const cyOffset = cell.shape === "triangle" ? Math.round(size * 0.28) : 0;
        return `${mainShape}<circle cx="${cx}" cy="${cy + cyOffset}" r="${innerR}" fill="${stroke}" />`;
      }
      return mainShape;
    });

    return `<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">${nodes.join("")}</svg>`;
  }

  MindArcade.registerGame({
    id: "logic-matrix",
    title: "Logic Matrix",
    category: "logic",
    icon: "🧠",
    tagline: "Deduce the missing piece in 3×3 visual pattern matrices.",
    description: "Analyze rows and columns of shapes, counts, colors, and fill styles across 10 progressive puzzles. Each round reveals the underlying rule after you answer.",
    controls: "Keys 1–4 or Click",

    mount(stageEl, api) {
      const { el } = api;
      const TOTAL_ROUNDS = 10;
      let destroyed = false;
      let nextTimer = null;

      let state = {
        phase: "intro",
        round: 1,
        score: 0,
        correctCount: 0,
        puzzle: null,
        selectedKey: null,
        roundStartAt: 0,
        feedback: "Choose the tile that completes the bottom-right corner.",
        feedbackTone: ""
      };

      function clearTimer() {
        if (nextTimer !== null) {
          global.clearTimeout(nextTimer);
          nextTimer = null;
        }
      }

      function loadRound(roundNum) {
        clearTimer();
        state.round = roundNum;
        state.puzzle = generateMatrixPuzzle(roundNum);
        state.selectedKey = null;
        state.roundStartAt = Date.now();
        state.feedback = "Inspect row and column patterns, then pick 1–4.";
        state.feedbackTone = "";
        render();
      }

      function startGame() {
        api.playTone("click");
        state.phase = "play";
        state.score = 0;
        state.correctCount = 0;
        loadRound(1);
      }

      function finishGame() {
        clearTimer();
        state.phase = "summary";
        const result = api.saveScore(state.score);
        api.playTone("gameover");
        render(result);
      }

      function selectOption(option) {
        if (state.phase !== "play" || state.selectedKey !== null) return;
        const pickedKey = cellKey(option);
        state.selectedKey = pickedKey;

        const elapsedSec = (Date.now() - state.roundStartAt) / 1000;
        const isCorrect = pickedKey === state.puzzle.answerKey;

        if (isCorrect) {
          state.correctCount += 1;
          const speedBonus = elapsedSec < 6 ? 30 : elapsedSec < 12 ? 15 : 0;
          const gained = 100 + speedBonus;
          state.score += gained;
          state.feedback = `Correct (+${gained} pts)! ${state.puzzle.explanation}`;
          state.feedbackTone = "good";
          api.playTone("success");
        } else {
          state.feedback = `Not quite. ${state.puzzle.explanation}`;
          state.feedbackTone = "bad";
          api.playTone("error");
        }

        render();

        nextTimer = global.setTimeout(() => {
          if (destroyed) return;
          if (state.round >= TOTAL_ROUNDS) {
            finishGame();
          } else {
            loadRound(state.round + 1);
          }
        }, 1650);
      }

      function onKeyDown(event) {
        if (state.phase !== "play" || state.selectedKey !== null || !state.puzzle) return;
        const idx = ["1", "2", "3", "4"].indexOf(event.key);
        if (idx !== -1 && state.puzzle.options[idx]) {
          event.preventDefault();
          selectOption(state.puzzle.options[idx]);
        }
      }

      global.document.addEventListener("keydown", onKeyDown);

      function render(summaryResult) {
        stageEl.innerHTML = "";
        const panel = el("div", { className: "game-panel" });

        if (state.phase === "intro") {
          panel.appendChild(
            el("div", { className: "intro-box" }, [
              el("h3", { text: "Logic Matrix — Non-Verbal Pattern Deduction" }),
              el("p", {
                text: "Study the 3×3 grid and figure out what rule governs shape, count, color, and fill across rows and columns. Complete all 10 puzzles!"
              }),
              el("div", { className: "action-row" }, [
                el("button", { type: "button", className: "btn-primary", text: "Start 10-Puzzle Set", onClick: startGame })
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
              el("h3", { text: res.isNewBest ? "New Personal Best!" : "Puzzle Set Complete" }),
              el("p", {
                text: `You solved ${state.correctCount} out of ${TOTAL_ROUNDS} pattern matrices for ${state.score} points.`
              }),
              el("div", { className: "hud-row", style: "width:100%" }, [
                el("div", { className: "hud-box" }, [el("small", { text: "Score" }), el("strong", { text: String(state.score) })]),
                el("div", { className: "hud-box" }, [el("small", { text: "Solved" }), el("strong", { text: `${state.correctCount}/${TOTAL_ROUNDS}` })]),
                el("div", { className: "hud-box" }, [el("small", { text: "Best Score" }), el("strong", { text: String(res.bestScore) })])
              ]),
              el("div", { className: "action-row" }, [
                el("button", { type: "button", className: "btn-primary", text: "Play New Set", onClick: startGame }),
                el("button", { type: "button", className: "btn-secondary", text: "Back to Hub", onClick: api.backToHub })
              ])
            ])
          );
          stageEl.appendChild(panel);
          return;
        }

        panel.appendChild(
          el("div", { className: "hud-row" }, [
            el("div", { className: "hud-box" }, [el("small", { text: "Puzzle" }), el("strong", { text: `${state.round}/${TOTAL_ROUNDS}` })]),
            el("div", { className: "hud-box" }, [el("small", { text: "Score" }), el("strong", { text: String(state.score) })]),
            el("div", { className: "hud-box" }, [el("small", { text: "Solved" }), el("strong", { text: String(state.correctCount) })])
          ])
        );

        const gridEl = el("div", { className: "matrix-grid", role: "img", "aria-label": "3 by 3 pattern matrix with missing bottom-right tile" });
        for (let r = 0; r < 3; r += 1) {
          for (let c = 0; c < 3; c += 1) {
            if (r === 2 && c === 2) {
              if (state.selectedKey !== null) {
                const revealed = el("div", { className: "matrix-cell" });
                revealed.innerHTML = renderShapeSvg(state.puzzle.answer);
                gridEl.appendChild(revealed);
              } else {
                gridEl.appendChild(el("div", { className: "matrix-cell missing", text: "?" }));
              }
            } else {
              const cellEl = el("div", { className: "matrix-cell" });
              cellEl.innerHTML = renderShapeSvg(state.puzzle.matrix[r][c]);
              gridEl.appendChild(cellEl);
            }
          }
        }
        panel.appendChild(gridEl);

        const optionsEl = el("div", { className: "matrix-options" });
        state.puzzle.options.forEach((opt, idx) => {
          const optKey = cellKey(opt);
          let cls = "matrix-opt-btn";
          if (state.selectedKey !== null) {
            if (optKey === state.puzzle.answerKey) cls += " is-correct";
            else if (optKey === state.selectedKey) cls += " is-wrong";
          }

          const btn = el("button", {
            type: "button",
            className: cls,
            disabled: state.selectedKey !== null,
            "aria-label": `Option ${idx + 1}: ${opt.count} ${opt.color.label} ${opt.fill} ${opt.shape}`,
            onClick: () => selectOption(opt)
          });
          btn.innerHTML = `<span class="matrix-opt-num">${idx + 1}</span>${renderShapeSvg(opt)}`;
          optionsEl.appendChild(btn);
        });
        panel.appendChild(optionsEl);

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
        clearTimer();
        global.document.removeEventListener("keydown", onKeyDown);
      };
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
