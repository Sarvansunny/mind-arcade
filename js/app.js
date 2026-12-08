(function () {
  "use strict";

  const MindArcade = window.MindArcade;
  if (!MindArcade) return;

  const hubView = document.getElementById("hub-view");
  const stageView = document.getElementById("stage-view");
  const gamesGrid = document.getElementById("games-grid");
  const gameStage = document.getElementById("game-stage");
  const stageTitle = document.getElementById("stage-title");
  const stageCategory = document.getElementById("stage-category");
  const stageBestScore = document.getElementById("stage-best-score");

  const totalPlaysEl = document.getElementById("stat-total-plays");
  const dayStreakEl = document.getElementById("stat-day-streak");

  const brandBtn = document.getElementById("brand-btn");
  const backToHubBtn = document.getElementById("back-to-hub-btn");
  const soundToggleBtn = document.getElementById("sound-toggle");
  const soundIcon = document.getElementById("sound-icon");
  const themeToggleBtn = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");
  const resetBtn = document.getElementById("stats-reset-btn");
  const filterChips = Array.from(document.querySelectorAll(".filter-chip"));

  let prefs = MindArcade.loadPrefs();
  let activeCategory = "all";
  let activeGame = null;
  let activeCleanup = null;

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
    themeToggleBtn.setAttribute("aria-pressed", String(theme === "light"));
  }

  function applySound(enabled) {
    soundIcon.textContent = enabled ? "🔊" : "🔇";
    soundToggleBtn.setAttribute("aria-pressed", String(enabled));
  }

  function refreshTopStats() {
    const stats = MindArcade.getStats();
    totalPlaysEl.textContent = String(stats.totalPlays);
    dayStreakEl.textContent = String(stats.dayStreak);
  }

  function renderHub() {
    const allGames = MindArcade.getGames();
    const filtered = activeCategory === "all"
      ? allGames
      : allGames.filter((g) => g.category === activeCategory);

    gamesGrid.innerHTML = "";

    if (filtered.length === 0) {
      gamesGrid.appendChild(
        MindArcade.el("p", { text: "No games found in this category yet." })
      );
      return;
    }

    filtered.forEach((game) => {
      const gameStats = MindArcade.getGameStats(game.id);
      const card = MindArcade.el("article", { className: "game-card" }, [
        MindArcade.el("div", null, [
          MindArcade.el("div", { className: "game-card-top" }, [
            MindArcade.el("span", { className: "game-icon", "aria-hidden": "true", text: game.icon }),
            MindArcade.el("span", { className: "category-badge", text: game.category })
          ]),
          MindArcade.el("h3", { text: game.title }),
          MindArcade.el("p", { text: game.tagline })
        ]),
        MindArcade.el("div", null, [
          MindArcade.el("div", { className: "game-card-meta" }, [
            MindArcade.el("span", { text: `Best: ${gameStats.bestScore}` }),
            MindArcade.el("span", { text: game.controls })
          ]),
          MindArcade.el("button", {
            type: "button",
            className: "btn-primary",
            text: "Play",
            onClick: () => openGame(game.id)
          })
        ])
      ]);
      gamesGrid.appendChild(card);
    });
  }

  function unmountActiveGame() {
    if (typeof activeCleanup === "function") {
      try {
        activeCleanup();
      } catch (_) {
        // Ignore cleanup errors
      }
    } else if (activeCleanup && typeof activeCleanup.unmount === "function") {
      try {
        activeCleanup.unmount();
      } catch (_) {
        // Ignore cleanup errors
      }
    }
    activeCleanup = null;
    activeGame = null;
    gameStage.innerHTML = "";
  }

  function showHub() {
    unmountActiveGame();
    stageView.classList.add("hidden");
    hubView.classList.remove("hidden");
    refreshTopStats();
    renderHub();
    if (window.location.hash) {
      try {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      } catch (_) {
        // Ignore on restricted origins
      }
    }
  }

  function openGame(gameId) {
    const game = MindArcade.getGame(gameId);
    if (!game) return;

    unmountActiveGame();
    activeGame = game;

    hubView.classList.add("hidden");
    stageView.classList.remove("hidden");

    stageTitle.textContent = game.title;
    stageCategory.textContent = game.category;
    stageBestScore.textContent = String(MindArcade.getGameStats(game.id).bestScore);

    const api = {
      el: MindArcade.el,
      formatTime: MindArcade.formatTime,
      getBestScore: () => MindArcade.getGameStats(game.id).bestScore,
      saveScore: (score) => {
        const result = MindArcade.recordSession(game.id, score);
        stageBestScore.textContent = String(result.bestScore);
        refreshTopStats();
        return result;
      },
      playTone: (type) => MindArcade.playTone(type, prefs.sound),
      backToHub: showHub
    };

    activeCleanup = game.mount(gameStage, api);
    try {
      window.location.hash = game.id;
    } catch (_) {
      // Ignore
    }
  }

  // Event wiring
  filterChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      activeCategory = chip.dataset.category || "all";
      filterChips.forEach((c) => {
        const selected = c === chip;
        c.classList.toggle("active", selected);
        c.setAttribute("aria-selected", String(selected));
      });
      MindArcade.playTone("click", prefs.sound);
      renderHub();
    });
  });

  brandBtn.addEventListener("click", showHub);
  backToHubBtn.addEventListener("click", showHub);

  soundToggleBtn.addEventListener("click", () => {
    prefs.sound = !prefs.sound;
    MindArcade.savePrefs(prefs);
    applySound(prefs.sound);
    if (prefs.sound) MindArcade.playTone("click", true);
  });

  themeToggleBtn.addEventListener("click", () => {
    prefs.theme = prefs.theme === "dark" ? "light" : "dark";
    MindArcade.savePrefs(prefs);
    applyTheme(prefs.theme);
    MindArcade.playTone("click", prefs.sound);
  });

  resetBtn.addEventListener("click", () => {
    const confirmed = window.confirm("Reset all locally saved high scores and session streaks?");
    if (!confirmed) return;
    MindArcade.resetStats();
    refreshTopStats();
    if (activeGame) {
      stageBestScore.textContent = "0";
    } else {
      renderHub();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && activeGame) {
      event.preventDefault();
      showHub();
    }
  });

  // Boot
  applyTheme(prefs.theme);
  applySound(prefs.sound);
  refreshTopStats();
  renderHub();

  const initialHash = window.location.hash ? window.location.hash.slice(1) : "";
  if (initialHash && MindArcade.getGame(initialHash)) {
    openGame(initialHash);
  }
})();
