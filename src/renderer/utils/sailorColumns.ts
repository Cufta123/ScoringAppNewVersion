/**
 * Which column of a sailors file is which. The file is usually a list the
 * club already has ("Ime", "Prezime", "Sail No."), not one made for the app.
 */

/** Per column of the import, the headings it is known by, clearest first. */
const HEADINGS = {
  name: ['firstname', 'givenname', 'forename', 'ime', 'name'],
  surname: ['surname', 'lastname', 'familyname', 'prezime'],
  sail_number: [
    'sailnumber',
    'sailno',
    'sailnr',
    'sailnum',
    'sail',
    'brojjedra',
    'brjedra',
    'jedro',
  ],
  country: [
    'country',
    'countrycode',
    'ioccode',
    'ioc',
    'nation',
    'nationality',
    'nat',
    'drzava',
    'zemlja',
    'nacija',
  ],
  birthday: [
    'birthday',
    'birthdate',
    'dateofbirth',
    'dob',
    'datumrodenja',
    'rodendan',
  ],
  model: ['model', 'boatmodel', 'design', 'boatdesign', 'modelbroda', 'dizajn'],
  club_name: ['clubname', 'club', 'yachtclub', 'sailingclub', 'klub'],
  category_name: [
    'categoryname',
    'category',
    'subgroup',
    'kategorija',
    'podskupina',
  ],
} as const;

type ImportColumn = keyof typeof HEADINGS;

/** The columns a sailor cannot be entered without, as the add form has them. */
export const REQUIRED_COLUMNS = [
  'name',
  'surname',
  'sail_number',
  'country',
] as const;

/** "Sail No." and "sail_no" are one heading, "Država" is "drzava". */
const plain = (heading: string): string =>
  heading
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '');

/**
 * The headings of a file with the known ones renamed to the import's columns.
 * Of two for one column the clearer is taken ("First name" before "Name",
 * which may be the full name); the other is set apart, or a column called
 * "name" would still be taken for it.
 */
export function importColumns(headings: string[]): string[] {
  const named = headings.map((heading) =>
    heading in HEADINGS ? `other ${heading}` : heading,
  );
  const plainHeadings = headings.map(plain);
  (Object.keys(HEADINGS) as ImportColumn[]).forEach((column) => {
    const known = HEADINGS[column].find((word) => plainHeadings.includes(word));
    if (known) named[plainHeadings.indexOf(known)] = column;
  });
  return named;
}

/** Whether these are the headings of a sailors list. */
export const isHeadingRow = (cells: string[]): boolean => {
  const columns = importColumns(cells);
  return REQUIRED_COLUMNS.every((column) => columns.includes(column));
};
