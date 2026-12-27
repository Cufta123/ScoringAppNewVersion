/** @jest-environment jsdom */
import './helpers/jsdomGlobals';
import '@testing-library/jest-dom';
import { TextDecoder as NodeTextDecoder } from 'util';
import { fireEvent, render, screen, waitFor } from './helpers/renderWithQuery';
import SailorImport from '../renderer/components/SailorImport';
import { sailorDB } from '../renderer/api/db';

jest.mock('../renderer/api/db', () => ({
  sailorDB: {
    importSailors: jest.fn(),
    previewSailorImport: jest.fn(async () => ({ conflicts: [] })),
  },
}));

const HEADER = 'name,surname,sail_number,country,club_name,category_name\n';

const choose = (content: string | Uint8Array | Blob) => {
  const input = screen.getByLabelText('Choose sailors CSV file');
  fireEvent.change(input, {
    target: { files: [new File([content as never], 'prijave.csv')] },
  });
};

beforeAll(() => {
  // jsdom's own bytes are of another realm than Node's decoder expects.
  Object.assign(global, {
    TextDecoder: class extends NodeTextDecoder {
      decode(bytes?: any) {
        return super.decode(Buffer.from(bytes));
      }
    },
  });
});
beforeEach(() => {
  jest.clearAllMocks();
  render(<SailorImport eventId={1} />);
});

