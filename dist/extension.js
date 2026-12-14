"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/extension.ts
var extension_exports = {};
__export(extension_exports, {
  activate: () => activate,
  deactivate: () => deactivate
});
module.exports = __toCommonJS(extension_exports);
var vscode5 = __toESM(require("vscode"));

// src/cabinView.ts
var crypto = __toESM(require("crypto"));
var vscode2 = __toESM(require("vscode"));

// src/events.ts
var vscode = __toESM(require("vscode"));
var SAVE_COOLDOWN_MS = 10 * 1e3;
var AURORA_COOLDOWN_MS = 5 * 60 * 1e3;
var BARK_COOLDOWN_MS = 5 * 1e3;
var MAX_BULBS = 24;
function countErrorsInList(diagnostics) {
  let count = 0;
  for (const d of diagnostics) {
    if (d.severity === vscode.DiagnosticSeverity.Error) {
      count++;
    }
  }
  return count;
}
var CodingEventsTracker = class {
  constructor(callbacks) {
    this.callbacks = callbacks;
    for (const [uri, diagnostics] of vscode.languages.getDiagnostics()) {
      const count = countErrorsInList(diagnostics);
      if (count > 0) {
        this.errorsByUri.set(uri.toString(), count);
        this.totalErrors += count;
      }
    }
    this.disposables.push(
      vscode.workspace.onDidSaveTextDocument(() => {
        if (!this.callbacks.isActive()) {
          return;
        }
        const now = Date.now();
        if (now - this.lastSaveAt < SAVE_COOLDOWN_MS) {
          return;
        }
        this.lastSaveAt = now;
        this.callbacks.onBulbLit();
      }),
      vscode.languages.onDidChangeDiagnostics((event) => {
        const prevTotal = this.totalErrors;
        let errorAdded = false;
        for (const uri of event.uris) {
          const key = uri.toString();
          const prevForUri = this.errorsByUri.get(key) ?? 0;
          const nextForUri = countErrorsInList(vscode.languages.getDiagnostics(uri));
          if (nextForUri > prevForUri) {
            errorAdded = true;
          }
          if (nextForUri > 0) {
            this.errorsByUri.set(key, nextForUri);
          } else {
            this.errorsByUri.delete(key);
          }
          this.totalErrors += nextForUri - prevForUri;
        }
        if (this.totalErrors < 0) {
          this.totalErrors = 0;
        }
        if (!this.callbacks.isActive() || !this.callbacks.isMomentsEnabled()) {
          return;
        }
        const now = Date.now();
        if (prevTotal > 0 && this.totalErrors === 0) {
          if (now - this.lastAuroraAt >= AURORA_COOLDOWN_MS) {
            this.lastAuroraAt = now;
            this.callbacks.onMoment("aurora");
          }
        } else if (errorAdded && now - this.lastBarkAt >= BARK_COOLDOWN_MS) {
          this.lastBarkAt = now;
          this.callbacks.onMoment("bark");
        }
      }),
      vscode.tasks.onDidEndTaskProcess((event) => {
        if (!this.callbacks.isActive() || !this.callbacks.isMomentsEnabled()) {
          return;
        }
        if (event.exitCode === 0) {
          this.callbacks.onMoment("sleigh");
        } else if (event.exitCode !== void 0) {
          this.callbacks.onMoment("hatDrop");
        }
      })
    );
  }
  lastSaveAt = 0;
  lastAuroraAt = 0;
  lastBarkAt = 0;
  totalErrors = 0;
  errorsByUri = /* @__PURE__ */ new Map();
  disposables = [];
  dispose() {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
    this.errorsByUri.clear();
  }
};

// src/season.ts
var MS_PER_DAY = 864e5;
function isWinterSeason(now = /* @__PURE__ */ new Date()) {
  const month = now.getMonth();
  const day = now.getDate();
  return month === 11 || month === 0 && day <= 6;
}
function daysUntilChristmas(now = /* @__PURE__ */ new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target = new Date(now.getFullYear(), 11, 25);
  if (today.getTime() > target.getTime()) {
    target = new Date(now.getFullYear() + 1, 11, 25);
  }
  return Math.round((target.getTime() - today.getTime()) / MS_PER_DAY);
}
function formatCountdown(now = /* @__PURE__ */ new Date()) {
  const days = daysUntilChristmas(now);
  if (days === 0) {
    return {
      days: 0,
      isChristmas: true,
      short: "Merry Christmas",
      long: "Merry Christmas!"
    };
  }
  const unit = days === 1 ? "day" : "days";
  return {
    days,
    isChristmas: false,
    short: `${days}d`,
    long: `${days} ${unit} until Christmas`
  };
}

