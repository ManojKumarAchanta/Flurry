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
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const cabinView_1 = require("./cabinView");
const editorSnow_1 = require("./editorSnow");
const events_1 = require("./events");
const season_1 = require("./season");
const statusBar_1 = require("./statusBar");
const weather_1 = require("./weather");
function readConfig() {
    const cfg = vscode.workspace.getConfiguration('flurry');
    const wb = vscode.workspace.getConfiguration('workbench');
    return {
        enabled: cfg.get('enabled', true),
        editorSnow: cfg.get('editorSnow', true),
        intensity: cfg.get('intensity', 'auto'),
        calmWhileTyping: cfg.get('calmWhileTyping', true),
        moments: cfg.get('moments', true),
        yearRound: cfg.get('yearRound', false),
        reduceMotion: wb.get('reduceMotion', 'off') === 'on',
    };
}
function resolveEditorWeather(weather, intensity) {
    switch (intensity) {
        case 'light':
            return 'flurry';
        case 'medium':
            return 'snow';
        case 'heavy':
            return 'gust';
        case 'auto':
        default:
            return weather;
    }
}
function activate(context) {
    const weatherEngine = new weather_1.WeatherEngine();
    let config = readConfig();
    const editorSnow = new editorSnow_1.EditorSnowController({
        enabled: false,
        weather: weatherEngine.getState(),
        calmWhileTyping: config.calmWhileTyping,
        reduceMotion: config.reduceMotion,
        themeKind: vscode.window.activeColorTheme.kind,
    });
    const statusBar = new statusBar_1.FlurryStatusBar();
    let isActive = false;
    const cabinView = new cabinView_1.CabinViewProvider(context.extensionUri, context.globalState, {
        active: false,
        weather: weatherEngine.getState(),
        reduceMotion: config.reduceMotion,
        moments: config.moments,
    });
    const eventsTracker = new events_1.CodingEventsTracker({
        isActive: () => isActive,
        isMomentsEnabled: () => config.moments,
        onBulbLit: () => cabinView.lightNextBulb(),
        onMoment: (moment) => cabinView.triggerMoment(moment),
    });
    const syncAll = () => {
        config = readConfig();
        const outOfSeason = !config.yearRound && !(0, season_1.isWinterSeason)();
        isActive = config.enabled && !outOfSeason;
        if (isActive) {
            weatherEngine.start();
        }
        else {
            weatherEngine.stop();
        }
        const currentWeather = weatherEngine.getState();
        editorSnow.updateOptions({
            enabled: isActive && config.editorSnow,
            weather: resolveEditorWeather(currentWeather, config.intensity),
            calmWhileTyping: config.calmWhileTyping,
            reduceMotion: config.reduceMotion,
            themeKind: vscode.window.activeColorTheme.kind,
        });
        cabinView.updateRuntime({
            active: isActive,
            weather: currentWeather,
            reduceMotion: config.reduceMotion,
            moments: config.moments,
        });
        statusBar.update({
            active: isActive,
            weather: currentWeather,
            outOfSeason,
        });
    };
    const toggleEnabled = async () => {
        const current = vscode.workspace.getConfiguration('flurry').get('enabled', true);
        await vscode.workspace
            .getConfiguration('flurry')
            .update('enabled', !current, vscode.ConfigurationTarget.Global);
    };
    const unsubscribeWeather = weatherEngine.onDidChange(() => {
        syncAll();
    });
    // Refresh countdown once per hour so midnight transitions update the status bar
    const countdownTimer = setInterval(() => {
        syncAll();
    }, 60 * 60 * 1000);
    syncAll();
    context.subscriptions.push(editorSnow, statusBar, cabinView, eventsTracker, vscode.window.registerWebviewViewProvider(cabinView_1.CabinViewProvider.viewType, cabinView, {
        webviewOptions: { retainContextWhenHidden: false },
    }), {
        dispose: () => {
            unsubscribeWeather();
            weatherEngine.stop();
            clearInterval(countdownTimer);
        },
    }, vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('flurry') || e.affectsConfiguration('workbench.reduceMotion')) {
            syncAll();
        }
    }), vscode.window.onDidChangeActiveColorTheme((theme) => {
        editorSnow.updateOptions({ themeKind: theme.kind });
    }), vscode.window.onDidChangeVisibleTextEditors(() => {
        editorSnow.refreshAllEditors();
    }), vscode.window.onDidChangeTextEditorVisibleRanges((event) => {
        editorSnow.handleVisibleRangesChange(event.textEditor);
    }), vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.contentChanges.length === 0) {
            return;
        }
        const isVisibleEditorDoc = vscode.window.visibleTextEditors.some((ed) => ed.document === event.document);
        if (isVisibleEditorDoc) {
            editorSnow.notifyTyping();
        }
    }), vscode.commands.registerCommand('flurry.toggle', toggleEnabled), vscode.commands.registerCommand('flurry.setWeather', () => (0, statusBar_1.pickWeather)({
        getWeather: () => weatherEngine.getState(),
        setWeather: (w) => weatherEngine.setState(w),
    })), vscode.commands.registerCommand('flurry.menu', () => (0, statusBar_1.showFlurryMenu)({
        isEnabled: () => readConfig().enabled,
        getWeather: () => weatherEngine.getState(),
        toggleEnabled,
        setWeather: (w) => weatherEngine.setState(w),
        openCabin: async () => {
            await vscode.commands.executeCommand('flurry.cabinView.focus');
        },
    })));
}
function deactivate() {
    // All resources are disposed via context.subscriptions
}
//# sourceMappingURL=extension.js.map