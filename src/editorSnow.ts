import * as vscode from 'vscode';
import { WEATHER_FLAKE_COUNTS, WeatherState } from './weather';

type SnowLevel = Exclude<WeatherState, 'clear'>;

const TILE_SIZE = 420;

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildSnowSvgDataUri(level: SnowLevel, isLightTheme: boolean): string {
  const count = WEATHER_FLAKE_COUNTS[level];
  const color = isLightTheme ? '#5c7a99' : '#ffffff';
  const rng = createSeededRng(count * 7919 + (isLightTheme ? 1 : 0));

  const minDur = level === 'gust' ? 3.5 : level === 'snow' ? 7.0 : 9.0;
  const maxDur = level === 'gust' ? 6.5 : level === 'snow' ? 13.5 : 16.0;
  const driftX = level === 'gust' ? 36 : 12;

  const circles: string[] = [];
  for (let i = 0; i < count; i++) {
    const x = Math.round(rng() * (TILE_SIZE - 16) + 8);
    const r = Number((1.1 + rng() * 1.5).toFixed(2));
    const opacity = Number((0.18 + rng() * 0.30).toFixed(2)); // <= 0.48 (<= 0.5)
    const dur = Number((minDur + rng() * (maxDur - minDur)).toFixed(2));
    const delay = Number((-rng() * dur).toFixed(2));
    const anim = i % 2 === 0 ? 'fallRight' : 'fallLeft';
    circles.push(
      `<circle cx="${x}" cy="0" r="${r}" fill="${color}" fill-opacity="${opacity}" style="animation:${anim} ${dur}s linear ${delay}s infinite"/>`
    );
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE_SIZE}" height="${TILE_SIZE}" viewBox="0 0 ${TILE_SIZE} ${TILE_SIZE}">`,
    '<style>',
    `@keyframes fallRight{0%{transform:translate3d(0,-12px,0)}50%{transform:translate3d(${driftX}px,${TILE_SIZE / 2}px,0)}100%{transform:translate3d(${Math.round(-driftX / 2)}px,${TILE_SIZE + 12}px,0)}}`,
    `@keyframes fallLeft{0%{transform:translate3d(0,-12px,0)}50%{transform:translate3d(-${driftX}px,${TILE_SIZE / 2}px,0)}100%{transform:translate3d(${Math.round(driftX / 2)}px,${TILE_SIZE + 12}px,0)}}`,
    '@media(prefers-reduced-motion:reduce){circle{animation:none!important}}',
    '</style>',
    circles.join(''),
    '</svg>',
  ].join('');

  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function createDecorationForLevel(
  level: SnowLevel,
  isLightTheme: boolean
): vscode.TextEditorDecorationType {
  const dataUri = buildSnowSvgDataUri(level, isLightTheme);
  const injectedCss = [
    'none',
    'position: absolute',
    'left: 0',
    'top: 0',
    'width: 100vw',
    'height: 100vh',
    'pointer-events: none',
    'z-index: 10',
    `background-image: url("${dataUri}")`,
    'background-repeat: repeat',
  ].join('; ');

  return vscode.window.createTextEditorDecorationType({
    before: {
      contentText: '',
      textDecoration: injectedCss,
    },
  });
}

export interface EditorSnowOptions {
  enabled: boolean;
  weather: WeatherState;
  calmWhileTyping: boolean;
  reduceMotion: boolean;
  themeKind: vscode.ColorThemeKind;
}

export class EditorSnowController implements vscode.Disposable {
  private decorations: Partial<Record<SnowLevel, vscode.TextEditorDecorationType>> = {};
  private isLightTheme = false;
  private isHighContrast = false;
  private options: EditorSnowOptions;
  private isTypingCalm = false;
  private calmTimer: ReturnType<typeof setTimeout> | undefined;
  private scrollThrottleTimer: ReturnType<typeof setTimeout> | undefined;
  private disposed = false;

  constructor(initial: EditorSnowOptions) {
    this.options = initial;
    this.syncThemeKind(initial.themeKind);
  }

  updateOptions(next: Partial<EditorSnowOptions>): void {
    if (this.disposed) {
      return;
    }
    const prevTheme = this.options.themeKind;
    this.options = { ...this.options, ...next };

    if (next.themeKind !== undefined && next.themeKind !== prevTheme) {
      this.syncThemeKind(next.themeKind);
    }

    if (!this.options.calmWhileTyping && this.isTypingCalm) {
      this.clearCalmTimer();
      this.isTypingCalm = false;
    }

    this.refreshAllEditors();
  }