// src/weather.ts
var WEATHER_FLAKE_COUNTS = {
  clear: 0,
  flurry: 20,
  snow: 45,
  gust: 80
};
var WEATHER_LABELS = {
  clear: "Clear Night",
  flurry: "Light Flurry",
  snow: "Steady Snow",
  gust: "Winter Gust"
};
var MIN_STATE_MS = 3 * 60 * 1e3;
var MAX_STATE_MS = 8 * 60 * 1e3;
var MIN_GUST_MS = 10 * 1e3;
var MAX_GUST_MS = 20 * 1e3;
var TRANSITIONS = {
  clear: ["flurry", "snow"],
  flurry: ["clear", "snow"],
  snow: ["clear", "flurry", "gust"],
  gust: ["clear", "flurry", "snow"]
};
function pickNextWeather(current, rng = Math.random) {
  const choices = TRANSITIONS[current];
  const raw = rng();
  const clamped = Math.min(Math.max(raw, 0), 0.999999999);
  const index = Math.floor(clamped * choices.length);
  return choices[index];
}
function pickDurationMs(state, rng = Math.random) {
  const clamped = Math.min(Math.max(rng(), 0), 0.999999999);
  if (state === "gust") {
    return Math.round(MIN_GUST_MS + clamped * (MAX_GUST_MS - MIN_GUST_MS));
  }
  return Math.round(MIN_STATE_MS + clamped * (MAX_STATE_MS - MIN_STATE_MS));
}
var WeatherEngine = class {
  constructor(rng = Math.random, initialState) {
    this.rng = rng;
    if (initialState) {
      this.state = initialState;
    } else {
      const initialPool = ["flurry", "snow", "clear"];
      const idx = Math.floor(Math.min(Math.max(this.rng(), 0), 0.999999999) * initialPool.length);
      this.state = initialPool[idx];
    }
  }
  state;
  timer;
  running = false;
  listeners = /* @__PURE__ */ new Set();
  getState() {
    return this.state;
  }
  onDidChange(listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  start() {
    if (this.running) {
      return;
    }
    this.running = true;
    this.scheduleNext();
  }
  stop() {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = void 0;
    }
  }
  setState(next) {
    const changed = this.state !== next;
    this.state = next;
    if (this.running) {
      this.scheduleNext();
    }
    if (changed) {
      this.emit();
    }
  }
  scheduleNext() {
    if (this.timer) {
      clearTimeout(this.timer);
    }
    const delay = pickDurationMs(this.state, this.rng);
    this.timer = setTimeout(() => {
      this.timer = void 0;
      if (!this.running) {
        return;
      }
      this.state = pickNextWeather(this.state, this.rng);
      this.emit();
      this.scheduleNext();
    }, delay);
  }
  emit() {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
};

// src/cabinView.ts
var SCENE_STATE_KEY = "flurry.sceneState";
var CabinViewProvider = class {
  constructor(extensionUri, globalState, initialRuntime) {
    this.extensionUri = extensionUri;
    this.globalState = globalState;
    this.runtimeState = initialRuntime;
    const saved = this.globalState.get(SCENE_STATE_KEY);
    this.sceneState = {
      bulbs: Math.min(MAX_BULBS, Math.max(0, saved?.bulbs ?? 0)),
      snowPile: Math.min(1, Math.max(0, saved?.snowPile ?? 0.15))
    };
  }
  static viewType = "flurry.cabinView";
  view;
  sceneState;
  runtimeState;
  disposables = [];
  resolveWebviewView(webviewView) {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode2.Uri.joinPath(this.extensionUri, "media")]
    };
    webviewView.webview.html = this.buildHtml(webviewView.webview);
    webviewView.onDidChangeVisibility(
      () => {
        this.postMessage({
          type: "visibility",
          visible: webviewView.visible
        });
        if (webviewView.visible) {
          this.syncState();
        }
      },
      void 0,
      this.disposables
    );
    webviewView.webview.onDidReceiveMessage(
      (msg) => {
        if (!msg || typeof msg !== "object") {
          return;
        }
        const message = msg;
        if (message.type === "ready") {
          this.syncState();
        } else if (message.type === "savePile" && typeof message.snowPile === "number") {
          const clamped = Math.min(1, Math.max(0, message.snowPile));
          this.sceneState.snowPile = clamped;
          void this.globalState.update(SCENE_STATE_KEY, this.sceneState);
        }
      },
      void 0,
      this.disposables
    );
    webviewView.onDidDispose(
      () => {
        if (this.view === webviewView) {
          this.view = void 0;
        }
      },
      void 0,
      this.disposables
    );
  }
  updateRuntime(next) {
    this.runtimeState = next;
    this.syncState();
  }
  lightNextBulb() {
    if (this.sceneState.bulbs >= MAX_BULBS) {
      return;
    }
    this.sceneState.bulbs += 1;
    void this.globalState.update(SCENE_STATE_KEY, this.sceneState);
    this.syncState();
  }
  triggerMoment(moment) {
    if (!this.runtimeState.active || !this.runtimeState.moments) {
      return;
    }
    this.postMessage({ type: "moment", moment });
  }
  dispose() {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
    this.view = void 0;
  }
  syncState() {
    if (!this.view) {
      return;
    }
    const countdown = formatCountdown();
    this.postMessage({
      type: "state",
      active: this.runtimeState.active,
      weather: this.runtimeState.weather,
      weatherLabel: WEATHER_LABELS[this.runtimeState.weather],
      reduceMotion: this.runtimeState.reduceMotion,
      bulbs: this.sceneState.bulbs,
      maxBulbs: MAX_BULBS,
      snowPile: this.sceneState.snowPile,
      countdownText: countdown.long,
      visible: this.view.visible
    });
  }
  postMessage(payload) {
    if (this.view) {
      void this.view.webview.postMessage(payload);
    }
  }
  buildHtml(webview) {
    const nonce = crypto.randomBytes(16).toString("base64");
    const styleUri = webview.asWebviewUri(
      vscode2.Uri.joinPath(this.extensionUri, "media", "cabin.css")
    );
    const scriptUri = webview.asWebviewUri(
      vscode2.Uri.joinPath(this.extensionUri, "media", "cabin.js")
    );
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="stylesheet" href="${styleUri}">
  <title>Flurry Winter Cabin</title>
</head>
<body>
  <div class="scene-wrap">
    <canvas id="cabin-canvas" aria-label="Quiet winter night cabin scene"></canvas>
    <div class="hud">
      <span id="hud-weather" class="hud-pill">Clear Night</span>
      <span id="hud-tree" class="hud-pill">0 / 24 bulbs</span>
    </div>
    <div id="hud-countdown" class="hud-caption"></div>
  </div>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }
};

