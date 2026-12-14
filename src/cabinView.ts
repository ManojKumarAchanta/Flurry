import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { MAX_BULBS, MomentType } from './events';
import { formatCountdown } from './season';
import { WEATHER_LABELS, WeatherState } from './weather';

const SCENE_STATE_KEY = 'flurry.sceneState';

export interface PersistedSceneState {
  bulbs: number;
  snowPile: number;
}

export interface CabinRuntimeState {
  active: boolean;
  weather: WeatherState;
  reduceMotion: boolean;
  moments: boolean;
}

export class CabinViewProvider implements vscode.WebviewViewProvider, vscode.Disposable {
  public static readonly viewType = 'flurry.cabinView';

  private view: vscode.WebviewView | undefined;
  private sceneState: PersistedSceneState;
  private runtimeState: CabinRuntimeState;
  private readonly disposables: vscode.Disposable[] = [];

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly globalState: vscode.Memento,
    initialRuntime: CabinRuntimeState
  ) {
    this.runtimeState = initialRuntime;
    const saved = this.globalState.get<Partial<PersistedSceneState>>(SCENE_STATE_KEY);
    this.sceneState = {
      bulbs: Math.min(MAX_BULBS, Math.max(0, saved?.bulbs ?? 0)),
      snowPile: Math.min(1, Math.max(0, saved?.snowPile ?? 0.15)),
    };
  }

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, 'media')],
    };

    webviewView.webview.html = this.buildHtml(webviewView.webview);

    webviewView.onDidChangeVisibility(
      () => {
        this.postMessage({
          type: 'visibility',
          visible: webviewView.visible,
        });
        if (webviewView.visible) {
          this.syncState();
        }
      },
      undefined,
      this.disposables
    );

    webviewView.webview.onDidReceiveMessage(
      (msg: unknown) => {
        if (!msg || typeof msg !== 'object') {
          return;
        }
        const message = msg as { type?: string; snowPile?: number };
        if (message.type === 'ready') {
          this.syncState();
        } else if (message.type === 'savePile' && typeof message.snowPile === 'number') {
          const clamped = Math.min(1, Math.max(0, message.snowPile));
          this.sceneState.snowPile = clamped;
          void this.globalState.update(SCENE_STATE_KEY, this.sceneState);
        }
      },
      undefined,
      this.disposables
    );

    webviewView.onDidDispose(
      () => {
        if (this.view === webviewView) {
          this.view = undefined;
        }
      },
      undefined,
      this.disposables
    );
  }

  updateRuntime(next: CabinRuntimeState): void {
    this.runtimeState = next;
    this.syncState();
  }

  lightNextBulb(): void {
    if (this.sceneState.bulbs >= MAX_BULBS) {
      return;
    }
    this.sceneState.bulbs += 1;
    void this.globalState.update(SCENE_STATE_KEY, this.sceneState);
    this.syncState();
  }

  triggerMoment(moment: MomentType): void {
    if (!this.runtimeState.active || !this.runtimeState.moments) {
      return;
    }
    this.postMessage({ type: 'moment', moment });
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
    this.view = undefined;
  }

  private syncState(): void {
    if (!this.view) {
      return;
    }
    const countdown = formatCountdown();
    this.postMessage({
      type: 'state',
      active: this.runtimeState.active,
      weather: this.runtimeState.weather,
      weatherLabel: WEATHER_LABELS[this.runtimeState.weather],
      reduceMotion: this.runtimeState.reduceMotion,
      bulbs: this.sceneState.bulbs,
      maxBulbs: MAX_BULBS,
      snowPile: this.sceneState.snowPile,
      countdownText: countdown.long,
      visible: this.view.visible,
    });
  }

  private postMessage(payload: Record<string, unknown>): void {
    if (this.view) {
      void this.view.webview.postMessage(payload);
    }
  }

  private buildHtml(webview: vscode.Webview): string {
    const nonce = crypto.randomBytes(16).toString('base64');
    const styleUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.extensionUri, 'media', 'cabin.css')
    );
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.extensionUri, 'media', 'cabin.js')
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
}
