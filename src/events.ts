import * as vscode from 'vscode';

export type MomentType = 'aurora' | 'sleigh' | 'hatDrop' | 'bark';

const SAVE_COOLDOWN_MS = 10 * 1000;
const AURORA_COOLDOWN_MS = 5 * 60 * 1000;
const BARK_COOLDOWN_MS = 5 * 1000;
export const MAX_BULBS = 24;

export interface EventsCallbacks {
  isActive: () => boolean;
  isMomentsEnabled: () => boolean;
  onBulbLit: () => void;
  onMoment: (moment: MomentType) => void;
}

function countErrorsInList(diagnostics: readonly vscode.Diagnostic[]): number {
  let count = 0;
  for (const d of diagnostics) {
    if (d.severity === vscode.DiagnosticSeverity.Error) {
      count++;
    }
  }
  return count;
}

export class CodingEventsTracker implements vscode.Disposable {
  private lastSaveAt = 0;
  private lastAuroraAt = 0;
  private lastBarkAt = 0;
  private totalErrors = 0;
  private readonly errorsByUri = new Map<string, number>();
  private readonly disposables: vscode.Disposable[] = [];

  constructor(private readonly callbacks: EventsCallbacks) {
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
            this.callbacks.onMoment('aurora');
          }
        } else if (errorAdded && now - this.lastBarkAt >= BARK_COOLDOWN_MS) {
          this.lastBarkAt = now;
          this.callbacks.onMoment('bark');
        }
      }),

      vscode.tasks.onDidEndTaskProcess((event) => {
        if (!this.callbacks.isActive() || !this.callbacks.isMomentsEnabled()) {
          return;
        }
        if (event.exitCode === 0) {
          this.callbacks.onMoment('sleigh');
        } else if (event.exitCode !== undefined) {
          this.callbacks.onMoment('hatDrop');
        }
      })
    );
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
    this.errorsByUri.clear();
  }
}
