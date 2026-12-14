"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WeatherEngine = exports.WEATHER_LABELS = exports.WEATHER_FLAKE_COUNTS = void 0;
exports.pickNextWeather = pickNextWeather;
exports.pickDurationMs = pickDurationMs;
exports.WEATHER_FLAKE_COUNTS = {
    clear: 0,
    flurry: 20,
    snow: 45,
    gust: 80,
};
exports.WEATHER_LABELS = {
    clear: 'Clear Night',
    flurry: 'Light Flurry',
    snow: 'Steady Snow',
    gust: 'Winter Gust',
};
const MIN_STATE_MS = 3 * 60 * 1000;
const MAX_STATE_MS = 8 * 60 * 1000;
const MIN_GUST_MS = 10 * 1000;
const MAX_GUST_MS = 20 * 1000;
const TRANSITIONS = {
    clear: ['flurry', 'snow'],
    flurry: ['clear', 'snow'],
    snow: ['clear', 'flurry', 'gust'],
    gust: ['clear', 'flurry', 'snow'],
};
/**
 * Picks the next weather state. Gust can only follow snow.
 */
function pickNextWeather(current, rng = Math.random) {
    const choices = TRANSITIONS[current];
    const raw = rng();
    const clamped = Math.min(Math.max(raw, 0), 0.999999999);
    const index = Math.floor(clamped * choices.length);
    return choices[index];
}
/**
 * Returns a random duration in ms: 3–8 min for normal states, 10–20 s for gust.
 */
function pickDurationMs(state, rng = Math.random) {
    const clamped = Math.min(Math.max(rng(), 0), 0.999999999);
    if (state === 'gust') {
        return Math.round(MIN_GUST_MS + clamped * (MAX_GUST_MS - MIN_GUST_MS));
    }
    return Math.round(MIN_STATE_MS + clamped * (MAX_STATE_MS - MIN_STATE_MS));
}
class WeatherEngine {
    rng;
    state;
    timer;
    running = false;
    listeners = new Set();
    constructor(rng = Math.random, initialState) {
        this.rng = rng;
        if (initialState) {
            this.state = initialState;
        }
        else {
            const initialPool = ['flurry', 'snow', 'clear'];
            const idx = Math.floor(Math.min(Math.max(this.rng(), 0), 0.999999999) * initialPool.length);
            this.state = initialPool[idx];
        }
    }
    getState() {
        return this.state;
    }
    onDidChange(listener) {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }
    start() {
        if (this.running) {
            return;
        }
        this.running = true;
        this.scheduleNext();
    }
    stop() {
        this.running = false;
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = undefined;
        }
    }
    setState(next) {
        const changed = this.state !== next;
        this.state = next;
        if (this.running) {
            this.scheduleNext();
        }
        if (changed) {
            this.emit();
        }
    }
    scheduleNext() {
        if (this.timer) {
            clearTimeout(this.timer);
        }
        const delay = pickDurationMs(this.state, this.rng);
        this.timer = setTimeout(() => {
            this.timer = undefined;
            if (!this.running) {
                return;
            }
            this.state = pickNextWeather(this.state, this.rng);
            this.emit();
            this.scheduleNext();
        }, delay);
    }
    emit() {
        for (const listener of this.listeners) {
            listener(this.state);
        }
    }
}
exports.WeatherEngine = WeatherEngine;
//# sourceMappingURL=weather.js.map