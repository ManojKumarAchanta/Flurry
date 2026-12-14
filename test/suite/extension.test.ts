import * as assert from 'node:assert/strict';
import * as vscode from 'vscode';

export async function runSmokeTest(): Promise<void> {
  const ext = vscode.extensions.getExtension('flurry.flurry');
  assert.ok(ext, 'Extension flurry.flurry should be present');

  const start = performance.now();
  await ext.activate();
  const elapsedMs = performance.now() - start;
  console.log(`Flurry activation time: ${elapsedMs.toFixed(2)} ms`);
  assert.ok(ext.isActive, 'Extension should be active');

  const commands = await vscode.commands.getCommands(true);
  assert.ok(commands.includes('flurry.toggle'), 'flurry.toggle should be registered');
  assert.ok(commands.includes('flurry.menu'), 'flurry.menu should be registered');
  assert.ok(commands.includes('flurry.setWeather'), 'flurry.setWeather should be registered');

  await vscode.commands.executeCommand('flurry.toggle');
  await vscode.commands.executeCommand('flurry.toggle');
}
