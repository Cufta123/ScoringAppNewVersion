/** @jest-environment node */
import {
  readWorkbook,
  sailorsTemplate,
} from '../renderer/utils/sailorWorkbook';
import { readSailors } from '../renderer/utils/sailorCsv';
import { APP_LANGUAGES, setAppLanguage } from '../shared/i18n/language';

afterEach(() => setAppLanguage('en'));

it.each(APP_LANGUAGES)(
  'the empty list saved in $label is read back whole',
  async ({ id }) => {
    setAppLanguage(id);
    const { csv } = await readWorkbook(new Uint8Array(await sailorsTemplate()));
    expect(csv.startsWith(id === 'hr' ? 'Ime,' : 'First name,')).toBe(true);
    const file = readSailors(csv);
    if (!file.ok) throw new Error(file.problems.join(' '));
    expect(file.sailors.map(({ row }) => row)).toMatchObject([
      {
        name: 'John',
        surname: 'Doe',
        country: 'CRO',
        sail_number: '45',
        club_name: 'JK Zagreb',
        category_name: 'M',
        model: 'IOM',
        birthday: '',
      },
      { name: 'Jane', category_name: 'U16' },
    ]);
  },
);
