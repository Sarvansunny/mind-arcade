(function (global) {
  "use strict";

  const STORAGE_KEY = "mindarcade_stats_v1";
  const PREFS_KEY = "mindarcade_prefs_v1";
  const memoryFallback = {};

  function safeGetItem(key) {
    try {
      return global.localStorage ? global.localStorage.getItem(key) : (memoryFallback[key] || null);
    } catch (_) {
      return memoryFallback[key] || null;
    }
  }

  function safeSetItem(key, value) {
    memoryFallback[key] = value;
    try {
      if (global.localStorage) {
        global.localStorage.setItem(key, value);
      }
    } catch (_) {
      // Ignore storage quota or private-browsing errors
    }
  }

  function todayIsoDate() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function yesterdayIsoDate() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function loadStats() {
    try {
      const raw = safeGetItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return {
            totalPlays: Number(parsed.totalPlays) || 0,
            dayStreak: Number(parsed.dayStreak) || 0,
            lastPlayDate: parsed.lastPlayDate || null,
            games: parsed.games && typeof parsed.games === "object" ? parsed.games : {}
          };
        }
      }
    } catch (_) {
      // Fall through to default stats
    }
    return { totalPlays: 0, dayStreak: 0, lastPlayDate: null, games: {} };
  }

  function saveStats(stats) {
    safeSetItem(STORAGE_KEY, JSON.stringify(stats));
  }

  function loadPrefs() {
    try {
      const raw = safeGetItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          theme: parsed.theme === "light" ? "light" : "dark",
          sound: parsed.sound !== false
        };
      }
    } catch (_) {
      // Default prefs
    }
    return { theme: "dark", sound: true };
  }

  function savePrefs(prefs) {
    safeSetItem(PREFS_KEY, JSON.stringify(prefs));
  }

  let audioCtx = null;

  function playTone(type, soundEnabled) {
    if (!soundEnabled || typeof global.AudioContext === "undefined" && typeof global.webkitAudioContext === "undefined") {
      return;
    }
    try {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (!audioCtx) {
        audioCtx = new Ctx();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }

      const presets = {
        click: [{ freq: 520, dur: 0.05, gain: 0.05, wave: "sine" }],
        success: [
          { freq: 587.33, dur: 0.07, gain: 0.06, wave: "triangle" },
          { freq: 880, dur: 0.1, gain: 0.06, wave: "triangle", delay: 0.06 }
        ],
        levelup: [
          { freq: 523.25, dur: 0.07, gain: 0.06, wave: "triangle" },
          { freq: 659.25, dur: 0.07, gain: 0.06, wave: "triangle", delay: 0.06 },
          { freq: 783.99, dur: 0.12, gain: 0.07, wave: "triangle", delay: 0.12 }
        ],
        error: [{ freq: 210, dur: 0.14, gain: 0.07, wave: "sawtooth" }],
        gameover: [
          { freq: 392, dur: 0.1, gain: 0.06, wave: "sine" },
          { freq: 311.13, dur: 0.16, gain: 0.06, wave: "sine", delay: 0.09 }
        ]
      };

      const notes = presets[type] || presets.click;
      const now = audioCtx.currentTime;

      notes.forEach((n) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = n.wave || "sine";
        osc.frequency.setValueAtTime(n.freq, now + (n.delay || 0));
        gain.gain.setValueAtTime(n.gain, now + (n.delay || 0));
        gain.gain.exponentialRampToValueAtTime(0.0001, now + (n.delay || 0) + n.dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + (n.delay || 0));
        osc.stop(now + (n.delay || 0) + n.dur + 0.02);
      });
    } catch (_) {
      // Ignore audio errors on restricted environments
    }
  }

  const BOOLEAN_PROPS = new Set(["disabled", "checked", "selected", "readOnly", "hidden", "required"]);

  function el(tag, attrs, children) {
    const node = global.document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach((key) => {
        const val = attrs[key];
        if (val === undefined || val === null) return;
        if (key === "className") {
          node.className = val;
        } else if (key === "text") {
          node.textContent = val;
        } else if (key.startsWith("on") && typeof val === "function") {
          node.addEventListener(key.slice(2).toLowerCase(), val);
        } else if (key === "dataset" && typeof val === "object") {
          Object.keys(val).forEach((dk) => {
            node.dataset[dk] = val[dk];
          });
        } else if (BOOLEAN_PROPS.has(key)) {
          node[key] = Boolean(val);
        } else {
          node.setAttribute(key, String(val));
        }
      });
    }
    if (Array.isArray(children)) {
      children.forEach((child) => {
        if (child === null || child === undefined) return;
        if (typeof child === "string" || typeof child === "number") {
          node.appendChild(global.document.createTextNode(String(child)));
        } else {
          node.appendChild(child);
        }
      });
    }
    return node;
  }

  function formatTime(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${String(secs).padStart(2, "0")}`;
  }

  const games = [];
  const gameMap = new Map();

  const MindArcade = {
    registerGame(gameDef) {
      if (!gameDef || !gameDef.id || !gameDef.title || typeof gameDef.mount !== "function") {
        throw new Error("MindArcade.registerGame requires id, title, and mount(stage, api).");
      }
      if (gameMap.has(gameDef.id)) {
        throw new Error(`Duplicate MindArcade game id: ${gameDef.id}`);
      }
      const normalized = {
        id: String(gameDef.id),
        title: String(gameDef.title),
        category: String(gameDef.category || "logic"),
        tagline: String(gameDef.tagline || ""),
        description: String(gameDef.description || ""),
        icon: String(gameDef.icon || "🎮"),
        controls: String(gameDef.controls || "Click / Tap"),
        mount: gameDef.mount
      };
      games.push(normalized);
      gameMap.set(normalized.id, normalized);
      return normalized;
    },

    getGames() {
      return games.slice();
    },

    getGame(id) {
      return gameMap.get(id) || null;
    },

    getStats() {
      return loadStats();
    },

    getGameStats(gameId) {
      const stats = loadStats();
      return stats.games[gameId] || { bestScore: 0, plays: 0 };
    },

    recordSession(gameId, score) {
      const numericScore = Math.max(0, Math.round(Number(score) || 0));
      const stats = loadStats();
      const today = todayIsoDate();
      const yesterday = yesterdayIsoDate();

      if (stats.lastPlayDate === today) {
        // Keep current streak
      } else if (stats.lastPlayDate === yesterday) {
        stats.dayStreak = (stats.dayStreak || 0) + 1;
      } else {
        stats.dayStreak = 1;
      }
      stats.lastPlayDate = today;
      stats.totalPlays += 1;

      const prev = stats.games[gameId] || { bestScore: 0, plays: 0 };
      const isNewBest = numericScore > prev.bestScore;
      const nextBest = Math.max(prev.bestScore, numericScore);

      stats.games[gameId] = {
        bestScore: nextBest,
        plays: prev.plays + 1,
        lastScore: numericScore
      };

      saveStats(stats);
      return {
        isNewBest,
        bestScore: nextBest,
        plays: stats.games[gameId].plays,
        totalPlays: stats.totalPlays,
        dayStreak: stats.dayStreak
      };
    },

    resetStats() {
      const blank = { totalPlays: 0, dayStreak: 0, lastPlayDate: null, games: {} };
      saveStats(blank);
      return blank;
    },

    loadPrefs,
    savePrefs,
    playTone,
    el,
    formatTime
  };

  global.MindArcade = MindArcade;
})(typeof window !== "undefined" ? window : globalThis);
