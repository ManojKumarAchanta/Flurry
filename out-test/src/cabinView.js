"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.CabinViewProvider = void 0;
const crypto = __importStar(require("crypto"));
const vscode = __importStar(require("vscode"));
const events_1 = require("./events");
const season_1 = require("./season");
const weather_1 = require("./weather");
const SCENE_STATE_KEY = 'flurry.sceneState';
class CabinViewProvider {
    extensionUri;
    globalState;
    static viewType = 'flurry.cabinView';
    view;
    sceneState;
    runtimeState;
    disposables = [];
    constructor(extensionUri, globalState, initialRuntime) {
        this.extensionUri = extensionUri;
        this.globalState = globalState;
        this.runtimeState = initialRuntime;
        const saved = this.globalState.get(SCENE_STATE_KEY);
        this.sceneState = {
            bulbs: Math.min(events_1.MAX_BULBS, Math.max(0, saved?.bulbs ?? 0)),
            snowPile: Math.min(1, Math.max(0, saved?.snowPile ?? 0.15)),
        };
    }
    resolveWebviewView(webviewView) {
        this.view = webviewView;
        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, 'media')],
        };
        webviewView.webview.html = this.buildHtml(webviewView.webview);
        webviewView.onDidChangeVisibility(() => {
            this.postMessage({
                type: 'visibility',
                visible: webviewView.visible,
            });
            if (webviewView.visible) {
                this.syncState();
            }
        }, undefined, this.disposables);
        webviewView.webview.onDidReceiveMessage((msg) => {
            if (!msg || typeof msg !== 'object') {
                return;
            }
            const message = msg;
            if (message.type === 'ready') {
                this.syncState();
            }
            else if (message.type === 'savePile' && typeof message.snowPile === 'number') {
                const clamped = Math.min(1, Math.max(0, message.snowPile));
                this.sceneState.snowPile = clamped;
                void this.globalState.update(SCENE_STATE_KEY, this.sceneState);
            }
        }, undefined, this.disposables);
        webviewView.onDidDispose(() => {
            if (this.view === webviewView) {
                this.view = undefined;
            }
        }, undefined, this.disposables);
    }
    updateRuntime(next) {
        this.runtimeState = next;
        this.syncState();
    }
    lightNextBulb() {
        if (this.sceneState.bulbs >= events_1.MAX_BULBS) {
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
        this.postMessage({ type: 'moment', moment });
    }
    dispose() {
        for (const d of this.disposables) {
            d.dispose();
        }
        this.disposables.length = 0;
        this.view = undefined;
    }
    syncState() {
        if (!this.view) {
            return;
        }
        const countdown = (0, season_1.formatCountdown)();
        this.postMessage({
            type: 'state',
            active: this.runtimeState.active,
            weather: this.runtimeState.weather,
            weatherLabel: weather_1.WEATHER_LABELS[this.runtimeState.weather],
            reduceMotion: this.runtimeState.reduceMotion,
            bulbs: this.sceneState.bulbs,
            maxBulbs: events_1.MAX_BULBS,
            snowPile: this.sceneState.snowPile,
            countdownText: countdown.long,
            visible: this.view.visible,
        });
    }
    postMessage(payload) {
        if (this.view) {
            void this.view.webview.postMessage(payload);
        }
    }
    buildHtml(webview) {
        const nonce = crypto.randomBytes(16).toString('base64');
        const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'media', 'cabin.css'));
        const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'media', 'cabin.js'));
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
}
exports.CabinViewProvider = CabinViewProvider;
//# sourceMappingURL=cabinView.js.map