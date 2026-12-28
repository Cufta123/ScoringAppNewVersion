import { penaltyDescription } from '../exports/i18n';
import type { InBoth } from '../guide/inBoth';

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
  says: {
    en: penaltyDescription(code, 'en') ?? '',
    hr: penaltyDescription(code, 'hr') ?? '',
  },
}));

export default CODE_WORDS;
