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
exports.FlurryStatusBar = void 0;
exports.showFlurryMenu = showFlurryMenu;
exports.pickWeather = pickWeather;
const vscode = __importStar(require("vscode"));
const season_1 = require("./season");
const weather_1 = require("./weather");
class FlurryStatusBar {
    item;
    constructor() {
        this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
        this.item.command = 'flurry.menu';
        this.item.show();
    }
    update(state) {
        const countdown = (0, season_1.formatCountdown)();
        if (!state.active) {
            this.item.text = '❄ Off';
            this.item.tooltip = state.outOfSeason
                ? `Flurry is paused outside Dec 1–Jan 6 (${countdown.long}). Click for options.`
                : `Flurry is paused (${countdown.long}). Click to enable.`;
            return;
        }
        this.item.text = `❄ ${countdown.short}`;
        this.item.tooltip = `${countdown.long} · ${weather_1.WEATHER_LABELS[state.weather]}`;
    }
    dispose() {
        this.item.dispose();
    }
}
exports.FlurryStatusBar = FlurryStatusBar;
async function showFlurryMenu(actions) {
    const enabled = actions.isEnabled();
    const currentWeather = actions.getWeather();
    const items = [
        {
            label: enabled ? '$(eye-closed) Disable Flurry' : '$(eye) Enable Flurry',
            description: enabled ? 'Turn off snow and winter effects' : 'Turn on snow and winter effects',
            action: () => actions.toggleEnabled(),
        },
        {
            label: '$(cloud) Change Weather',
            description: `Current: ${weather_1.WEATHER_LABELS[currentWeather]}`,
            action: async () => {
                await pickWeather(actions);
            },
        },
        {
            label: '$(home) Open Cabin View',
            description: 'Cozy winter cabin sidebar',
            action: () => actions.openCabin(),
        },
        {
            label: '$(gear) Flurry Settings',
            description: 'Configure intensity, calm while typing, season',
            action: async () => {
                await vscode.commands.executeCommand('workbench.action.openSettings', 'flurry');
            },
        },
    ];
    const picked = await vscode.window.showQuickPick(items, {
        placeHolder: 'Flurry — Winter Night Controls',
    });
    if (picked) {
        await picked.action();
    }
}
async function pickWeather(actions) {
    const current = actions.getWeather();
    const states = ['clear', 'flurry', 'snow', 'gust'];
    const picked = await vscode.window.showQuickPick(states.map((s) => ({
        label: weather_1.WEATHER_LABELS[s],
        description: s === current ? 'Current' : undefined,
        state: s,
    })), { placeHolder: 'Select Flurry weather' });
    if (picked) {
        actions.setWeather(picked.state);
    }
}
//# sourceMappingURL=statusBar.js.map