  notifyTyping(): void {
    if (this.disposed || !this.options.enabled || !this.options.calmWhileTyping) {
      return;
    }
    const wasCalm = this.isTypingCalm;
    this.isTypingCalm = true;
    this.clearCalmTimer();
    this.calmTimer = setTimeout(() => {
      this.calmTimer = undefined;
      this.isTypingCalm = false;
      this.refreshAllEditors();
    }, 5000);

    if (!wasCalm) {
      this.refreshAllEditors();
    }
  }

  handleVisibleRangesChange(editor: vscode.TextEditor): void {
    if (this.disposed || !this.shouldShowSnow()) {
      return;
    }
    if (this.scrollThrottleTimer) {
      return;
    }
    this.scrollThrottleTimer = setTimeout(() => {
      this.scrollThrottleTimer = undefined;
      this.applyToEditor(editor);
    }, 120);
  }

  refreshAllEditors(): void {
    if (this.disposed) {
      return;
    }
    for (const editor of vscode.window.visibleTextEditors) {
      this.applyToEditor(editor);
    }
  }

  clearAll(): void {
    for (const editor of vscode.window.visibleTextEditors) {
      for (const dec of Object.values(this.decorations)) {
        if (dec) {
          editor.setDecorations(dec, []);
        }
      }
    }
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.clearCalmTimer();
    if (this.scrollThrottleTimer) {
      clearTimeout(this.scrollThrottleTimer);
      this.scrollThrottleTimer = undefined;
    }
    this.clearAll();
    this.disposeDecorations();
  }

  private syncThemeKind(kind: vscode.ColorThemeKind): void {
    const nextHighContrast =
      kind === vscode.ColorThemeKind.HighContrast ||
      kind === vscode.ColorThemeKind.HighContrastLight;
    const nextLight =
      kind === vscode.ColorThemeKind.Light ||
      kind === vscode.ColorThemeKind.HighContrastLight;

    if (nextHighContrast !== this.isHighContrast || nextLight !== this.isLightTheme) {
      this.clearAll();
      this.disposeDecorations();
      this.isHighContrast = nextHighContrast;
      this.isLightTheme = nextLight;
    }
  }

  private shouldShowSnow(): boolean {
    return (
      this.options.enabled &&
      !this.options.reduceMotion &&
      !this.isHighContrast &&
      !this.isTypingCalm &&
      this.options.weather !== 'clear'
    );
  }

  private applyToEditor(editor: vscode.TextEditor): void {
    if (!this.shouldShowSnow() || this.options.weather === 'clear') {
      for (const dec of Object.values(this.decorations)) {
        if (dec) {
          editor.setDecorations(dec, []);
        }
      }
      return;
    }

    const activeLevel: SnowLevel = this.options.weather;
    const activeDec = this.getOrCreateDecoration(activeLevel);
    const firstRange = editor.visibleRanges[0];

    for (const [level, dec] of Object.entries(this.decorations) as [
      SnowLevel,
      vscode.TextEditorDecorationType | undefined,
    ][]) {
      if (!dec) {
        continue;
      }
      if (level === activeLevel && firstRange) {
        const line = firstRange.start.line;
        editor.setDecorations(dec, [new vscode.Range(line, 0, line, 0)]);
      } else {
        editor.setDecorations(dec, []);
      }
    }

    if (firstRange) {
      const line = firstRange.start.line;
      editor.setDecorations(activeDec, [new vscode.Range(line, 0, line, 0)]);
    }
  }

  private getOrCreateDecoration(level: SnowLevel): vscode.TextEditorDecorationType {
    let dec = this.decorations[level];
    if (!dec) {
      dec = createDecorationForLevel(level, this.isLightTheme);
      this.decorations[level] = dec;
    }
    return dec;
  }

  private disposeDecorations(): void {
    for (const dec of Object.values(this.decorations)) {
      dec?.dispose();
    }
    this.decorations = {};
  }

  private clearCalmTimer(): void {
    if (this.calmTimer) {
      clearTimeout(this.calmTimer);
      this.calmTimer = undefined;
    }
  }
}
