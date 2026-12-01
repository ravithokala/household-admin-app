// @ts-check
// GENERATED from apps-script/domain/distance.js by scripts/sync-shared.js. Do not edit here:
// edit that file and run `npm run sync:shared`.
import { Dates } from './dates.js';

/**
 * Distance by month from a vehicle's odometer readings, in miles (ADR-025). A reading is taken at the
 * end of its day; the distance between two readings is shared evenly over the days after the first, up
 * to and including the second, so readings need not fall at a month's end. A reading marked new_start
 * (the display was reset or replaced) begins a fresh count: nothing is counted between it and the one before.
 *
 * Shared with the phone app: scripts/sync-shared.js copies this file to pwa/shared/.
 */
const Distance = (() => {
  const MAX_MILES = 999999;
  const MAX_READINGS = 500;

  /** Oldest first. @param {ReadonlyArray<Reading>} readings */
  const sorted = (readings) => [...readings].sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0));

  /** To a tenth of a mile. @param {number} miles */
  const round = (miles) => Math.round(miles * 10) / 10;

  /**
   * Why these readings cannot be saved together, or null.
   * @param {ReadonlyArray<Reading>} readings
   * @returns {string|null}
   */
  function problem(readings) {
    if (readings.length > MAX_READINGS) return `has more than ${MAX_READINGS} readings`;
    const list = sorted(readings);
    for (let i = 0; i < list.length; i += 1) {
      const r = list[i];
      const before = list[i - 1];
      if (!Dates.isValid(r.on)) return 'needs a real date';
      if (typeof r.miles !== 'number' || !Number.isFinite(r.miles) || r.miles < 0 || r.miles > MAX_MILES) return `must be a number from 0 to ${MAX_MILES}`;
      if (!before) continue;
      if (before.on === r.on) return `already has a reading on ${Dates.formatUk(r.on)}: edit that one`;
      if (r.miles < before.miles && !r.new_start) {
        return `on ${Dates.formatUk(r.on)} (${r.miles}) is lower than on ${Dates.formatUk(before.on)} (${before.miles}). Check it, or tick "The display was reset" if it starts again`;
      }
    }
    return null;
  }

  /**
   * Each reading with the miles since the one before (null for the first and for a new start), oldest first.
   * @param {ReadonlyArray<Reading>} readings
   * @returns {Array<Reading & { since: number|null }>}
   */
  function withSince(readings) {
    const list = sorted(readings);
    return list.map((r, i) => ({ ...r, since: i === 0 || r.new_start ? null : round(r.miles - list[i - 1].miles) }));
  }

  /**
   * Miles for every month from the first counted day to the last reading, months with none included.
   * @param {ReadonlyArray<Reading>} readings
   * @returns {Array<{ month: string, miles: number }>}  month: YYYY-MM; miles unrounded
   */
  function byMonth(readings) {
    const list = sorted(readings);
    /** @type {Map<string, number>} */
    const months = new Map();
    for (let i = 1; i < list.length; i += 1) {
      const days = Dates.daysBetween(list[i - 1].on, list[i].on);
      const each = list[i].new_start ? 0 : (list[i].miles - list[i - 1].miles) / days;
      for (let d = 1; d <= days; d += 1) {
        const month = Dates.addDays(list[i - 1].on, d).slice(0, 7);
        months.set(month, (months.get(month) || 0) + each);
      }
    }
    return [...months].map(([month, miles]) => ({ month, miles }));
  }

  /** @param {ReadonlyArray<Reading>} readings @param {string} prefix  YYYY or YYYY-MM */
  const total = (readings, prefix) => round(byMonth(readings).filter((m) => m.month.startsWith(prefix)).reduce((sum, m) => sum + m.miles, 0));

  /**
   * A year's months, January to December: null where nothing is counted, which is not the same as 0 miles.
   * @param {ReadonlyArray<{ month: string, miles: number }>} months  from byMonth
   * @param {string} year
   * @returns {Array<{ month: string, miles: number|null }>}
   */
  function ofYear(months, year) {
    return Array.from({ length: 12 }, (_, i) => {
      const month = `${year}-${String(i + 1).padStart(2, '0')}`;
      const found = months.find((m) => m.month === month);
      return { month, miles: found ? found.miles : null };
    });
  }

  return { MAX_MILES, MAX_READINGS, sorted, round, problem, withSince, byMonth, total, ofYear };
})();

export { Distance };
