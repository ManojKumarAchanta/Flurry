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
exports.CodingEventsTracker = exports.MAX_BULBS = void 0;
const vscode = __importStar(require("vscode"));
const SAVE_COOLDOWN_MS = 10 * 1000;
const AURORA_COOLDOWN_MS = 5 * 60 * 1000;
const BARK_COOLDOWN_MS = 5 * 1000;
exports.MAX_BULBS = 24;
function countErrorsInList(diagnostics) {
    let count = 0;
    for (const d of diagnostics) {
        if (d.severity === vscode.DiagnosticSeverity.Error) {
            count++;
        }
    }
    return count;
}
class CodingEventsTracker {
    callbacks;
    lastSaveAt = 0;
    lastAuroraAt = 0;
    lastBarkAt = 0;
    totalErrors = 0;
    errorsByUri = new Map();
    disposables = [];
    constructor(callbacks) {
        this.callbacks = callbacks;
        for (const [uri, diagnostics] of vscode.languages.getDiagnostics()) {
            const count = countErrorsInList(diagnostics);
            if (count > 0) {
                this.errorsByUri.set(uri.toString(), count);
                this.totalErrors += count;
            }
        }
        this.disposables.push(vscode.workspace.onDidSaveTextDocument(() => {
            if (!this.callbacks.isActive()) {
                return;
            }
            const now = Date.now();
            if (now - this.lastSaveAt < SAVE_COOLDOWN_MS) {
                return;
            }
            this.lastSaveAt = now;
            this.callbacks.onBulbLit();
        }), vscode.languages.onDidChangeDiagnostics((event) => {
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
                }
                else {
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
                    this.callbacks.onMoment('aurora');
                }
            }
            else if (errorAdded && now - this.lastBarkAt >= BARK_COOLDOWN_MS) {
                this.lastBarkAt = now;
                this.callbacks.onMoment('bark');
            }
        }), vscode.tasks.onDidEndTaskProcess((event) => {
            if (!this.callbacks.isActive() || !this.callbacks.isMomentsEnabled()) {
                return;
            }
            if (event.exitCode === 0) {
                this.callbacks.onMoment('sleigh');
            }
            else if (event.exitCode !== undefined) {
                this.callbacks.onMoment('hatDrop');
            }
        }));
    }
    dispose() {
        for (const d of this.disposables) {
            d.dispose();
        }
        this.disposables.length = 0;
        this.errorsByUri.clear();
    }
}
exports.CodingEventsTracker = CodingEventsTracker;
//# sourceMappingURL=events.js.map