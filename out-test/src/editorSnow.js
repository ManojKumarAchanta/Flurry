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
exports.EditorSnowController = void 0;
const vscode = __importStar(require("vscode"));
const weather_1 = require("./weather");
const TILE_SIZE = 420;
function createSeededRng(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
}
function buildSnowSvgDataUri(level, isLightTheme) {
    const count = weather_1.WEATHER_FLAKE_COUNTS[level];
    const color = isLightTheme ? '#5c7a99' : '#ffffff';
    const rng = createSeededRng(count * 7919 + (isLightTheme ? 1 : 0));
    const minDur = level === 'gust' ? 3.5 : level === 'snow' ? 7.0 : 9.0;
    const maxDur = level === 'gust' ? 6.5 : level === 'snow' ? 13.5 : 16.0;
    const driftX = level === 'gust' ? 36 : 12;
    const circles = [];
    for (let i = 0; i < count; i++) {
        const x = Math.round(rng() * (TILE_SIZE - 16) + 8);
        const r = Number((1.1 + rng() * 1.5).toFixed(2));
        const opacity = Number((0.18 + rng() * 0.30).toFixed(2)); // <= 0.48 (<= 0.5)
        const dur = Number((minDur + rng() * (maxDur - minDur)).toFixed(2));
        const delay = Number((-rng() * dur).toFixed(2));
        const anim = i % 2 === 0 ? 'fallRight' : 'fallLeft';
        circles.push(`<circle cx="${x}" cy="0" r="${r}" fill="${color}" fill-opacity="${opacity}" style="animation:${anim} ${dur}s linear ${delay}s infinite"/>`);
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
function createDecorationForLevel(level, isLightTheme) {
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
class EditorSnowController {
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
        if (next.themeKind !== undefined && next.themeKind !== prevTheme) {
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
            this.calmTimer = undefined;
            this.isTypingCalm = false;
            this.refreshAllEditors();
        }, 5000);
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
            this.scrollThrottleTimer = undefined;
            this.applyToEditor(editor);
        }, 120);
    }
    refreshAllEditors() {
        if (this.disposed) {
            return;
        }
        for (const editor of vscode.window.visibleTextEditors) {
            this.applyToEditor(editor);
        }
    }
    clearAll() {
        for (const editor of vscode.window.visibleTextEditors) {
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
            this.scrollThrottleTimer = undefined;
        }
        this.clearAll();
        this.disposeDecorations();
    }
    syncThemeKind(kind) {
        const nextHighContrast = kind === vscode.ColorThemeKind.HighContrast ||
            kind === vscode.ColorThemeKind.HighContrastLight;
        const nextLight = kind === vscode.ColorThemeKind.Light ||
            kind === vscode.ColorThemeKind.HighContrastLight;
        if (nextHighContrast !== this.isHighContrast || nextLight !== this.isLightTheme) {
            this.clearAll();
            this.disposeDecorations();
            this.isHighContrast = nextHighContrast;
            this.isLightTheme = nextLight;
        }
    }
    shouldShowSnow() {
        return (this.options.enabled &&
            !this.options.reduceMotion &&
            !this.isHighContrast &&
            !this.isTypingCalm &&
            this.options.weather !== 'clear');
    }
    applyToEditor(editor) {
        if (!this.shouldShowSnow() || this.options.weather === 'clear') {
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
                editor.setDecorations(dec, [new vscode.Range(line, 0, line, 0)]);
            }
            else {
                editor.setDecorations(dec, []);
            }
        }
        if (firstRange) {
            const line = firstRange.start.line;
            editor.setDecorations(activeDec, [new vscode.Range(line, 0, line, 0)]);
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
            this.calmTimer = undefined;
        }
    }
}
exports.EditorSnowController = EditorSnowController;
//# sourceMappingURL=editorSnow.js.map