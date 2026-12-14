import * as vscode from 'vscode';
import { formatCountdown } from './season';
import { WEATHER_LABELS, WeatherState } from './weather';

export interface StatusBarState {
  active: boolean;
  weather: WeatherState;
  outOfSeason: boolean;
}

export class FlurryStatusBar implements vscode.Disposable {
  private readonly item: vscode.StatusBarItem;

  constructor() {
    this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    this.item.command = 'flurry.menu';
    this.item.show();
  }

  update(state: StatusBarState): void {
    const countdown = formatCountdown();
    if (!state.active) {
      this.item.text = '❄ Off';
      this.item.tooltip = state.outOfSeason
        ? `Flurry is paused outside Dec 1–Jan 6 (${countdown.long}). Click for options.`
        : `Flurry is paused (${countdown.long}). Click to enable.`;
      return;
    }

    this.item.text = `❄ ${countdown.short}`;
    this.item.tooltip = `${countdown.long} · ${WEATHER_LABELS[state.weather]}`;
  }

  dispose(): void {
    this.item.dispose();
  }
}

export interface MenuActions {
  isEnabled: () => boolean;
  getWeather: () => WeatherState;
  toggleEnabled: () => Promise<void>;
  setWeather: (weather: WeatherState) => void;
  openCabin: () => Promise<void>;
}

export async function showFlurryMenu(actions: MenuActions): Promise<void> {
  const enabled = actions.isEnabled();
  const currentWeather = actions.getWeather();

  interface MenuItem extends vscode.QuickPickItem {
    action: () => Promise<void> | void;
  }

  const items: MenuItem[] = [
    {
      label: enabled ? '$(eye-closed) Disable Flurry' : '$(eye) Enable Flurry',
      description: enabled ? 'Turn off snow and winter effects' : 'Turn on snow and winter effects',
      action: () => actions.toggleEnabled(),
    },
    {
      label: '$(cloud) Change Weather',
      description: `Current: ${WEATHER_LABELS[currentWeather]}`,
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

export async function pickWeather(actions: Pick<MenuActions, 'getWeather' | 'setWeather'>): Promise<void> {
  const current = actions.getWeather();
  const states: WeatherState[] = ['clear', 'flurry', 'snow', 'gust'];
  const picked = await vscode.window.showQuickPick(
    states.map((s) => ({
      label: WEATHER_LABELS[s],
      description: s === current ? 'Current' : undefined,
      state: s,
    })),
    { placeHolder: 'Select Flurry weather' }
  );
  if (picked) {
    actions.setWeather(picked.state);
  }
}
