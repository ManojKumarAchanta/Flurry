import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { daysUntilChristmas, formatCountdown, isWinterSeason } from '../../src/season';

describe('season', () => {
  it('is active from December 1 through January 6', () => {
    assert.equal(isWinterSeason(new Date(2026, 10, 30)), false);
    assert.equal(isWinterSeason(new Date(2026, 11, 1)), true);
    assert.equal(isWinterSeason(new Date(2026, 11, 25)), true);
    assert.equal(isWinterSeason(new Date(2026, 11, 31)), true);
    assert.equal(isWinterSeason(new Date(2027, 0, 1)), true);
    assert.equal(isWinterSeason(new Date(2027, 0, 6)), true);
    assert.equal(isWinterSeason(new Date(2027, 0, 7)), false);
    assert.equal(isWinterSeason(new Date(2026, 6, 4)), false);
  });

  it('calculates local days until December 25', () => {
    assert.equal(daysUntilChristmas(new Date(2026, 11, 14, 23, 59)), 11);
    assert.equal(daysUntilChristmas(new Date(2026, 11, 24, 12, 0)), 1);
    assert.equal(daysUntilChristmas(new Date(2026, 11, 25, 18, 30)), 0);
    assert.equal(daysUntilChristmas(new Date(2026, 11, 26, 9, 0)), 364);
  });

  it('formats countdown text properly', () => {
    const xmas = formatCountdown(new Date(2026, 11, 25));
    assert.equal(xmas.isChristmas, true);
    assert.equal(xmas.short, 'Merry Christmas');

    const eve = formatCountdown(new Date(2026, 11, 24));
    assert.equal(eve.isChristmas, false);
    assert.equal(eve.short, '1d');
    assert.equal(eve.long, '1 day until Christmas');

    const mid = formatCountdown(new Date(2026, 11, 14));
    assert.equal(mid.short, '11d');
    assert.equal(mid.long, '11 days until Christmas');
  });
});
