import * as vscode from 'vscode';
import { CabinViewProvider } from './cabinView';
import { EditorSnowController } from './editorSnow';
import { CodingEventsTracker } from './events';
import { isWinterSeason } from './season';
import { FlurryStatusBar, pickWeather, showFlurryMenu } from './statusBar';
import { WeatherEngine, WeatherState } from './weather';

type IntensitySetting = 'auto' | 'light' | 'medium' | 'heavy';

interface FlurryConfig {
  enabled: boolean;
  editorSnow: boolean;
  intensity: IntensitySetting;
  calmWhileTyping: boolean;
  moments: boolean;
  yearRound: boolean;
  reduceMotion: boolean;
}

function readConfig(): FlurryConfig {
  const cfg = vscode.workspace.getConfiguration('flurry');
  const wb = vscode.workspace.getConfiguration('workbench');
  return {
    enabled: cfg.get<boolean>('enabled', true),
    editorSnow: cfg.get<boolean>('editorSnow', true),
    intensity: cfg.get<IntensitySetting>('intensity', 'auto'),
    calmWhileTyping: cfg.get<boolean>('calmWhileTyping', true),
    moments: cfg.get<boolean>('moments', true),
    yearRound: cfg.get<boolean>('yearRound', false),
    reduceMotion: wb.get<string>('reduceMotion', 'off') === 'on',
  };
}

function resolveEditorWeather(weather: WeatherState, intensity: IntensitySetting): WeatherState {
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

export function activate(context: vscode.ExtensionContext): void {
  const weatherEngine = new WeatherEngine();
  let config = readConfig();

  const editorSnow = new EditorSnowController({
    enabled: false,
    weather: weatherEngine.getState(),
    calmWhileTyping: config.calmWhileTyping,
    reduceMotion: config.reduceMotion,
    themeKind: vscode.window.activeColorTheme.kind,
  });

  const statusBar = new FlurryStatusBar();
  let isActive = false;

  const cabinView = new CabinViewProvider(context.extensionUri, context.globalState, {
    active: false,
    weather: weatherEngine.getState(),
    reduceMotion: config.reduceMotion,
    moments: config.moments,
  });

  const eventsTracker = new CodingEventsTracker({
    isActive: () => isActive,
    isMomentsEnabled: () => config.moments,
    onBulbLit: () => cabinView.lightNextBulb(),
    onMoment: (moment) => cabinView.triggerMoment(moment),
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
    const current = vscode.workspace.getConfiguration('flurry').get<boolean>('enabled', true);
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

  context.subscriptions.push(
    editorSnow,
    statusBar,
    cabinView,
    eventsTracker,
    vscode.window.registerWebviewViewProvider(CabinViewProvider.viewType, cabinView, {
      webviewOptions: { retainContextWhenHidden: false },
    }),
    {
      dispose: () => {
        unsubscribeWeather();
        weatherEngine.stop();
        clearInterval(countdownTimer);
      },
    },
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('flurry') || e.affectsConfiguration('workbench.reduceMotion')) {
        syncAll();
      }
    }),
    vscode.window.onDidChangeActiveColorTheme((theme) => {
      editorSnow.updateOptions({ themeKind: theme.kind });
    }),
    vscode.window.onDidChangeVisibleTextEditors(() => {
      editorSnow.refreshAllEditors();
    }),
    vscode.window.onDidChangeTextEditorVisibleRanges((event) => {
      editorSnow.handleVisibleRangesChange(event.textEditor);
    }),
    vscode.workspace.onDidChangeTextDocument((event) => {
      if (event.contentChanges.length === 0) {
        return;
      }
      const isVisibleEditorDoc = vscode.window.visibleTextEditors.some(
        (ed) => ed.document === event.document
      );
      if (isVisibleEditorDoc) {
        editorSnow.notifyTyping();
      }
    }),
    vscode.commands.registerCommand('flurry.toggle', toggleEnabled),
    vscode.commands.registerCommand('flurry.setWeather', () =>
      pickWeather({
        getWeather: () => weatherEngine.getState(),
        setWeather: (w) => weatherEngine.setState(w),
      })
    ),
    vscode.commands.registerCommand('flurry.menu', () =>
      showFlurryMenu({
        isEnabled: () => readConfig().enabled,
        getWeather: () => weatherEngine.getState(),
        toggleEnabled,
        setWeather: (w) => weatherEngine.setState(w),
        openCabin: async () => {
          await vscode.commands.executeCommand('flurry.cabinView.focus');
        },
      })
    )
  );
}

export function deactivate(): void {
  // All resources are disposed via context.subscriptions
}
