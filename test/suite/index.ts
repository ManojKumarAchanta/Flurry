import { runSmokeTest } from './extension.test';

export async function run(): Promise<void> {
  await runSmokeTest();
  console.log('Flurry Electron smoke test passed.');
}
