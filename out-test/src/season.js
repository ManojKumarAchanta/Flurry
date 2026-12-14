"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isWinterSeason = isWinterSeason;
exports.daysUntilChristmas = daysUntilChristmas;
exports.formatCountdown = formatCountdown;
const MS_PER_DAY = 86_400_000;
/**
 * Returns true when local date is between December 1 and January 6 (inclusive).
 */
function isWinterSeason(now = new Date()) {
    const month = now.getMonth();
    const day = now.getDate();
    return month === 11 || (month === 0 && day <= 6);
}
/**
 * Returns local calendar days until December 25 (0 on December 25).
 */
function daysUntilChristmas(now = new Date()) {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let target = new Date(now.getFullYear(), 11, 25);
    if (today.getTime() > target.getTime()) {
        target = new Date(now.getFullYear() + 1, 11, 25);
    }
    return Math.round((target.getTime() - today.getTime()) / MS_PER_DAY);
}
/**
 * Formats the Christmas countdown for status bar and tooltips.
 */
function formatCountdown(now = new Date()) {
    const days = daysUntilChristmas(now);
    if (days === 0) {
        return {
            days: 0,
            isChristmas: true,
            short: 'Merry Christmas',
            long: 'Merry Christmas!',
        };
    }
    const unit = days === 1 ? 'day' : 'days';
    return {
        days,
        isChristmas: false,
        short: `${days}d`,
        long: `${days} ${unit} until Christmas`,
    };
}
//# sourceMappingURL=season.js.map