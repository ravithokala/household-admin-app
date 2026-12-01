// @ts-check

import { el, today, uk } from '../dom.js';
import { Distance } from '../shared/distance.js';
import { Dates } from '../shared/dates.js';
import { Validation } from '../shared/validation.js';
import { data, saveEntity } from '../store/store.js';
import { openSheet, toast } from './sheet.js';
import { field, input, checkbox, saveButton, showErrors } from './fields.js';
import { empty } from './parts.js';
import { distanceChart, monthName } from './chart.js';

/** @param {number} miles */
const mi = (miles) => `${Distance.round(miles).toLocaleString('en-GB')} mi`;

/** This phone's copy of a vehicle's readings; a copy saved before ADR-025 has none. @param {string} id */
const readingsOf = (id) => data.entities[id]?.readings ?? [];

/**
 * Saves a vehicle with only its readings changed (ADR-025).
 * @param {string} id @param {Reading[]} readings
 */
function saveReadings(id, readings) {
  const fields = Object.fromEntries(Object.entries(data.entities[id]).filter(([k]) => Validation.ENTITY_INPUT.includes(k)));
  return saveEntity(id, { ...fields, readings });
}

/**
 * A vehicle's distance by month from its odometer readings (ADR-025).
 * @param {HTMLElement} main
 * @param {string} id
 */
export function distanceScreen(main, id) {
  const entity = data.entities[id];
  const back = el('a', { class: 'back', href: '#/entities' }, '‹ Vehicles, homes and people');
  if (!entity || entity.deleted || entity.entity_type !== 'vehicle') {
    main.replaceChildren(back, empty('This vehicle has been removed or is not on this phone yet.'));
    return;
  }
  const readings = Distance.withSince(readingsOf(id));
  const last = readings[readings.length - 1];
  const year = today().slice(0, 4);
  const previous = Dates.addMonths(`${today().slice(0, 7)}-01`, -1);
  const previousEnd = Dates.addDays(`${today().slice(0, 7)}-01`, -1);
  const months = Distance.byMonth(readings);
  // A month counts up to the last reading: until one at its end, it says so.
  const soFar = last && last.on < previousEnd && last.on >= previous ? ` to ${uk(last.on)}` : '';
  const hasPrevious = months.some((m) => m.month === previous.slice(0, 7));
  const stat = (/** @type {string} */ value, /** @type {string} */ label) =>
    el('div', { class: 'counter miles' }, el('span', { class: 'counter-number' }, value), el('span', { class: 'counter-label' }, label));

  main.replaceChildren(
    back,
    el('h1', { class: 'screen-title' }, `${entity.name}: distance`),
    months.length === 0 ? '' : el('div', { class: 'counters distance-totals' },
      stat(mi(Distance.total(readings, year)), `${year} so far`),
      hasPrevious ? stat(mi(Distance.total(readings, previous.slice(0, 7))), `${monthName(previous.slice(0, 7))}${soFar}`) : ''),
    el('button', { class: 'add-reading', type: 'button', onclick: () => readingSheet(id, null) }, '+ Add reading'),
    el('section', { class: 'card' },
      el('h2', {}, 'Miles by month'),
      distanceChart(months)),
    el('section', { class: 'card' },
      el('h2', {}, 'Readings'),
      readings.length === 0 ? empty('No readings yet. The first one is the starting point.') : el('ul', { class: 'rows' }, [...readings].reverse().map((r, i) => el('li', {},
        el('button', { class: 'row', type: 'button', onclick: () => readingSheet(id, r) },
          el('div', { class: 'row-main' },
            el('div', { class: 'row-title' }, mi(r.miles)),
            el('div', { class: 'row-sub' }, uk(r.on))),
          el('div', { class: 'row-when' }, r.since !== null ? `+${mi(r.since)}` : i === readings.length - 1 ? 'starting point' : 'new start')))))));
}

/**
 * Adds a reading, or edits or removes one.
 * @param {string} id  the vehicle
 * @param {Reading|null} reading
 */
function readingSheet(id, reading) {
  const others = () => readingsOf(id).filter((r) => r.on !== reading?.on);
  const on = input('date', reading?.on ?? today(), { max: today(), required: true });
  const miles = input('text', reading ? String(reading.miles) : null, { inputmode: 'decimal', autocomplete: 'off', placeholder: 'e.g. 1234' });
  const reset = checkbox(reading?.new_start ?? false, 'The display was reset or replaced: start counting again from here');
  const messages = el('div', { class: 'messages' });
  const refuse = (/** @type {string} */ name, /** @type {string} */ message) => showErrors(messages, [{ field: name, code: 'INVALID', message }]);

  const save = saveButton(reading ? 'Save' : 'Add', async () => {
    const text = (miles.get() ?? '').replace(/,/g, '');
    if (!/^\d+(\.\d+)?$/.test(text)) { refuse('odometer', 'must be the number on the display, e.g. 1234'); return; }
    if ((on.get() ?? '') > today()) { refuse('date', 'cannot be in the future'); return; }
    const r = await saveReadings(id, [...others(), { on: on.get() ?? '', miles: Number(text), new_start: reset.get() }]);
    if (!r.ok) { showErrors(messages, r.errors); return; }
    sheet.close();
    toast(reading ? 'Saved.' : 'Reading added.');
  });
  const remove = reading ? el('button', { class: 'danger', type: 'button', onclick: async () => {
    const r = await saveReadings(id, others());
    if (!r.ok) { showErrors(messages, r.errors); return; }
    sheet.close();
    toast('Reading removed.', [], async () => {
      const undone = await saveReadings(id, [...others(), { on: reading.on, miles: reading.miles, new_start: reading.new_start }]);
      toast(undone.ok ? 'Reading restored.' : undone.errors.map((e) => e.message).join(' '));
    });
  } }, 'Remove') : '';

  const sheet = openSheet(reading ? 'Edit reading' : 'Add a reading', el('div', { class: 'form' },
    field('Date', on.node),
    field('Odometer (miles)', miles.node),
    reset.node,
    messages,
    el('div', { class: 'actions' }, remove, save)));
}
