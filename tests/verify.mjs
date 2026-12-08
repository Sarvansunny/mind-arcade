import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function createMockElement(tagName) {
  const listeners = new Map();
  const children = [];
  const attrs = new Map();
  const classListSet = new Set();

  const node = {
    tagName: String(tagName).toUpperCase(),
    children,
    dataset: {},
    style: "",
    value: "",
    _innerHTML: "",
    _textContent: "",
    className: "",
    get innerHTML() {
      return this._innerHTML;
    },
    set innerHTML(val) {
      this._innerHTML = String(val);
      if (val === "") {
        children.length = 0;
      }
    },
    get textContent() {
      return this._textContent;
    },
    set textContent(val) {
      this._textContent = String(val);
    },
    classList: {
      add: (...cls) => cls.forEach((c) => classListSet.add(c)),
      remove: (...cls) => cls.forEach((c) => classListSet.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) {
          if (classListSet.has(c)) classListSet.delete(c);
          else classListSet.add(c);
        } else if (force) classListSet.add(c);
        else classListSet.delete(c);
      },
      contains: (c) => classListSet.has(c)
    },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => attrs.get(k) ?? null,
    appendChild: (child) => {
      children.push(child);
      return child;
    },
    addEventListener: (evt, fn) => {
      if (!listeners.has(evt)) listeners.set(evt, []);
      listeners.get(evt).push(fn);
    },
    removeEventListener: (evt, fn) => {
      if (!listeners.has(evt)) return;
      listeners.set(
        evt,
        listeners.get(evt).filter((f) => f !== fn)
      );
    },
    dispatchEvent: (evt) => {
      const list = listeners.get(evt.type) || [];
      list.forEach((fn) => fn(evt));
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    focus: () => {},
    click: () => {
      const list = listeners.get("click") || [];
      list.forEach((fn) => fn({ preventDefault: () => {} }));
    }
  };
  return node;
}

function loadMindArcadeSandbox() {
  const store = new Map();
  const doc = createMockElement("document");
  doc.createElement = (tag) => createMockElement(tag);
  doc.createTextNode = (txt) => ({ nodeType: 3, textContent: String(txt) });

  const sandbox = {
    console,
    Date,
    Math,
    Set,
    Map,
    Array,
    Number,
    String,
    JSON,
    Error,
    document: doc,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v))
    },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  const registryCode = fs.readFileSync(path.join(ROOT, "js", "registry.js"), "utf8");
  vm.runInContext(registryCode, sandbox, { filename: "js/registry.js" });

  const gameFiles = fs
    .readdirSync(path.join(ROOT, "games"))
    .filter((f) => f.endsWith(".js"))
    .sort();

  for (const file of gameFiles) {
    const code = fs.readFileSync(path.join(ROOT, "games", file), "utf8");
    vm.runInContext(code, sandbox, { filename: `games/${file}` });
  }

  return { sandbox, gameFiles };
}

test("index.html references existing local assets only", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const assetRefs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((ref) => !ref.startsWith("data:") && !ref.startsWith("http"));

  assert.ok(assetRefs.length >= 6, "Expected CSS and JS asset references in index.html");
  for (const rel of assetRefs) {
    const full = path.join(ROOT, rel);
    assert.ok(fs.existsSync(full), `Missing asset referenced by index.html: ${rel}`);
  }
});

test("all games register cleanly with unique ids and valid metadata", () => {
  const { sandbox, gameFiles } = loadMindArcadeSandbox();
  const games = sandbox.MindArcade.getGames();

  assert.equal(games.length, gameFiles.length);
  const seenIds = new Set();
  for (const g of games) {
    assert.ok(g.id && !seenIds.has(g.id), `Duplicate or empty game id: ${g.id}`);
    seenIds.add(g.id);
    assert.ok(g.title.length > 0);
    assert.ok(["memory", "focus", "math", "logic"].includes(g.category), `Unexpected category: ${g.category}`);
    assert.equal(typeof g.mount, "function");
  }
});

test("registry records scores, best score, and day streak", () => {
  const { sandbox } = loadMindArcadeSandbox();
  const { MindArcade } = sandbox;

  const r1 = MindArcade.recordSession("echo-grid", 120);
  assert.equal(r1.isNewBest, true);
  assert.equal(r1.bestScore, 120);
  assert.equal(r1.totalPlays, 1);
  assert.equal(r1.dayStreak, 1);

  const r2 = MindArcade.recordSession("echo-grid", 90);
  assert.equal(r2.isNewBest, false);
  assert.equal(r2.bestScore, 120);
  assert.equal(r2.totalPlays, 2);

  assert.equal(MindArcade.formatTime(65), "1:05");
  assert.equal(MindArcade.formatTime(0), "0:00");
});

test("el handles boolean disabled property without setting disabled=\"false\" attribute", () => {
  const { sandbox } = loadMindArcadeSandbox();
  const { el } = sandbox.MindArcade;

  const enabledBtn = el("button", { disabled: false, text: "Click me" });
  assert.equal(enabledBtn.disabled, false);
  assert.equal(enabledBtn.getAttribute("disabled"), null);

  const disabledBtn = el("button", { disabled: true, text: "Locked" });
  assert.equal(disabledBtn.disabled, true);
});

test("every game mounts, starts a session, and unmounts without errors", () => {
  const { sandbox } = loadMindArcadeSandbox();
  const { MindArcade } = sandbox;

  for (const game of MindArcade.getGames()) {
    const stage = createMockElement("div");
    const api = {
      el: MindArcade.el,
      formatTime: MindArcade.formatTime,
      getBestScore: () => 0,
      saveScore: (s) => MindArcade.recordSession(game.id, s),
      playTone: () => {},
      backToHub: () => {}
    };

    const cleanup = game.mount(stage, api);
    assert.ok(stage.children.length > 0, `${game.id} should render intro UI on mount`);

    // Find and click the primary Start button inside intro UI
    const buttons = [];
    const walk = (node) => {
      if (!node || typeof node !== "object") return;
      if (node.tagName === "BUTTON") buttons.push(node);
      if (Array.isArray(node.children)) node.children.forEach(walk);
    };
    walk(stage);
    assert.ok(buttons.length >= 1, `${game.id} should render a start button`);
    buttons[0].click();

    assert.ok(stage.children.length > 0, `${game.id} should render active play UI after clicking start`);

    if (typeof cleanup === "function") {
      cleanup();
    } else if (cleanup && typeof cleanup.unmount === "function") {
      cleanup.unmount();
    }
  }
});
