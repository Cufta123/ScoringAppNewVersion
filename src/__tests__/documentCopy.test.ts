/** @jest-environment node */
import {
  eventDetails,
  signatureLabels,
} from '../renderer/exports/documentCopy';
import type { CommonDocumentOptions } from '../renderer/exports/types';

const event = {
  name: 'Kup Kvarnera',
  venue: ' Rijeka ',
  startDate: '2026-06-01',
  endDate: '2026-06-03',
  boatClass: 'IOM',
  logo: null,
};
const details = (patch: Partial<typeof event> = {}) =>
  eventDetails({ language: 'en' }, { event: { ...event, ...patch } });

describe('the details under the event name', () => {
  it('are the venue, the dates and the class', () => {
    expect(details()).toEqual([
      'Rijeka',
      '01.06.2026 – 03.06.2026',
      'Class IOM',
    ]);
    expect(eventDetails({ language: 'hr' }, { event })[2]).toBe('Klasa IOM');
  });

  it('give a one-day event one date', () => {
    expect(details({ endDate: '2026-06-01' })[1]).toBe('01.06.2026');
    expect(details({ startDate: '' })[1]).toBe('03.06.2026');
  });

  it('leave out what is not known', () => {
    expect(
      details({ venue: '  ', startDate: '', endDate: '', boatClass: '' }),
    ).toEqual([]);
  });
});

describe('the signature labels', () => {
  const common = (
    enabled: boolean,
    labels: [string, string],
  ): CommonDocumentOptions => ({
    language: 'en',
    title: '',
    status: null,
    signatures: { enabled, labels },
  });

  it('are the typed ones, else the defaults of the language', () => {
    expect(signatureLabels(common(true, [' Ana ', '  ']))).toEqual([
      'Ana',
      'Jury Chair',
    ]);
  });

  it('are none when the lines are switched off', () => {
    expect(signatureLabels(common(false, ['Ana', 'Bo']))).toEqual([]);
  });
});