// src/editorSnow.ts
var vscode3 = __toESM(require("vscode"));
var TILE_SIZE = 420;
function createSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = s * 1664525 + 1013904223 >>> 0;
    return s / 4294967296;
  };
}
function buildSnowSvgDataUri(level, isLightTheme) {
  const count = WEATHER_FLAKE_COUNTS[level];
  const color = isLightTheme ? "#5c7a99" : "#ffffff";
  const rng = createSeededRng(count * 7919 + (isLightTheme ? 1 : 0));
  const minDur = level === "gust" ? 3.5 : level === "snow" ? 7 : 9;
  const maxDur = level === "gust" ? 6.5 : level === "snow" ? 13.5 : 16;
  const driftX = level === "gust" ? 36 : 12;
  const circles = [];
  for (let i = 0; i < count; i++) {
    const x = Math.round(rng() * (TILE_SIZE - 16) + 8);
    const r = Number((1.1 + rng() * 1.5).toFixed(2));
    const opacity = Number((0.18 + rng() * 0.3).toFixed(2));
    const dur = Number((minDur + rng() * (maxDur - minDur)).toFixed(2));
    const delay = Number((-rng() * dur).toFixed(2));
    const anim = i % 2 === 0 ? "fallRight" : "fallLeft";
    circles.push(
      `<circle cx="${x}" cy="0" r="${r}" fill="${color}" fill-opacity="${opacity}" style="animation:${anim} ${dur}s linear ${delay}s infinite"/>`
    );
  }
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE_SIZE}" height="${TILE_SIZE}" viewBox="0 0 ${TILE_SIZE} ${TILE_SIZE}">`,
    "<style>",
    `@keyframes fallRight{0%{transform:translate3d(0,-12px,0)}50%{transform:translate3d(${driftX}px,${TILE_SIZE / 2}px,0)}100%{transform:translate3d(${Math.round(-driftX / 2)}px,${TILE_SIZE + 12}px,0)}}`,
    `@keyframes fallLeft{0%{transform:translate3d(0,-12px,0)}50%{transform:translate3d(-${driftX}px,${TILE_SIZE / 2}px,0)}100%{transform:translate3d(${Math.round(driftX / 2)}px,${TILE_SIZE + 12}px,0)}}`,
    "@media(prefers-reduced-motion:reduce){circle{animation:none!important}}",
    "</style>",
    circles.join(""),
    "</svg>"
  ].join("");
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
function createDecorationForLevel(level, isLightTheme) {
  const dataUri = buildSnowSvgDataUri(level, isLightTheme);
  const injectedCss = [
    "none",
    "position: absolute",
    "left: 0",
    "top: 0",
    "width: 100vw",
    "height: 100vh",
    "pointer-events: none",
    "z-index: 10",
    `background-image: url("${dataUri}")`,
    "background-repeat: repeat"
  ].join("; ");
  return vscode3.window.createTextEditorDecorationType({
    before: {
      contentText: "",
      textDecoration: injectedCss
    }
  });
}
var EditorSnowController = class {
  decorations = {};
  isLightTheme = false;
  isHighContrast = false;
  options;
  isTypingCalm = false;
  calmTimer;
  scrollThrottleTimer;
  disposed = false;
  constructor(initial) {
    this.options = initial;
    this.syncThemeKind(initial.themeKind);
  }
  updateOptions(next) {
    if (this.disposed) {
      return;
    }
    const prevTheme = this.options.themeKind;
    this.options = { ...this.options, ...next };
    if (next.themeKind !== void 0 && next.themeKind !== prevTheme) {
      this.syncThemeKind(next.themeKind);
    }
    if (!this.options.calmWhileTyping && this.isTypingCalm) {
      this.clearCalmTimer();
      this.isTypingCalm = false;
    }
    this.refreshAllEditors();
  }
  notifyTyping() {
    if (this.disposed || !this.options.enabled || !this.options.calmWhileTyping) {
      return;
    }
    const wasCalm = this.isTypingCalm;
    this.isTypingCalm = true;
    this.clearCalmTimer();
    this.calmTimer = setTimeout(() => {
      this.calmTimer = void 0;
      this.isTypingCalm = false;
      this.refreshAllEditors();
    }, 5e3);
    if (!wasCalm) {
      this.refreshAllEditors();
    }
  }
  handleVisibleRangesChange(editor) {
    if (this.disposed || !this.shouldShowSnow()) {
      return;
    }
    if (this.scrollThrottleTimer) {
      return;
    }
    this.scrollThrottleTimer = setTimeout(() => {
      this.scrollThrottleTimer = void 0;
      this.applyToEditor(editor);
    }, 120);
  }
  refreshAllEditors() {
    if (this.disposed) {
      return;
    }
    for (const editor of vscode3.window.visibleTextEditors) {
      this.applyToEditor(editor);
    }
  }
  clearAll() {
    for (const editor of vscode3.window.visibleTextEditors) {
      for (const dec of Object.values(this.decorations)) {
        if (dec) {
          editor.setDecorations(dec, []);
        }
      }
    }
  }
  dispose() {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.clearCalmTimer();
    if (this.scrollThrottleTimer) {
      clearTimeout(this.scrollThrottleTimer);
      this.scrollThrottleTimer = void 0;
    }
    this.clearAll();
    this.disposeDecorations();
  }
  syncThemeKind(kind) {
    const nextHighContrast = kind === vscode3.ColorThemeKind.HighContrast || kind === vscode3.ColorThemeKind.HighContrastLight;
    const nextLight = kind === vscode3.ColorThemeKind.Light || kind === vscode3.ColorThemeKind.HighContrastLight;
    if (nextHighContrast !== this.isHighContrast || nextLight !== this.isLightTheme) {
      this.clearAll();
      this.disposeDecorations();
      this.isHighContrast = nextHighContrast;
      this.isLightTheme = nextLight;
    }
  }
  shouldShowSnow() {
    return this.options.enabled && !this.options.reduceMotion && !this.isHighContrast && !this.isTypingCalm && this.options.weather !== "clear";
  }
  applyToEditor(editor) {
    if (!this.shouldShowSnow() || this.options.weather === "clear") {
      for (const dec of Object.values(this.decorations)) {
        if (dec) {
          editor.setDecorations(dec, []);
        }
      }
      return;
    }
    const activeLevel = this.options.weather;
    const activeDec = this.getOrCreateDecoration(activeLevel);
    const firstRange = editor.visibleRanges[0];
    for (const [level, dec] of Object.entries(this.decorations)) {
      if (!dec) {
        continue;
      }
      if (level === activeLevel && firstRange) {
        const line = firstRange.start.line;
        editor.setDecorations(dec, [new vscode3.Range(line, 0, line, 0)]);
      } else {
        editor.setDecorations(dec, []);
      }
    }
    if (firstRange) {
      const line = firstRange.start.line;
      editor.setDecorations(activeDec, [new vscode3.Range(line, 0, line, 0)]);
    }
  }
  getOrCreateDecoration(level) {
    let dec = this.decorations[level];
    if (!dec) {
      dec = createDecorationForLevel(level, this.isLightTheme);
      this.decorations[level] = dec;
    }
    return dec;
  }
  disposeDecorations() {
    for (const dec of Object.values(this.decorations)) {
      dec?.dispose();
    }
    this.decorations = {};
  }
  clearCalmTimer() {
    if (this.calmTimer) {
      clearTimeout(this.calmTimer);
      this.calmTimer = void 0;
    }
  }
};

