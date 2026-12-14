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
const node_test_1 = require("node:test");
const assert = __importStar(require("node:assert/strict"));
const weather_1 = require("../../src/weather");
(0, node_test_1.describe)('weather', () => {
    (0, node_test_1.it)('ensures gust can only follow snow', () => {
        const states = ['clear', 'flurry', 'snow', 'gust'];
        for (const current of states) {
            for (const sample of [0, 0.25, 0.5, 0.75, 0.999]) {
                const next = (0, weather_1.pickNextWeather)(current, () => sample);
                if (next === 'gust') {
                    assert.equal(current, 'snow', `gust unexpectedly followed ${current}`);
                }
                assert.notEqual(next, current);
            }
        }
    });
    (0, node_test_1.it)('respects duration bounds (3-8 min normal, 10-20 s gust)', () => {
        const normalStates = ['clear', 'flurry', 'snow'];
        for (const s of normalStates) {
            assert.equal((0, weather_1.pickDurationMs)(s, () => 0), 180_000);
            assert.equal((0, weather_1.pickDurationMs)(s, () => 0.999999999), 480_000);
        }
        assert.equal((0, weather_1.pickDurationMs)('gust', () => 0), 10_000);
        assert.equal((0, weather_1.pickDurationMs)('gust', () => 0.999999999), 20_000);
    });
    (0, node_test_1.it)('defines expected flake counts', () => {
        assert.equal(weather_1.WEATHER_FLAKE_COUNTS.clear, 0);
        assert.equal(weather_1.WEATHER_FLAKE_COUNTS.flurry, 20);
        assert.equal(weather_1.WEATHER_FLAKE_COUNTS.snow, 45);
        assert.equal(weather_1.WEATHER_FLAKE_COUNTS.gust, 80);
    });
    (0, node_test_1.it)('supports deterministic initial state and setState notifications', () => {
        const engine = new weather_1.WeatherEngine(() => 0.5, 'snow');
        assert.equal(engine.getState(), 'snow');
        const seen = [];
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
//# sourceMappingURL=weather.test.js.map