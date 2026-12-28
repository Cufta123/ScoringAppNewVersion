import { PENALTY_DESCRIPTIONS } from '../constants/penaltyLabels';
import { HR_PENALTY_DESCRIPTIONS } from '../exports/i18n';
import type { InBoth } from '../guide/language';

/**
 * The result codes in the order a race officer meets them: those that keep the
 * place, then boats without one, then disqualifications, then redress.
 */
const ORDER = [
  'ZFP',
  'SCP',
  'T1',
  'DNS',
  'DNF',
  'RET',
  'NSC',
  'OCS',
  'DNC',
  'WTH',
  'UFD',
  'BFD',
  'DSQ',
  'DNE',
  'DPI',
  'RDG1',
  'RDG2',
  'RDG3',
];

const CODE_WORDS: { code: string; says: InBoth }[] = ORDER.map((code) => ({
  code,
  says: { en: PENALTY_DESCRIPTIONS[code], hr: HR_PENALTY_DESCRIPTIONS[code] },
}));

export default CODE_WORDS;