describe('SailorImport', () => {
  it('keeps č ć š đ ž of a file saved by Excel (Windows-1250)', async () => {
    const row = Buffer.concat([
      Buffer.from(`${HEADER}Ana,Luk`),
      Buffer.from([0x9a]), // š
      Buffer.from('i'),
      Buffer.from([0xe6]), // ć
      Buffer.from(',7,CRO,JK Split,M\n'),
    ]);
    choose(new Uint8Array(row));
    expect(await screen.findByText('Lukšić')).toBeInTheDocument();
  });

  it('reads UTF-8 as before', async () => {
    choose(`${HEADER}Ana,Lukšić,7,CRO,JK Split,M\n`);
    expect(await screen.findByText('Lukšić')).toBeInTheDocument();
  });

  it('refuses countries, sail numbers and subgroups the form would not take', async () => {
    choose(
      `${HEADER}Ana,A,7,Croatia,JK,M\nIva,B,SLO 8,SLO,JK,\nEva,C,9,cro,JK,Masters\n`,
    );
    expect(
      await screen.findByText(/Line 2 .*"Croatia".*use CRO/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Line 3 .*"8", not "SLO 8"/)).toBeInTheDocument();
    expect(screen.getByText(/Line 4 .*"Masters" is not/)).toBeInTheDocument();
    expect(sailorDB.previewSailorImport).not.toHaveBeenCalled();
  });

  it('takes a birthday as Excel writes it here, and refuses one it cannot read', async () => {
    choose(
      'name,surname,sail_number,country,birthday\nAna,Lukšić,12,CRO,1.5.1980.\nEva,Babić,13,CRO,5/1/1980\n',
    );
    expect(
      await screen.findByText(/Line 3 .*"5\/1\/1980" is not a birthday/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Line 2 of the file/)).not.toBeInTheDocument();
  });

  it('takes the empty rows Excel saves for no sailors', async () => {
    choose(
      `${HEADER}Ana,A,7,CRO,JK,M\r\n,,,,,\r\nIva,B,8,SLO,JK,\r\n, ,,,,\r\n`,
    );
    expect(await screen.findByText('Import 2 sailors')).toBeInTheDocument();
    const [rows] = (sailorDB.previewSailorImport as jest.Mock).mock.calls[0];
    expect(rows.map((row: { name: string }) => row.name)).toEqual([
      'Ana',
      'Iva',
    ]);
  });

  it('previews the rows with the event they are imported into', async () => {
    choose(`${HEADER}Ana,A,7,CRO,JK,M\n`);
    expect(await screen.findByText('Import 1 sailor')).toBeInTheDocument();
    expect(sailorDB.previewSailorImport).toHaveBeenCalledWith([
      expect.objectContaining({ name: 'Ana', eventId: 1 }),
    ]);
  });

  it('says so when there are only empty rows', async () => {
    choose(`${HEADER},,,,,\n,,,,,\n`);
    expect(
      await screen.findByText('There are no sailors in this file.'),
    ).toBeInTheDocument();
  });

  it('names the line of the file, empty lines counted', async () => {
    (sailorDB.previewSailorImport as jest.Mock).mockResolvedValueOnce({
      conflicts: [
        { line: 3, sail: 'SLO 8', fileName: 'Iva B', ownerName: 'Eva C' },
      ],
    });
    // Ana is on line 2, Iva on line 5.
    choose(`${HEADER}Ana,A,7,CRO,JK,M\n\n,,,,,\nIva,B,8,SLO,JK,\n`);
    expect(await screen.findByText(/Line 5: SLO 8/)).toBeInTheDocument();

    choose(`${HEADER}Ana,A,7,CRO,JK,M\n\n,,,,,\nIva,B,8,Slovenia,JK,\n`);
    expect(
      await screen.findByText(/Line 5 of the file: "Slovenia"/),
    ).toBeInTheDocument();
  });

  it('counts a cell with a line break in it as the lines it takes', async () => {
    choose(
      `${HEADER}Ana,A,7,CRO,"JK ""Val""\nSplit",M\nIva,B,8,Slovenia,JK,\n`,
    );
    expect(
      await screen.findByText(/Line 4 of the file: "Slovenia"/),
    ).toBeInTheDocument();
  });

  it('names the rows it cannot enter, before importing', async () => {
    choose(
      `${HEADER}Ana,A,7,CRO,JK,M\nIva,Barić,8,,JK,\nEva,C,,SLO,JK,\nMia,D,9,SLO,JK,\n`,
    );
    expect(await screen.findByText('Import 2 sailors')).toBeInTheDocument();
    expect(screen.getByText(/2 rows will be left out/)).toBeInTheDocument();
    expect(
      screen.getByText('Line 3: Iva Barić 8 — no country'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Line 4: Eva C SLO — no sail number'),
    ).toBeInTheDocument();
  });

  it('imports nothing when no row can be entered', async () => {
    choose(`${HEADER}Iva,Barić,8,,JK,\n`);
    expect(
      await screen.findByText('No row of this file can be entered.'),
    ).toBeInTheDocument();
    expect(sailorDB.previewSailorImport).not.toHaveBeenCalled();
  });

  it('asks about a boat that is in the file twice, under two sailors', async () => {
    choose(
      `${HEADER}Ana,A,7,CRO,JK,M\nIva,B,7,SLO,JK,\nEva,C,07,cro,JK,\nana,a,7,CRO,JK,M\n`,
    );
    expect(
      await screen.findByText(
        'Line 4 of the file: CRO 7 is Eva C, but on line 2 she is Ana A. Correct one of the two.',
      ),
    ).toBeInTheDocument();
    // SLO 7 is another boat, and Ana twice is only Ana.
    expect(screen.queryByText(/Line [35] of the file/)).toBeNull();
    expect(sailorDB.previewSailorImport).not.toHaveBeenCalled();
  });

  it('accepts its own template', async () => {
    let template: Blob | undefined;
    Object.assign(URL, {
      createObjectURL: (blob: Blob) => {
        template = blob;
        return 'blob:x';
      },
      revokeObjectURL: () => {},
    });
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    fireEvent.click(screen.getByLabelText('Download CSV template'));
    click.mockRestore();
    choose(template as Blob);
    await waitFor(() =>
      expect(sailorDB.previewSailorImport).toHaveBeenCalled(),
    );
  });
});

describe('SailorImport: after the import', () => {
  const summary = {
    created: 0,
    associated: 0,
    alreadyInEvent: 0,
    invalid: 0,
    ownerConflicts: 0,
    errors: [],
    imported: 0,
    skipped: 0,
  };
  const importing = async (answer: object) => {
    (sailorDB.importSailors as jest.Mock).mockResolvedValueOnce(answer);
    choose(`${HEADER}Ana,A,7,CRO,JK,M\n`);
    fireEvent.click(await screen.findByText('Import 1 sailor'));
    const result = await screen.findByRole('status');
    expect(screen.queryByText('Import 1 sailor')).not.toBeInTheDocument();
    return result.textContent?.replace(/\s+/g, ' ').trim();
  };

  it('counts what was done with the rows', async () => {
    const text = await importing({
      ...summary,
      created: 3,
      associated: 1,
      alreadyInEvent: 2,
      invalid: 1,
      ownerConflicts: 2,
      errors: ['Line 9: no surname.'],
    });
    expect(text).toBe(
      'Line 9: no surname. 3 new boats created • 1 existing boat added to event • 2 already in event • 1 invalid row skipped • 2 left out (boat registered to another sailor)',
    );
  });

  it('says so when every boat was entered before', async () => {
    expect(await importing({ ...summary, alreadyInEvent: 4 })).toBe(
      '4 already in event — all boats were already registered',
    );
    // Not when others were left out.
    expect(
      await importing({ ...summary, alreadyInEvent: 4, ownerConflicts: 1 }),
    ).toBe(
      '4 already in event • 1 left out (boat registered to another sailor)',
    );
  });

  it('says so when nothing came in', async () => {
    expect(await importing(summary)).toBe('No rows were imported.');
  });

  it('shows only the reason when the import failed', async () => {
    expect(
      await importing({
        imported: 0,
        skipped: 0,
        errors: ['The disk is full.'],
      }),
    ).toBe('The disk is full.');
  });

  it('asks about boats of other sailors: leave out, or enter under them', async () => {
    (sailorDB.previewSailorImport as jest.Mock).mockResolvedValueOnce({
      conflicts: [
        { line: 3, sail: 'SLO 8', fileName: 'Iva B', ownerName: 'Eva C' },
      ],
    });
    (sailorDB.importSailors as jest.Mock).mockResolvedValueOnce(summary);
    choose(`${HEADER}Ana,A,7,CRO,JK,M\nIva,B,8,SLO,JK,\n`);
    expect(
      await screen.findByText('Import 1 sailor, leave those out'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        '1 sail number is already registered to another sailor.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText(/^Import all, use the registered/));
    await waitFor(() =>
      expect(sailorDB.importSailors).toHaveBeenCalledWith(expect.any(Array), {
        ownerConflicts: 'use-registered',
      }),
    );
  });
});
