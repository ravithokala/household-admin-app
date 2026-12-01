// @ts-check

import { el, svg, uk } from '../dom.js';
import { Model } from '../shared/model.js';

/**
 * The cost of each renewal as a small column chart, oldest first, with the change since the
 * previous one. Hand-drawn SVG: no chart library. Values are labelled directly, so the chart
 * reads without hovering, and a text summary sits beside it for screen readers.
 * @param {Array<{ date: string, cost_pence: number }>} points
 * @param {boolean} [monthly]  a payment's (ADR-029): named by month, not year
 */
export function costChart(points, monthly = false) {
  if (points.length === 0) return el('p', { class: 'muted small' }, `No costs recorded yet. They are added each time the item is marked as ${monthly ? 'paid' : 'renewed'}.`);
  const shown = points.slice(-8);
  const width = 320;
  const height = 150;
  const top = 22;
  const bottom = 22;
  const max = Math.max(...shown.map((p) => p.cost_pence)) || 1;
  const slot = width / shown.length;
  const bar = Math.min(44, slot * 0.6);
  const chart = svg('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart', role: 'img', 'aria-hidden': 'true' },
    svg('line', { x1: 0, x2: width, y1: height - bottom, y2: height - bottom, class: 'chart-axis' }),
    ...shown.flatMap((p, i) => {
      const h = Math.max(2, ((height - top - bottom) * p.cost_pence) / max);
      const x = slot * i + (slot - bar) / 2;
      const y = height - bottom - h;
      const last = i === shown.length - 1;
      return [
        svg('rect', { x, y, width: bar, height: h, rx: 3, class: last ? 'chart-bar latest' : 'chart-bar' }),
        svg('text', { x: x + bar / 2, y: y - 6, class: 'chart-value', 'text-anchor': 'middle' }, Model.money(Math.round(p.cost_pence / 100) * 100)),
        svg('text', { x: x + bar / 2, y: height - 6, class: 'chart-label', 'text-anchor': 'middle' }, monthly ? monthName(p.date.slice(0, 7)) : p.date.slice(0, 4)),
      ];
    }));
  const first = shown[0].cost_pence;
  const latest = shown[shown.length - 1].cost_pence;
  const change = shown.length > 1 && first > 0 ? Math.round(((latest - first) / first) * 100) : null;
  const summary = shown.map((p) => `${uk(p.date)}: ${Model.money(p.cost_pence)}`).join('; ');
  return el('figure', { class: 'chart-wrap' }, chart,
    el('figcaption', { class: 'muted small' },
      change === null ? `Latest ${Model.money(latest)}.` : `Latest ${Model.money(latest)}, ${change >= 0 ? 'up' : 'down'} ${Math.abs(change)}% since ${monthly ? `${monthName(shown[0].date.slice(0, 7))} ` : ''}${shown[0].date.slice(0, 4)}.`,
      el('span', { class: 'sr-only' }, ` ${summary}`)));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Nov" for 2026-11. @param {string} month */
export const monthName = (month) => MONTHS[Number(month.slice(5, 7)) - 1];

/**
 * A year's miles as 12 columns, January to December (ADR-025, ADR-026), each labelled directly like the cost
 * chart. A month with nothing counted keeps its place with no column.
 * @param {Array<{ month: string, miles: number|null }>} months  the year's 12
 * @param {number} most  the largest month of any year: every year is drawn to the same scale
 * @param {string} latest  the latest month counted, drawn stronger
 */
export function distanceChart(months, most, latest) {
  const width = 360;
  const height = 160;
  const top = 22;
  const bottom = 22;
  const slot = width / months.length;
  const bar = slot * 0.6;
  const counted = months.filter((m) => m.miles !== null);
  const chart = svg('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart distance-chart', role: 'img', 'aria-hidden': 'true' },
    svg('line', { x1: 0, x2: width, y1: height - bottom, y2: height - bottom, class: 'chart-axis' }),
    ...months.flatMap((m, i) => {
      const x = slot * i + (slot - bar) / 2;
      const name = svg('text', { x: x + bar / 2, y: height - 6, class: 'chart-label', 'text-anchor': 'middle' }, monthName(m.month));
      if (m.miles === null) return [name];
      const h = Math.max(2, ((height - top - bottom) * m.miles) / (most || 1));
      const y = height - bottom - h;
      return [
        svg('rect', { x, y, width: bar, height: h, rx: 3, class: m.month === latest ? 'chart-bar latest' : 'chart-bar' }),
        svg('text', { x: x + bar / 2, y: y - 6, class: 'chart-value', 'text-anchor': 'middle' }, String(Math.round(m.miles))),
        name,
      ];
    }));
  const year = months[0].month.slice(0, 4);
  return el('figure', { class: 'chart-wrap' }, chart,
    el('figcaption', { class: 'muted small' }, counted.length === 0 ? `No miles counted in ${year} yet.` : 'Miles between two readings are shared evenly over the days between them.',
      el('span', { class: 'sr-only' }, ` ${counted.map((m) => `${monthName(m.month)} ${year}: ${Math.round(m.miles ?? 0)} miles`).join('; ')}`)));
}