// src/statusBar.ts
var vscode4 = __toESM(require("vscode"));
var FlurryStatusBar = class {
  item;
  constructor() {
    this.item = vscode4.window.createStatusBarItem(vscode4.StatusBarAlignment.Right, 100);
    this.item.command = "flurry.menu";
    this.item.show();
  }
  update(state) {
    const countdown = formatCountdown();
    if (!state.active) {
      this.item.text = "\u2744 Off";
      this.item.tooltip = state.outOfSeason ? `Flurry is paused outside Dec 1\u2013Jan 6 (${countdown.long}). Click for options.` : `Flurry is paused (${countdown.long}). Click to enable.`;
      return;
    }
    this.item.text = `\u2744 ${countdown.short}`;
    this.item.tooltip = `${countdown.long} \xB7 ${WEATHER_LABELS[state.weather]}`;
  }
  dispose() {
    this.item.dispose();
  }
};
async function showFlurryMenu(actions) {
  const enabled = actions.isEnabled();
  const currentWeather = actions.getWeather();
  const items = [
    {
      label: enabled ? "$(eye-closed) Disable Flurry" : "$(eye) Enable Flurry",
      description: enabled ? "Turn off snow and winter effects" : "Turn on snow and winter effects",
      action: () => actions.toggleEnabled()
    },
    {
      label: "$(cloud) Change Weather",
      description: `Current: ${WEATHER_LABELS[currentWeather]}`,
      action: async () => {
        await pickWeather(actions);
      }
    },
    {
      label: "$(home) Open Cabin View",
      description: "Cozy winter cabin sidebar",
      action: () => actions.openCabin()
    },
    {
      label: "$(gear) Flurry Settings",
      description: "Configure intensity, calm while typing, season",
      action: async () => {
        await vscode4.commands.executeCommand("workbench.action.openSettings", "flurry");
      }
    }
  ];
  const picked = await vscode4.window.showQuickPick(items, {
    placeHolder: "Flurry \u2014 Winter Night Controls"
  });
  if (picked) {
    await picked.action();
  }
}
async function pickWeather(actions) {
  const current = actions.getWeather();
  const states = ["clear", "flurry", "snow", "gust"];
  const picked = await vscode4.window.showQuickPick(
    states.map((s) => ({
      label: WEATHER_LABELS[s],
      description: s === current ? "Current" : void 0,
      state: s
    })),
    { placeHolder: "Select Flurry weather" }
  );
  if (picked) {
    actions.setWeather(picked.state);
  }
}

