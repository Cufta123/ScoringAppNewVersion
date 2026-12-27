import readBirthday from '../shared/birthday';

it.each([
  ['1980-05-01', '1980-05-01'],
  ['1980-5-1', '1980-05-01'],
  ['1.5.1980.', '1980-05-01'],
  ['01.05.1980', '1980-05-01'],
  [' 1. 5. 1980. ', '1980-05-01'],
  ['1980/05/01', '1980-05-01'],
  ['29.2.2004', '2004-02-29'],
  ['', ''],
  [undefined, ''],
])('reads %p as %p', (written, stored) => {
  expect(readBirthday(written)).toBe(stored);
});

it.each([
  '5/1/1980',
  '31.2.1980',
  '1.5.80',
  '1980',
  'May 1980',
  '1.13.1980',
  '0.5.1980',
])('does not guess %p', (written) => {
  expect(readBirthday(written)).toBeNull();
});
