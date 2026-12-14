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
const season_1 = require("../../src/season");
(0, node_test_1.describe)('season', () => {
    (0, node_test_1.it)('is active from December 1 through January 6', () => {
        assert.equal((0, season_1.isWinterSeason)(new Date(2026, 10, 30)), false);
        assert.equal((0, season_1.isWinterSeason)(new Date(2026, 11, 1)), true);
        assert.equal((0, season_1.isWinterSeason)(new Date(2026, 11, 25)), true);
        assert.equal((0, season_1.isWinterSeason)(new Date(2026, 11, 31)), true);
        assert.equal((0, season_1.isWinterSeason)(new Date(2027, 0, 1)), true);
        assert.equal((0, season_1.isWinterSeason)(new Date(2027, 0, 6)), true);
        assert.equal((0, season_1.isWinterSeason)(new Date(2027, 0, 7)), false);
        assert.equal((0, season_1.isWinterSeason)(new Date(2026, 6, 4)), false);
    });
    (0, node_test_1.it)('calculates local days until December 25', () => {
        assert.equal((0, season_1.daysUntilChristmas)(new Date(2026, 11, 14, 23, 59)), 11);
        assert.equal((0, season_1.daysUntilChristmas)(new Date(2026, 11, 24, 12, 0)), 1);
        assert.equal((0, season_1.daysUntilChristmas)(new Date(2026, 11, 25, 18, 30)), 0);
        assert.equal((0, season_1.daysUntilChristmas)(new Date(2026, 11, 26, 9, 0)), 364);
    });
    (0, node_test_1.it)('formats countdown text properly', () => {
        const xmas = (0, season_1.formatCountdown)(new Date(2026, 11, 25));
        assert.equal(xmas.isChristmas, true);
        assert.equal(xmas.short, 'Merry Christmas');
        const eve = (0, season_1.formatCountdown)(new Date(2026, 11, 24));
        assert.equal(eve.isChristmas, false);
        assert.equal(eve.short, '1d');
        assert.equal(eve.long, '1 day until Christmas');
        const mid = (0, season_1.formatCountdown)(new Date(2026, 11, 14));
        assert.equal(mid.short, '11d');
        assert.equal(mid.long, '11 days until Christmas');
    });
});
//# sourceMappingURL=season.test.js.map