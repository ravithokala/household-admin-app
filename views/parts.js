// @ts-check

import { el, uk, relative, today } from '../dom.js';
import { Renewals } from '../shared/renewals.js';
import { Model } from '../shared/model.js';
import { data } from '../store/store.js';

/** What each status says. Colour is never the only signal: every pill has words. */
export const STATUS_LABEL = Object.freeze({ overdue: 'Overdue', actSoon: 'Act soon', sorted: 'Sorted', inProgress: 'In progress', done: 'Done' });
const STATUS_CLASS = Object.freeze({ overdue: 'bad', actSoon: 'soon', sorted: 'ok', inProgress: 'waiting', done: 'muted-pill' });

/**
 * @param {Status} status
 * @param {boolean} [expired]
 * @param {boolean} [payment]  ADR-029
 */
export const statusPill = (status, expired = false, payment = false) => el('span', { class: `pill ${STATUS_CLASS[status]}` },
  expired ? 'Expired' : payment && status === 'actSoon' ? 'To pay' : STATUS_LABEL[status]);

/** What an item belongs to, e.g. 'Family car · AB12CDE', 'Household'. @param {Item} item */
export function belongsTo(item) {
  if (item.entity_type === 'household' || !item.entity_id) return 'Household';
  const e = data.entities[item.entity_id];
  if (!e) return Model.ENTITY_LABELS[item.entity_type];
  return e.entity_type === 'vehicle' && e.reg && e.reg !== e.name ? `${e.name} · ${e.reg}` : e.name;
}

/**
 * When a payment is to be made (ADR-029).
 * @param {Item} item @param {ReturnType<typeof Renewals.describe>} d
 */
const payWhen = (item, d) => (d.days_to_due < 0 ? `Pay by was ${uk(item.due_date)} (${relative(d.days_to_due)})`
  : d.days_to_act > 0 ? `Opens ${uk(d.act_by)} (${relative(d.days_to_act)}) · pay by ${uk(item.due_date)}`
    : `Pay by ${uk(item.due_date)} (${relative(d.days_to_due)})`);

/**
 * One item in a list: title, what it is for, the act-by date, and its status.
 * @param {Item} item
 */
export function itemRow(item) {
  const d = Renewals.describe(item, today());
  const when = item.archived
    ? `Done · was due ${uk(item.due_date)}`
    : Renewals.isPayment(item) ? payWhen(item, d)
    : d.days_to_act < 0
      ? `Act-by was ${uk(d.act_by)} (${relative(d.days_to_act)}) · due ${uk(item.due_date)}`
      : `Act by ${uk(d.act_by)} (${relative(d.days_to_act)}) · due ${uk(item.due_date)}`;
  return el('li', {},
    el('a', { class: `row status-${d.status}`, href: `#/item/${item.item_id}` },
      el('div', { class: 'row-main' },
        el('div', { class: 'row-title' }, item.title),
        el('div', { class: 'row-sub' }, belongsTo(item)),
        el('div', { class: 'row-when' }, when)),
      statusPill(d.status, d.expired, Renewals.isPayment(item))));
}

/** @param {string} text */
export const empty = (text) => el('p', { class: 'empty muted' }, text);