// src/extension.ts
function readConfig() {
  const cfg = vscode5.workspace.getConfiguration("flurry");
  const wb = vscode5.workspace.getConfiguration("workbench");
  return {
    enabled: cfg.get("enabled", true),
    editorSnow: cfg.get("editorSnow", true),
    intensity: cfg.get("intensity", "auto"),
    calmWhileTyping: cfg.get("calmWhileTyping", true),
    moments: cfg.get("moments", true),
    yearRound: cfg.get("yearRound", false),
    reduceMotion: wb.get("reduceMotion", "off") === "on"
  };
}
function resolveEditorWeather(weather, intensity) {
  switch (intensity) {
    case "light":
      return "flurry";
    case "medium":
      return "snow";
    case "heavy":
      return "gust";
    case "auto":
    default:
      return weather;
  }
}
function activate(context) {
  const weatherEngine = new WeatherEngine();
  let config = readConfig();
  const editorSnow = new EditorSnowController({
    enabled: false,
    weather: weatherEngine.getState(),
    calmWhileTyping: config.calmWhileTyping,
    reduceMotion: config.reduceMotion,
    themeKind: vscode5.window.activeColorTheme.kind
  });
  const statusBar = new FlurryStatusBar();
  let isActive = false;
  const cabinView = new CabinViewProvider(context.extensionUri, context.globalState, {
    active: false,
    weather: weatherEngine.getState(),
    reduceMotion: config.reduceMotion,
    moments: config.moments
  });
  const eventsTracker = new CodingEventsTracker({
    isActive: () => isActive,
    isMomentsEnabled: () => config.moments,
    onBulbLit: () => cabinView.lightNextBulb(),
    onMoment: (moment) => cabinView.triggerMoment(moment)
  });
  const syncAll = () => {
    config = readConfig();
    const outOfSeason = !config.yearRound && !isWinterSeason();
    isActive = config.enabled && !outOfSeason;
    if (isActive) {
      weatherEngine.start();
    } else {
      weatherEngine.stop();
    }
    const currentWeather = weatherEngine.getState();
    editorSnow.updateOptions({
      enabled: isActive && config.editorSnow,
      weather: resolveEditorWeather(currentWeather, config.intensity),
      calmWhileTyping: config.calmWhileTyping,
      reduceMotion: config.reduceMotion,
      themeKind: vscode5.window.activeColorTheme.kind
    });
    cabinView.updateRuntime({
      active: isActive,
      weather: currentWeather,
      reduceMotion: config.reduceMotion,
      moments: config.moments
    });
    statusBar.update({
      active: isActive,
      weather: currentWeather,
      outOfSeason
    });
  };
  const toggleEnabled = async () => {
    const current = vscode5.workspace.getConfiguration("flurry").get("enabled", true);
    await vscode5.workspace.getConfiguration("flurry").update("enabled", !current, vscode5.ConfigurationTarget.Global);
  };
  const unsubscribeWeather = weatherEngine.onDidChange(() => {
    syncAll();
  });
  const countdownTimer = setInterval(() => {
    syncAll();
  }, 60 * 60 * 1e3);
  syncAll();
  context.subscriptions.push(
    editorSnow,
    statusBar,
    cabinView,
    eventsTracker,
    vscode5.window.registerWebviewViewProvider(CabinViewProvider.viewType, cabinView, {
      webviewOptions: { retainContextWhenHidden: false }
    }),
    {
      dispose: () => {
        unsubscribeWeather();
        weatherEngine.stop();
        clearInterval(countdownTimer);
      }
    },
    vscode5.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("flurry") || e.affectsConfiguration("workbench.reduceMotion")) {
        syncAll();
      }
    }),
    vscode5.window.onDidChangeActiveColorTheme((theme) => {
      editorSnow.updateOptions({ themeKind: theme.kind });
    }),
    vscode5.window.onDidChangeVisibleTextEditors(() => {
      editorSnow.refreshAllEditors();
    }),
    vscode5.window.onDidChangeTextEditorVisibleRanges((event) => {
      editorSnow.handleVisibleRangesChange(event.textEditor);
    }),
    vscode5.workspace.onDidChangeTextDocument((event) => {
      if (event.contentChanges.length === 0) {
        return;
      }
      const isVisibleEditorDoc = vscode5.window.visibleTextEditors.some(
        (ed) => ed.document === event.document
      );
      if (isVisibleEditorDoc) {
        editorSnow.notifyTyping();
      }
    }),
    vscode5.commands.registerCommand("flurry.toggle", toggleEnabled),
    vscode5.commands.registerCommand(
      "flurry.setWeather",
      () => pickWeather({
        getWeather: () => weatherEngine.getState(),
        setWeather: (w) => weatherEngine.setState(w)
      })
    ),
    vscode5.commands.registerCommand(
      "flurry.menu",
      () => showFlurryMenu({
        isEnabled: () => readConfig().enabled,
        getWeather: () => weatherEngine.getState(),
        toggleEnabled,
        setWeather: (w) => weatherEngine.setState(w),
        openCabin: async () => {
          await vscode5.commands.executeCommand("flurry.cabinView.focus");
        }
      })
    )
  );
}
function deactivate() {
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  activate,
  deactivate
});
//# sourceMappingURL=extension.js.map
