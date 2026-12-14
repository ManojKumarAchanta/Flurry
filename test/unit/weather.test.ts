import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  pickDurationMs,
  pickNextWeather,
  WEATHER_FLAKE_COUNTS,
  WeatherEngine,
  WeatherState,
} from '../../src/weather';

describe('weather', () => {
  it('ensures gust can only follow snow', () => {
    const states: WeatherState[] = ['clear', 'flurry', 'snow', 'gust'];
    for (const current of states) {
      for (const sample of [0, 0.25, 0.5, 0.75, 0.999]) {
        const next = pickNextWeather(current, () => sample);
        if (next === 'gust') {
          assert.equal(current, 'snow', `gust unexpectedly followed ${current}`);
        }
        assert.notEqual(next, current);
      }
    }
  });

  it('respects duration bounds (3-8 min normal, 10-20 s gust)', () => {
    const normalStates: WeatherState[] = ['clear', 'flurry', 'snow'];
    for (const s of normalStates) {
      assert.equal(pickDurationMs(s, () => 0), 180_000);
      assert.equal(pickDurationMs(s, () => 0.999999999), 480_000);
    }
    assert.equal(pickDurationMs('gust', () => 0), 10_000);
    assert.equal(pickDurationMs('gust', () => 0.999999999), 20_000);
  });

  it('defines expected flake counts', () => {
    assert.equal(WEATHER_FLAKE_COUNTS.clear, 0);
    assert.equal(WEATHER_FLAKE_COUNTS.flurry, 20);
    assert.equal(WEATHER_FLAKE_COUNTS.snow, 45);
    assert.equal(WEATHER_FLAKE_COUNTS.gust, 80);
  });

  it('supports deterministic initial state and setState notifications', () => {
    const engine = new WeatherEngine(() => 0.5, 'snow');
    assert.equal(engine.getState(), 'snow');

    const seen: WeatherState[] = [];
    const unsub = engine.onDidChange((s) => seen.push(s));
    engine.setState('gust');
    engine.setState('gust'); // no duplicate emit
    engine.setState('clear');
    unsub();
    engine.setState('flurry'); // after unsub

    assert.deepEqual(seen, ['gust', 'clear']);
    engine.stop();
  });
});
